import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';
import { CATEGORIES, CONDITIONS, MODES, UNITS } from '../marketplace/materials';
import useMarketData from '../marketplace/useMarketData';
import { RequirementState } from './RequirementUi';

function RequirementForm({ item }) {
  const navigate = useNavigate();
  const [modes, setModes] = useState(item?.acceptedModes || ['sale']);
  const [unit, setUnit] = useState(item?.unit || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!modes.length) {
      setError('Select at least one listing type.');
      return;
    }
    const form = new FormData(event.currentTarget);
    const get = (key) => form.get(key)?.trim() || '';
    const values = {
      title: get('title'),
      materialName: get('materialName'),
      category: get('category'),
      preferredGrade: get('preferredGrade'),
      description: get('description'),
      requiredQuantity: Number(get('requiredQuantity')),
      unit,
      acceptedModes: modes,
      maxBudgetPerUnit:
        modes.includes('sale') && get('maxBudgetPerUnit')
          ? Number(get('maxBudgetPerUnit'))
          : null,
      preferredCondition: get('preferredCondition'),
      preferredLocation: { city: get('city'), state: get('state') },
      allowAlternativeLocations: form.has('allowAlternativeLocations'),
      shared: form.has('shared'),
      neededByDate: get('neededByDate') || null,
    };
    setBusy(true);
    setError('');
    try {
      const response = item
        ? await httpClient.patch(`/requirements/${item._id}`, values)
        : await httpClient.post('/requirements', values);
      navigate(`/requirements/${response.data.data._id}`, {
        replace: true,
        state: {
          message: item ? 'Requirement updated.' : 'Requirement created.',
        },
      });
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="wm-market-panel wm-market-fields wm-requirement-form"
      onSubmit={submit}
    >
      <fieldset className="wm-market-fields" disabled={busy}>
        <legend>Material demand</legend>
        <label>
          Requirement title
          <input
            name="title"
            minLength={3}
            maxLength={150}
            required
            defaultValue={item?.title}
          />
        </label>
        <div className="wm-market-fields--pair">
          <label>
            Material name
            <input
              name="materialName"
              minLength={2}
              maxLength={100}
              required
              defaultValue={item?.materialName}
            />
          </label>
          <label>
            Category
            <select
              name="category"
              required
              defaultValue={item?.category || ''}
            >
              <option value="">Select category</option>
              {CATEGORIES.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Required grade or specification
            <input
              name="preferredGrade"
              maxLength={100}
              defaultValue={item?.preferredGrade}
            />
          </label>
          <label>
            Required condition
            <select
              name="preferredCondition"
              defaultValue={item?.preferredCondition || ''}
            >
              <option value="">Any condition</option>
              {Object.entries(CONDITIONS).map(([key, name]) => (
                <option value={key} key={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Required quantity
            <input
              name="requiredQuantity"
              required
              type="number"
              min={['Unit', 'Roll'].includes(unit) ? 1 : 0.0001}
              step={['Unit', 'Roll'].includes(unit) ? 1 : 'any'}
              max={1e10}
              defaultValue={item?.requiredQuantity}
            />
          </label>
          <label>
            Unit
            <select
              required
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
            >
              <option value="">Select unit</option>
              {UNITS.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="wm-market-fields">
          <legend>Accepted listing types</legend>
          <div className="wm-market-actions">
            {Object.entries(MODES).map(([key, name]) => (
              <label className="wm-market-checkbox" key={key}>
                <input
                  type="checkbox"
                  checked={modes.includes(key)}
                  onChange={(event) =>
                    setModes(
                      event.target.checked
                        ? [...modes, key]
                        : modes.filter((value) => value !== key),
                    )
                  }
                />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        {modes.includes('sale') && (
          <label>
            Maximum sale budget (₹ per selected unit)
            <input
              name="maxBudgetPerUnit"
              type="number"
              min="0.01"
              max={1e10}
              step="any"
              defaultValue={item?.maxBudgetPerUnit ?? ''}
            />
          </label>
        )}
        <div className="wm-market-fields--pair">
          <label>
            Preferred state
            <input
              name="state"
              maxLength={80}
              required
              defaultValue={item?.preferredLocation?.state}
            />
          </label>
          <label>
            Preferred city
            <input
              name="city"
              maxLength={80}
              defaultValue={item?.preferredLocation?.city}
            />
          </label>
        </div>
        <label className="wm-market-checkbox">
          <input
            type="checkbox"
            name="allowAlternativeLocations"
            defaultChecked={item?.allowAlternativeLocations}
          />{' '}
          Allow alternative pickup locations
        </label>
        <label>
          Required by (UTC)
          <input
            name="neededByDate"
            type="date"
            min={new Date().toISOString().slice(0, 10)}
            defaultValue={item?.neededByDate?.slice(0, 10)}
          />
        </label>
        <label>
          Additional requirements
          <textarea
            name="description"
            minLength={10}
            maxLength={1500}
            required
            defaultValue={item?.description}
          />
        </label>
        <label className="wm-market-checkbox">
          <input type="checkbox" name="shared" defaultChecked={item?.shared} />{' '}
          Share open requirement with approved businesses
        </label>
        <p className="wm-market-muted">
          Shared requirements display these material details. Keep contact
          information and exact addresses out of the description.
        </p>
      </fieldset>
      {error && (
        <p role="alert" className="wm-market__error-text">
          {error}
        </p>
      )}
      <div className="wm-market-actions">
        <button className="wm-market-button" disabled={busy}>
          {busy ? 'Saving…' : item ? 'Save changes' : 'Create requirement'}
        </button>
        <Link to={item ? `/requirements/${item._id}` : '/requirements'}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
export default function RequirementFormPage() {
  const { id } = useParams();
  const { payload, loading, error, reload } = useMarketData(
    id ? `/requirements/${id}` : null,
  );
  return (
    <section className="wm-market-workspace wm-requirements">
      <header>
        <h1>{id ? 'Edit requirement' : 'Create requirement'}</h1>
        <p>
          Define the stock you need and the conditions a supplier must meet.
        </p>
      </header>
      <RequirementState loading={loading} error={error} reload={reload} />
      {!id || payload?.data.owned ? (
        <RequirementForm key={id || 'new'} item={payload?.data} />
      ) : (
        payload && <p role="alert">Only the owner can edit this requirement.</p>
      )}
    </section>
  );
}
