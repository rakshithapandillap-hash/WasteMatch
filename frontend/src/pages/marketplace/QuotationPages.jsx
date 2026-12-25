import { useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';
import { useAuth } from '../../api/useAuth';
import {
  MarketPagination,
  MarketState,
  MaterialImage,
} from './MarketComponents';
import useMarketData from './useMarketData';
import './Quotations.css';
import { SimpleRequest } from './SimpleRequest';
import { paymentLabel } from './materials';
import { BusinessContact } from './BusinessContact';
import { StartTransaction } from './TransactionPages';

const statuses = {
  pending: 'Pending',
  countered: 'In negotiation',
  accepted: 'Accepted',
  rejected: 'Rejected',
  withdrawn: 'Cancelled',
  expired: 'Expired',
};
const metrics = {
  newReceived: 'New received requests',
  pendingSent: 'Pending sent requests',
  sent: 'Sent',
  received: 'Received',
  pendingResponses: 'Awaiting your response',
  activeNegotiations: 'Active negotiations',
  accepted: 'Accepted',
};
const actions = {
  accept: 'Accept offer',
  counteroffer: 'Submit counteroffer',
  reject: 'Reject offer',
  cancel: 'Cancel quotation',
};
const types = ['sale', 'exchange', 'donation'];
const money = (paise) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
    paise / 100,
  );

function Status({ value }) {
  return (
    <span className={'wm-quote-status wm-quote-status--' + value}>
      {statuses[value] || value}
    </span>
  );
}

function Rows({ records }) {
  return (
    <ul className="wm-quote-list">
      {records.map((item) => (
        <li key={item._id}>
          <MaterialImage image={item.material?.image} />
          <Link to={'/quotations/' + item._id}>
            {item.material?.title || item.reference}
          </Link>
          <small>
            {item.reference} · {item.transactionMode}
            {item.isDemo && ' · Demonstration'}
          </small>
          <div>
            <p>
              {item.buyer?.businessName} → {item.supplier?.businessName}
            </p>
            <time>{new Date(item.createdAt).toLocaleDateString('en-IN')}</time>
            <Terms offer={item.currentOffer} />
            {item.transactionMode === 'donation' && <strong>Free</strong>}
          </div>
          <Status value={item.status} />
        </li>
      ))}
    </ul>
  );
}

export function QuotationSummary({ recent = false }) {
  const { payload, loading, error, reload } = useMarketData(
    '/quotations/summary',
  );
  return (
    <section className="wm-quote-panel">
      {recent && (
        <>
          <h2>Requests &amp; Offers</h2>
          <Link to="/quotations">View Requests &amp; Offers</Link>
        </>
      )}
      <MarketState loading={loading} error={error} onRetry={reload}>
        {payload && (
          <>
            <dl className="wm-quote-grid">
              {Object.entries(metrics).map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{payload.data[key]}</dd>
                </div>
              ))}
            </dl>
            {recent &&
              (payload.data.recent.length ? (
                <Rows records={payload.data.recent} />
              ) : (
                <p>No request activity yet.</p>
              ))}
          </>
        )}
      </MarketState>
    </section>
  );
}

const filters = {
  direction: {
    all: 'All quotations',
    sent: 'Sent quotations',
    received: 'Received quotations',
  },
  status: { '': 'All statuses', ...statuses },
  type: {
    '': 'All types',
    ...Object.fromEntries(types.map((type) => [type, type])),
  },
  sort: {
    updated: 'Recently updated',
    newest: 'Newest first',
    oldest: 'Oldest first',
  },
};

