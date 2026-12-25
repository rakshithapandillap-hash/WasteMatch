import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiMessage } from '../../api/authSession';
import httpClient from '../../api/httpClient';
import {
  MaterialImage,
  MarketPagination,
  MarketState,
} from './MarketComponents';
import useMarketData from './useMarketData';
import { CONDITIONS, priceLabel } from './materials';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
});
const titles = {
  sale: 'Purchase Request',
  exchange: 'Exchange Proposal',
  donation: 'Donation Request',
};
const unitStep = (unit) => (['Unit', 'Roll'].includes(unit) ? 1 : 0.000001);

function MaterialSummary({ listing }) {
  return (
    <div className="wm-quote-material">
      <MaterialImage image={listing.images?.[0]} alt={listing.title} />
      <div>
        <h3>{listing.title}</h3>
        <p>
          {listing.supplier?.businessName} · {listing.pickupLocation?.city},{' '}
          {listing.pickupLocation?.state}
        </p>
        <p>
          {listing.category} · {CONDITIONS[listing.condition]}
        </p>
        <p>
          {listing.availableQuantity} {listing.unit} available · Minimum{' '}
          {listing.minOrderQuantity} {listing.unit}
        </p>
        <p>
          {listing.transactionMode === 'donation'
            ? 'Free'
            : priceLabel(listing)}
        </p>
        {listing.exchangePreferences && <p>{listing.exchangePreferences}</p>}
      </div>
    </div>
  );
}

function ExchangePicker({ selected, onSelect }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const location = useLocation();
  const inventory = useMarketData(
    '/materials/mine',
    new URLSearchParams({
      status: 'active',
      page,
      ...(search.trim() && { q: search.trim() }),
    }),
  );
  const rows = (inventory.payload?.data || []).filter(
    (row) =>
      row.isNonHazardousConfirmed &&
      row.availableQuantity > 0 &&
      row.availableQuantity >= row.minOrderQuantity,
  );
  return (
    <section>
      <h2>Material I Offer</h2>
      <label>
        Search my listings
        <input
          type="search"
          value={search}
          maxLength={100}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </label>
      <MarketState
        loading={inventory.loading}
        error={inventory.error}
        onRetry={inventory.reload}
      >
        {inventory.payload && (
          <>
            {rows.length ? (
              <label>
                Choose your material
                <select
                  aria-label="Choose your material"
                  value={
                    rows.some((row) => row._id === selected?._id)
                      ? selected._id
                      : ''
                  }
                  onChange={(event) =>
                    onSelect(rows.find((row) => row._id === event.target.value))
                  }
                >
                  <option value="">Choose a listing</option>
                  {rows.map((row) => (
                    <option key={row._id} value={row._id}>
                      {row.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>No eligible materials on this page.</p>
            )}
            <MarketPagination
              pagination={inventory.payload.pagination}
              onPage={setPage}
            />
          </>
        )}
      </MarketState>
      {selected && (
        <>
          <MaterialSummary listing={selected} />
          <label>
            Quantity offered ({selected.unit})
            <input
              key={selected._id}
              name="offeredQuantity"
              type="number"
              required
              min={selected.minOrderQuantity}
              max={selected.availableQuantity}
              step={unitStep(selected.unit)}
              defaultValue={selected.minOrderQuantity}
            />
          </label>
        </>
      )}
      <p>
        <Link
          to={
            '/list-material?mode=exchange&returnTo=' +
            encodeURIComponent(location.pathname + location.search)
          }
        >
          Add Material
        </Link>
      </p>
    </section>
  );
}

export function SimpleRequest({ listing, requirement }) {
  const navigate = useNavigate();
  const mode = listing.transactionMode;
  const ratio =
    requirement?.unit === 'kg' && listing.unit === 'MT'
      ? 0.001
      : requirement?.unit === 'MT' && listing.unit === 'kg'
        ? 1000
        : 1;
  const initial = requirement
    ? Number((requirement.requiredQuantity * ratio).toFixed(6))
    : listing.minOrderQuantity;
  const [quantity, setQuantity] = useState(initial);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  async function send(event) {
    event.preventDefault();
    if (submitting.current) return;
    const values = new FormData(event.currentTarget);
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const { data } = await httpClient.post('/quotations', {
        simple: true,
        listingId: listing._id,
        quantity: Number(quantity),
        unit: listing.unit,
        note: values.get('note'),
        ...(requirement && { requirementId: requirement._id }),
        ...(mode === 'sale' && {
          paymentPreference: values.get('paymentPreference'),
        }),
        ...(mode === 'exchange' && {
          offeredListingId: selected._id,
          offeredQuantity: Number(values.get('offeredQuantity')),
        }),
      });
      navigate('/quotations/' + data.data._id, {
        state: { notice: titles[mode] + ' sent.' },
      });
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="wm-quote-panel wm-simple-request" onSubmit={send}>
      <h1>{titles[mode]}</h1>
      {requirement && <p>For {requirement.title}</p>}
      <div className="wm-quote-grid">
        <section>
          {mode === 'exchange' && <h2>Material I Want</h2>}
          <MaterialSummary listing={listing} />
          <label>
            Required quantity ({listing.unit})
            <input
              name="quantity"
              type="number"
              required
              min={listing.minOrderQuantity}
              max={listing.availableQuantity}
              step={unitStep(listing.unit)}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
          {mode === 'sale' && (
            <>
              <p>
                Estimated total{' '}
                <strong>
                  {currency.format(Number(quantity) * listing.pricePerUnit)}
                </strong>
              </p>
              <label>
                Preferred payment method
                <select name="paymentPreference" defaultValue="" required>
                  <option value="" disabled>
                    Select a preference
                  </option>
                  <option value="cod">Cash on Delivery (COD)</option>
                  <option value="online">Online Payment</option>
                </select>
              </label>
              <p>
                Payment is arranged directly between the businesses. WasteMatch
                does not process payments.
              </p>
            </>
          )}
        </section>
        {mode === 'exchange' && (
          <ExchangePicker selected={selected} onSelect={setSelected} />
        )}
      </div>
      <div className="wm-quote-grid">
        <label>
          Message to owner (optional)
          <textarea name="note" maxLength={500} />
        </label>
      </div>
      {error && (
        <p role="alert" className="wm-market__error-text">
          {error}
        </p>
      )}
      <button
        className="wm-account-button"
        disabled={busy || (mode === 'exchange' && !selected)}
      >
        {busy ? 'Sending…' : 'Send ' + titles[mode]}
      </button>
    </form>
  );
}
