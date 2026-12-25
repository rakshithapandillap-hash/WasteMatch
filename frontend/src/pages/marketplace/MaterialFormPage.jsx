import { useEffect, useRef, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';
import { MarketState, MaterialImage } from './MarketComponents';
import { CATEGORIES, CONDITIONS, MODES, UNITS } from './materials';
import useMarketData from './useMarketData';

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const formats = ['image/jpeg', 'image/png', 'image/webp'];

function ImagePreview({ file }) {
  const image = useRef(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const element = image.current;
    element.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={image} alt="New material photo preview" />;
}

function MaterialForm({ listing }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestedMode = params.get('mode');
  const returnTo = params.get('returnTo');
  const returnPath =
    !listing &&
    /^\/materials\/[a-f0-9]{24}\/request-quotation(?:\?requirement=[a-f0-9]{24})?$/i.test(
      returnTo || '',
    )
      ? returnTo
      : '/inventory';
  const [mode, setMode] = useState(
    listing?.transactionMode ||
      (Object.hasOwn(MODES, requestedMode) ? requestedMode : 'sale'),
  );
  const [unit, setUnit] = useState(listing?.unit || '');
  const [existing, setExisting] = useState(listing?.images || []);
  const [uploads, setUploads] = useState([]);
  const [specs, setSpecs] = useState(() =>
    (listing?.specifications || []).map((item) => ({
      ...item,
      key: crypto.randomUUID(),
    })),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const edit = Boolean(listing);
  const pickup = listing?.pickupLocation || {};
  const step = ['Unit', 'Roll'].includes(unit) ? 1 : 'any';

  function chooseImages(event) {
    const files = [...event.target.files];
    event.target.value = '';
    if (existing.length + uploads.length + files.length > 6) {
      setError('Choose no more than six images in total.');
      return;
    }
    if (
      files.some(
        (file) => !formats.includes(file.type) || file.size > MAX_IMAGE_SIZE,
      )
    ) {
      setError('Choose JPEG, PNG or WebP files of 4 MB or less.');
      return;
    }
    setError('');
    setUploads([
      ...uploads,
      ...files.map((file) => ({ file, key: crypto.randomUUID() })),
    ]);
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const text = (name) => form.get(name)?.trim() || '';
    const totalQuantity = Number(form.get('totalQuantity'));
    const availableQuantity = Number(form.get('availableQuantity'));
    const minOrderQuantity = Number(form.get('minOrderQuantity'));
    if (availableQuantity > totalQuantity || minOrderQuantity > totalQuantity) {
      setError(
        'Total quantity must cover the available stock and minimum order.',
      );
      return;
    }
    const data = {
      title: text('title'),
      category: text('category'),
      description: text('description'),
      materialGrade: text('materialGrade'),
      condition: text('condition'),
      transactionMode: mode,
      exchangePreferences: text('exchangePreferences'),
      unit,
      totalQuantity,
      availableQuantity,
      minOrderQuantity,
      pricePerUnit: mode === 'sale' ? Number(form.get('pricePerUnit')) : 0,
      status: text('status'),
      isNonHazardousConfirmed: form.get('safe') === 'on',
      pickupLocation: Object.fromEntries(
        ['address', 'city', 'state', 'pinCode', 'loadingAccess'].map(
          (field) => [field, text(field)],
        ),
      ),
      specifications: specs.map(({ label, value }) => ({
        label: label.trim(),
        value: value.trim(),
      })),
      keepImages: existing.map((image) => image.url),
    };
    const body = new FormData();
    body.append('data', JSON.stringify(data));
    for (const { file } of uploads) body.append('images', file);
    setBusy(true);
    try {
      const headers = { 'Content-Type': undefined };
      if (edit)
        await httpClient.patch(`/materials/${listing._id}`, body, { headers });
      else await httpClient.post('/materials', body, { headers });
      navigate(returnPath, {
        replace: true,
        state: {
          materialNotice: edit
            ? 'Listing updated.'
            : 'Material listing created.',
        },
      });
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="wm-market-listing-form" onSubmit={submit}>
      <fieldset className="wm-market-panel wm-market-fields" disabled={busy}>
        <legend>Material information</legend>
        <label>
          Material title
          <input
            name="title"
            defaultValue={listing?.title}
            minLength={3}
            maxLength={150}
            required
          />
        </label>
        <div className="wm-market-fields--pair">
          <label>
            Category
            <select
              name="category"
              defaultValue={listing?.category || ''}
              required
            >
              <option value="">Choose a category</option>
              {CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label>
            Condition
            <select
              name="condition"
              defaultValue={listing?.condition || ''}
              required
            >
              <option value="">Choose a condition</option>
              {Object.entries(CONDITIONS).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Material grade (optional)
          <input
            name="materialGrade"
            defaultValue={listing?.materialGrade}
            maxLength={100}
          />
        </label>
        <label>
          Description
          <textarea
            name="description"
            minLength={10}
            maxLength={2000}
            defaultValue={listing?.description}
            required
          />
        </label>
        {specs.map((item) => (
          <div className="wm-market-fields--pair wm-market-spec" key={item.key}>
            <label>
              Specification name
              <input
                value={item.label}
                maxLength={80}
                required
                onChange={(event) =>
                  setSpecs(
                    specs.map((entry) =>
                      entry.key === item.key
                        ? { ...entry, label: event.target.value }
                        : entry,
                    ),
                  )
                }
              />
            </label>
            <label>
              Specification value
              <input
                value={item.value}
                maxLength={160}
                required
                onChange={(event) =>
                  setSpecs(
                    specs.map((entry) =>
                      entry.key === item.key
                        ? { ...entry, value: event.target.value }
                        : entry,
                    ),
                  )
                }
              />
            </label>
            <button
              className="wm-market-button wm-market-button--quiet"
              type="button"
              onClick={() =>
                setSpecs(specs.filter((entry) => entry.key !== item.key))
              }
            >
              Remove specification
            </button>
          </div>
        ))}
        {specs.length < 12 && (
          <button
            className="wm-market-button wm-market-button--quiet"
            type="button"
            onClick={() =>
              setSpecs([
                ...specs,
                { key: crypto.randomUUID(), label: '', value: '' },
              ])
            }
          >
            Add specification
          </button>
        )}
      </fieldset>
      <fieldset className="wm-market-panel wm-market-fields" disabled={busy}>
        <legend>Availability and terms</legend>
        <div className="wm-market-fields--pair">
          <label>
            Listing type
            <select
              value={mode}
              onChange={(event) => setMode(event.target.value)}
            >
              {Object.entries(MODES).map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Availability
            <select name="status" defaultValue={listing?.status || 'active'}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
            </select>
          </label>
          <label>
            Unit
            <select
              value={unit}
              required
              onChange={(event) => setUnit(event.target.value)}
            >
              <option value="">Choose a unit</option>
              {UNITS.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Total quantity
            <input
              name="totalQuantity"
              type="number"
              min={step === 1 ? '1' : '0.0001'}
              max="10000000000"
              step={step}
              defaultValue={listing?.totalQuantity}
              required
            />
          </label>
          <label>
            Available quantity
            <input
              name="availableQuantity"
              type="number"
              min="0"
              max="10000000000"
              step={step}
              defaultValue={listing?.availableQuantity}
              required
            />
          </label>
          <label>
            Minimum order quantity
            <input
              name="minOrderQuantity"
              type="number"
              min={step === 1 ? '1' : '0.0001'}
              max="10000000000"
              step={step}
              defaultValue={listing?.minOrderQuantity}
              required
            />
          </label>
        </div>
        {mode === 'sale' && (
          <label>
            Price per unit (₹)
            <input
              name="pricePerUnit"
              type="number"
              min="0.01"
              step="0.01"
              max="10000000000"
              defaultValue={listing?.pricePerUnit || ''}
              required
            />
          </label>
        )}
        {mode === 'exchange' && (
          <label>
            Exchange preferences (optional)
            <textarea
              name="exchangePreferences"
              maxLength={300}
              defaultValue={listing?.exchangePreferences}
            />
          </label>
        )}
      </fieldset>
      <fieldset className="wm-market-panel wm-market-fields" disabled={busy}>
        <legend>Pickup location</legend>
        <div className="wm-market-fields--pair">
          <label>
            City
            <input
              name="city"
              maxLength={80}
              defaultValue={pickup.city}
              required
            />
          </label>
          <label>
            State
            <input
              name="state"
              maxLength={80}
              defaultValue={pickup.state}
              required
            />
          </label>
        </div>
        <label>
          PIN code (optional)
          <input
            name="pinCode"
            inputMode="numeric"
            pattern="[1-9][0-9]{5}"
            maxLength={6}
            defaultValue={pickup.pinCode}
          />
        </label>
        <label>
          Pickup address (private, optional)
          <input name="address" maxLength={250} defaultValue={pickup.address} />
        </label>
        <label>
          Loading access (private, optional)
          <input
            name="loadingAccess"
            maxLength={160}
            defaultValue={pickup.loadingAccess}
          />
        </label>
      </fieldset>
      <fieldset className="wm-market-panel wm-market-fields" disabled={busy}>
        <legend>Material images</legend>
        <p className="wm-market-muted">
          Upload up to six JPEG, PNG or WebP images. Each file can be up to 4
          MB.
        </p>
        <label>
          Add photos
          <input
            type="file"
            multiple
            accept={formats.join(',')}
            onChange={chooseImages}
          />
        </label>
        <div className="wm-market-preview">
          {existing.map((image) => (
            <div key={image.url}>
              <MaterialImage image={image} />
              <button
                className="wm-market-button wm-market-button--quiet"
                type="button"
                onClick={() =>
                  setExisting(existing.filter((item) => item.url !== image.url))
                }
              >
                Remove photo
              </button>
            </div>
          ))}
          {uploads.map(({ file, key }) => (
            <div key={key}>
              <ImagePreview file={file} />
              <button
                className="wm-market-button wm-market-button--quiet"
                type="button"
                onClick={() =>
                  setUploads(uploads.filter((item) => item.key !== key))
                }
              >
                Remove photo
              </button>
            </div>
          ))}
        </div>
      </fieldset>
      <fieldset className="wm-market-panel wm-market-fields" disabled={busy}>
        <legend>Supplier declaration</legend>
        <label className="wm-market-checkbox">
          <input
            type="checkbox"
            name="safe"
            defaultChecked={listing?.isNonHazardousConfirmed}
            required
          />{' '}
          I confirm that this material is reusable, non-hazardous industrial
          surplus.
        </label>
        <p className="wm-market-muted">
          This declaration is made by the supplier. Buyers should confirm
          handling and suitability before collection.
        </p>
      </fieldset>
      {error && (
        <p className="wm-market__error-text" role="alert">
          {error}
        </p>
      )}
      <div className="wm-market-actions">
        <button className="wm-market-button" type="submit" disabled={busy}>
          {busy ? 'Saving listing…' : edit ? 'Save changes' : 'Publish listing'}
        </button>
        <Link
          className="wm-market-button wm-market-button--quiet"
          to="/inventory"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}

export default function MaterialFormPage() {
  const { id } = useParams();
  const { payload, loading, error, reload } = useMarketData(
    id ? `/materials/mine/${id}` : null,
  );
  return (
    <section className="wm-market-workspace wm-market-listing">
      <header>
        <h1>{id ? 'Edit material listing' : 'List surplus material'}</h1>
        <p>Describe the material, available stock and pickup details.</p>
      </header>
      <MarketState loading={loading} error={error} onRetry={reload}>
        {(!id || payload) && (
          <MaterialForm key={id || 'new'} listing={payload?.data} />
        )}
      </MarketState>
    </section>
  );
}