export function QuotationsPage() {
  const [query, setQuery] = useState({
    direction: 'received',
    status: '',
    type: '',
    sort: 'updated',
    q: '',
    page: 1,
  });
  const result = useMarketData(
    '/quotations',
    new URLSearchParams(
      Object.entries(query).filter(([, value]) => value !== ''),
    ),
  );
  return (
    <div className="wm-quote">
      <h1>Requests &amp; Offers</h1>
      <QuotationSummary />
      <div className="wm-quote-actions" aria-label="Request direction">
        {['received', 'sent'].map((direction) => (
          <button
            className="wm-market-button"
            key={direction}
            aria-pressed={query.direction === direction}
            onClick={() => setQuery({ ...query, direction, page: 1 })}
          >
            {direction === 'received' ? 'Received Requests' : 'Sent Requests'}
          </button>
        ))}
      </div>
      <section className="wm-quote-panel">
        <div className="wm-quote-grid">
          {Object.entries(filters)
            .filter(([key]) => key !== 'direction')
            .map(([key, options]) => (
              <label key={key}>
                {key === 'type'
                  ? 'Listing type'
                  : key[0].toUpperCase() + key.slice(1)}
                <select
                  value={query[key]}
                  onChange={(event) =>
                    setQuery({ ...query, [key]: event.target.value, page: 1 })
                  }
                >
                  {Object.entries(options).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          <label>
            Search quotations
            <input
              type="search"
              maxLength={100}
              placeholder="Material or reference"
              value={query.q}
              onChange={(event) =>
                setQuery({ ...query, q: event.target.value, page: 1 })
              }
            />
          </label>
        </div>
        <MarketState
          loading={result.loading}
          error={result.error}
          onRetry={result.reload}
          empty={
            result.payload?.data.length === 0 &&
            'No quotations match these filters'
          }
        >
          {result.payload && (
            <>
              <Rows records={result.payload.data} />
              <MarketPagination
                pagination={result.payload.pagination}
                onPage={(page) => setQuery({ ...query, page })}
              />
            </>
          )}
        </MarketState>
      </section>
    </div>
  );
}

function OfferForm({ listing, offer, requirement, send, label }) {
  const unit = offer?.unit || requirement?.unit || listing.unit;
  const units = ['kg', 'MT'].includes(unit) ? ['kg', 'MT'] : [unit];
  const [quantity, setQuantity] = useState(
    offer?.quantity ??
      requirement?.requiredQuantity ??
      listing.minOrderQuantity ??
      '',
  );
  const ratio =
    listing.unit === 'MT' && unit === 'kg'
      ? 0.001
      : listing.unit === 'kg' && unit === 'MT'
        ? 1000
        : 1;
  const [selectedUnit, setSelectedUnit] = useState(unit);
  const [price, setPrice] = useState(
    offer
      ? offer.pricePaise / 100
      : listing.pricePerUnit
        ? Number((listing.pricePerUnit * ratio).toFixed(2))
        : '',
  );
  return (
    <Form send={send} label={label}>
      <div className="wm-quote-grid">
        <label>
          Requested quantity
          <input
            name="quantity"
            type="number"
            min="0.000001"
            step="0.000001"
            required
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </label>
        <label>
          Measurement unit
          <select
            name="unit"
            value={selectedUnit}
            onChange={(event) => setSelectedUnit(event.target.value)}
          >
            {units.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        {listing.transactionMode === 'sale' && (
          <>
            <label>
              Unit price (INR/{selectedUnit})
              <input
                name="pricePerUnit"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
            </label>
            <p>
              Estimated total{' '}
              <strong>{money(Number(quantity) * Number(price) * 100)}</strong>
            </p>
          </>
        )}
        {listing.transactionMode === 'exchange' && (
          <>
            <label>
              Proposed exchange terms
              <textarea
                name="exchangeTerms"
                required
                maxLength={500}
                defaultValue={offer?.exchangeOfferDetails}
              />
            </label>
            <label>
              Quantity of offered material
              <input
                name="offeredQuantity"
                defaultValue={offer?.offeredQuantity}
                type="number"
                min="0.000001"
                step="0.000001"
              />
            </label>
          </>
        )}
        <label>
          Collection preferences
          <textarea
            name="collectionTerms"
            maxLength={500}
            defaultValue={offer?.collectionTerms}
          />
        </label>
        <label>
          Message
          <textarea name="note" maxLength={500} />
        </label>
        <label>
          Offer validity (days)
          <input
            name="validDays"
            type="number"
            min="1"
            max="30"
            defaultValue="7"
            required
          />
        </label>
      </div>
    </Form>
  );
}

function Form({ send, label, children }) {
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    const values = Object.fromEntries(
      [...new FormData(event.currentTarget)]
        .filter(([, value]) => value !== '')
        .map(([key, value]) => [
          key,
          ['quantity', 'pricePerUnit', 'offeredQuantity', 'validDays'].includes(
            key,
          )
            ? Number(value)
            : value,
        ]),
    );
    sending.current = true;
    setBusy(true);
    setError('');
    try {
      await send(values);
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      {children}
      {error && (
        <p role="alert" className="wm-market__error-text">
          {error}
        </p>
      )}
      <button className="wm-account-button" disabled={busy}>
        {busy ? 'Saving…' : label}
      </button>
    </form>
  );
}

export function QuotationForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const linkedId = params.get('requirement');
  const listing = useMarketData('/materials/' + id);
  const linked = useMarketData(linkedId ? '/requirements/' + linkedId : null);
  const item = listing.payload?.data;
  const owned = item && item.ownerId === (user.id || user._id);
  return (
    <div className="wm-quote">
      <Link to={'/materials/' + id}>Back to material</Link>
      <MarketState
        loading={listing.loading || linked.loading}
        error={listing.error || linked.error}
        onRetry={() => {
          listing.reload();
          linked.reload();
        }}
      >
        {owned ? (
          <Link to={'/inventory/' + id + '/edit'}>Manage Listing</Link>
        ) : (
          item &&
          (!linkedId || linked.payload) && (
            <SimpleRequest
              key={id}
              listing={item}
              requirement={linked.payload?.data}
            />
          )
        )}
      </MarketState>
    </div>
  );
}

function Terms({ offer }) {
  if (!offer) return null;
  return (
    <div className="wm-quote-terms">
      <strong>
        {offer.quantity} {offer.unit}
      </strong>
      {offer.pricePaise != null && (
        <p>
          {money(offer.pricePaise)} per {offer.unit} · {money(offer.totalPaise)}{' '}
          total
        </p>
      )}
      {offer.pricePaise != null && (
        <p>Payment preference: {paymentLabel(offer.paymentPreference)}</p>
      )}
      {offer.exchangeOfferDetails && <p>{offer.exchangeOfferDetails}</p>}
      {offer.offeredTitle && (
        <p>
          {offer.offeredTitle} · {offer.offeredQuantity} {offer.offeredUnit}
        </p>
      )}
      {offer.collectionTerms && <p>Collection: {offer.collectionTerms}</p>}
      {offer.note && <p>{offer.note}</p>}
    </div>
  );
}

export function QuotationDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [action, setAction] = useState('');
  const { state } = useLocation();
  const [notice, setNotice] = useState(state?.notice || '');
  const { payload, loading, error, reload } = useMarketData(
    '/quotations/' + id,
  );
  const quote = payload?.data;
  const current = quote?.currentOffer;
  const live =
    ['pending', 'countered'].includes(quote?.status) &&
    new Date(quote.expiresAt) > new Date();
  const userId = user.id || user._id;
  const choices = live
    ? [
        ...(current?.actor !== userId
          ? ['accept', 'counteroffer', 'reject']
          : []),
        ...(quote.buyer?._id === userId ? ['cancel'] : []),
      ]
    : [];
  async function send(values) {
    await httpClient.post('/quotations/' + id + '/' + action, {
      revision: quote.revision,
      ...values,
    });
    setAction('');
    setNotice('Quotation updated.');
    reload();
  }
  return (
    <div className="wm-quote">
      <Link to="/quotations">Back to requests and offers</Link>
      {notice && <p role="status">{notice}</p>}
      <MarketState loading={loading} error={error} onRetry={reload}>
        {quote && (
          <>
            <h1>{quote.reference}</h1>
            <Status value={quote.status} />
            {quote.isDemo && (
              <p>Demonstration quotation and negotiation history</p>
            )}
            <section className="wm-quote-panel">
              <div className="wm-quote-material">
                <MaterialImage image={quote.material?.image} />
                <div>
                  <h2>{quote.material?.title}</h2>
                  <p>
                    {quote.transactionMode} · {quote.material?.city}
                  </p>
                </div>
              </div>
              <p>
                Buyer: {quote.buyer?.businessName} · Supplier:{' '}
                {quote.supplier?.businessName}
              </p>
              {quote.requirement && (
                <Link to={'/requirements/' + quote.requirement}>
                  Linked buyer requirement
                </Link>
              )}
            </section>
            <section className="wm-quote-panel">
              {quote.acceptedTerms && (
                <BusinessContact contact={quote.contact} />
              )}
              <h2>
                {quote.acceptedTerms ? 'Final agreed terms' : 'Current offer'}
              </h2>
              <Terms offer={quote.acceptedTerms || current} />
              {live && (
                <p>
                  {current?.actor === userId
                    ? 'Awaiting the other business.'
                    : 'Your response is required.'}{' '}
                  Valid until {new Date(quote.expiresAt).toLocaleString()}.
                </p>
              )}
              {quote.acceptedTerms && (
                <StartTransaction
                  quotation={quote}
                  buyer={quote.buyer?._id === userId}
                />
              )}
              <div className="wm-quote-actions">
                {choices.map((key) => (
                  <button
                    className="wm-account-button"
                    key={key}
                    onClick={() => setAction(key)}
                  >
                    {actions[key]}
                  </button>
                ))}
                {live && (
                  <button
                    type="button"
                    onClick={() => {
                      setAction('');
                      reload();
                    }}
                  >
                    Refresh offer
                  </button>
                )}
              </div>
            </section>
            <section className="wm-quote-panel">
              <h2>Negotiation timeline</h2>
              <ol className="wm-quote-timeline">
                {quote.negotiationHistory.map((entry, index) => (
                  <li key={index}>
                    <strong>
                      {entry.action === 'requested'
                        ? 'Requested'
                        : statuses[entry.action]}
                      {entry.action !== 'expired' && ' · ' + entry.actorRole}
                    </strong>
                    <time dateTime={entry.createdAt}>
                      {new Date(entry.createdAt).toLocaleString()}
                    </time>
                    <Terms offer={entry} />
                  </li>
                ))}
              </ol>
            </section>
            {action && (
              <dialog
                ref={(element) => {
                  if (element && !element.open) element.showModal();
                }}
                className="wm-quote-dialog"
                aria-labelledby="quote-action"
                onCancel={() => setAction('')}
              >
                <h2 id="quote-action">{actions[action]}</h2>
                {action === 'counteroffer' ? (
                  <OfferForm
                    listing={quote}
                    offer={current}
                    send={send}
                    label={actions[action]}
                  />
                ) : (
                  <Form send={send} label={actions[action]}>
                    <p>Confirm this action for {quote.reference}.</p>
                  </Form>
                )}
                <button type="button" onClick={() => setAction('')}>
                  Go back
                </button>
              </dialog>
            )}
          </>
        )}
      </MarketState>
    </div>
  );
}
