import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';
import { useAuth } from '../../api/useAuth';
import useMarketData from './useMarketData';
import {
  MarketPagination,
  MarketState,
  MaterialImage,
} from './MarketComponents';
import './Quotations.css';
import './Transactions.css';
import { BusinessContact } from './BusinessContact';
import { paymentLabel } from './materials';

const states = {
  reserved: 'Reserved',
  pickup_proposed: 'Pickup proposed',
  pickup_scheduled: 'Pickup scheduled',
  ready: 'Ready for collection',
  in_transit: 'Awaiting receipt',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
const labels = {
  'propose-pickup': 'Propose pickup',
  'confirm-pickup': 'Confirm pickup',
  ready: 'Mark ready',
  collect: 'Confirm handover',
  complete: 'Confirm receipt',
  cancel: 'Cancel transaction',
};
const stats = {
  active: 'Active transactions',
  completed: 'Completed',
  upcoming: 'Upcoming pickups',
  awaitingReceipt: 'Awaiting your receipt',
  reviews: 'Reviews received',
};
const formatDate = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});
const date = (value) =>
  value ? formatDate.format(new Date(value)) + ' IST' : '';
const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
});

function Rows({ items }) {
  return (
    <ul className="wm-quote-list">
      {items.map((item) => (
        <li key={item._id}>
          <Link to={'/transactions/' + item._id}>
            {item.material?.title || item.reference}
          </Link>
          <small>
            {item.reference} · {item.transactionMode}
            {item.isDemo ? ' · Demonstration' : ''}
          </small>
          <span className={'wm-quote-status wm-tx-status--' + item.status}>
            {states[item.status]}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function TransactionStats({ dashboard = false }) {
  const result = useMarketData('/transactions/summary');
  const data = result.payload?.data;
  return (
    <section className="wm-quote-panel" aria-label="Transaction statistics">
      {dashboard && (
        <>
          <h2>My Deals</h2>
          <Link to="/transactions">View My Deals</Link>
        </>
      )}
      <MarketState
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
      >
        {data && (
          <>
            <dl className="wm-quote-grid">
              {Object.entries(stats).map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{data[key]}</dd>
                </div>
              ))}
            </dl>
            {!!data.stock.length && (
              <p>
                Reserved in your inventory:{' '}
                {data.stock
                  .map((row) => row.quantity + ' ' + row._id)
                  .join(' · ')}
              </p>
            )}
            {dashboard &&
              (data.recent.length ? (
                <Rows items={data.recent} />
              ) : (
                <p>No recent transactions.</p>
              ))}
          </>
        )}
      </MarketState>
    </section>
  );
}

const filters = {
  direction: [
    'Perspective',
    {
      all: 'All transactions',
      purchases: 'Purchases and received materials',
      supplies: 'Supplies and outgoing materials',
    },
  ],
  status: [
    'Status',
    { '': 'All statuses', active: 'Active transactions', ...states },
  ],
  type: [
    'Listing type',
    {
      '': 'All listing types',
      sale: 'Sale',
      exchange: 'Exchange',
      donation: 'Donation',
    },
  ],
  sort: [
    'Date order',
    {
      newest: 'Newest first',
      oldest: 'Oldest first',
      updated: 'Recently updated',
    },
  ],
  upcoming: ['Pickup window', { '': 'Any pickup', true: 'Upcoming pickups' }],
};

export function TransactionsPage() {
  const [query, setQuery] = useState({
    direction: 'all',
    sort: 'newest',
    page: 1,
  });
  const result = useMarketData(
    '/transactions',
    new URLSearchParams(
      Object.entries(query).filter(([, value]) => value !== ''),
    ),
  );
  return (
    <div className="wm-quote">
      <header>
        <h1>My Deals</h1>
        <p>Manage reserved material, pickups and receipt confirmations.</p>
      </header>
      <TransactionStats />
      <section className="wm-quote-panel">
        <div className="wm-quote-grid">
          {Object.entries(filters).map(([key, [label, options]]) => (
            <label key={key}>
              {label}
              <select
                value={query[key] || ''}
                onChange={(event) =>
                  setQuery({ ...query, [key]: event.target.value, page: 1 })
                }
              >
                {Object.entries(options).map(([value, caption]) => (
                  <option value={value} key={value}>
                    {caption}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Search transactions
            <input
              type="search"
              maxLength={100}
              placeholder="Material or reference"
              value={query.q || ''}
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
            'No transactions match these filters'
          }
        >
          {result.payload && (
            <>
              <Rows items={result.payload.data} />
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

function Submit({ children, send, label }) {
  const guard = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (guard.current) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    guard.current = true;
    setBusy(true);
    setError('');
    try {
      await send(values);
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      guard.current = false;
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

function Dialog({ title, children, close }) {
  const dialog = useRef(null);
  return (
    <dialog
      ref={(element) => {
        dialog.current = element;
        if (element && !element.open) element.showModal();
      }}
      className="wm-quote-dialog wm-tx-no-print"
      aria-labelledby="wm-tx-action"
      onCancel={close}
    >
      <h2 id="wm-tx-action">{title}</h2>
      {children}
      <button className="wm-tx-back" type="button" onClick={close}>
        Go back
      </button>
    </dialog>
  );
}

export function StartTransaction({ quotation, buyer }) {
  const result = useMarketData('/transactions/quotation/' + quotation._id);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const item = result.payload?.data;
  async function start() {
    const { data } = await httpClient.post('/transactions', {
      quotationId: quotation._id,
    });
    navigate('/transactions/' + data.data._id);
  }
  return (
    <div className="wm-quote-actions">
      {result.error && (
        <>
          <p role="alert">{result.error}</p>
          <button onClick={result.reload}>Retry transaction lookup</button>
        </>
      )}
      {item && <Link to={'/transactions/' + item._id}>View transaction</Link>}
      {buyer && result.payload && !item && (
        <button className="wm-account-button" onClick={() => setOpen(true)}>
          Confirm deal
        </button>
      )}
      {open && (
        <Dialog title="Reserve agreed material" close={() => setOpen(false)}>
          <Submit label="Reserve material" send={start}>
            <p>
              WasteMatch will recheck both businesses and the agreed stock
              before reserving material.
            </p>
          </Submit>
        </Dialog>
      )}
    </div>
  );
}

function Details({ item }) {
  const pickup = item.pickupSchedule;
  const terms = item.agreedTerms;
  return (
    <>
      <section className="wm-quote-panel">
        <div className="wm-quote-material">
          <MaterialImage image={item.material?.image} />
          <div>
            <h2>{item.material?.title}</h2>
            <p>
              {item.transactionMode} · {item.material?.city}
            </p>
          </div>
        </div>
        <p>
          Buyer: {item.buyer?.businessName} · Supplier:{' '}
          {item.supplier?.businessName}
        </p>
        <p>
          Agreed quantity:{' '}
          <strong>
            {item.reservedQuantity} {item.unit}
          </strong>
        </p>
        {item.transactionMode === 'sale' && (
          <>
            <p>
              {money.format(terms.pricePaise / 100)} per {item.unit} ·{' '}
              <strong>{money.format(terms.totalPaise / 100)}</strong>
            </p>
            <p>
              Arrange payment directly with the other business. WasteMatch does
              not verify payment.
            </p>
          </>
        )}
        {item.transactionMode === 'sale' && (
          <p>Payment preference: {paymentLabel(terms?.paymentPreference)}</p>
        )}
        {item.transactionMode === 'donation' && (
          <p>
            <strong>Free</strong>
          </p>
        )}
        {terms?.exchangeOfferDetails && <p>{terms.exchangeOfferDetails}</p>}
        {terms?.collectionTerms && (
          <p>Collection preferences: {terms.collectionTerms}</p>
        )}
        <ul>
          {item.commitments.map((entry) => (
            <li key={entry.listing}>
              {entry.title} · {entry.quantity} {entry.unit}
            </li>
          ))}
        </ul>
        <p>
          {item.status === 'completed'
            ? 'Reserved stock was transferred.'
            : item.status === 'cancelled'
              ? 'Reserved stock was released.'
              : 'Committed quantities are reserved and removed from availability.'}
        </p>
        {item.cancellationReason && (
          <p>Cancellation reason: {item.cancellationReason}</p>
        )}
        {item.completedAt && <p>Receipt confirmed: {date(item.completedAt)}</p>}
      </section>
      <section className="wm-quote-panel">
        <h2>Pickup</h2>
        {pickup?.scheduledDate ? (
          <>
            <p>
              {date(pickup.scheduledDate)} · {pickup.timeWindow}
            </p>
            <p>{pickup.address}</p>
            {pickup.dockInstructions && <p>{pickup.dockInstructions}</p>}
            <p>Pickup contact: {pickup.contactPhone}</p>
            <p>
              {pickup.confirmedAt
                ? 'Confirmed ' + date(pickup.confirmedAt)
                : 'Waiting for the other participant to confirm.'}
            </p>
          </>
        ) : (
          <p>No pickup proposed yet.</p>
        )}
        {item.handedOverAt && (
          <p>Handover recorded: {date(item.handedOverAt)}</p>
        )}
      </section>
    </>
  );
}

function PickupFields() {
  return (
    <div className="wm-quote-grid">
      <label>
        Pickup date (IST)
        <input name="date" type="date" required />
      </label>
      <label>
        Start time (IST)
        <input name="start" type="time" required />
      </label>
      <label>
        End time (IST)
        <input name="end" type="time" required />
      </label>
      <label>
        Pickup address
        <input name="address" required minLength={5} maxLength={250} />
      </label>
      <label>
        Pickup contact number
        <input name="phone" type="tel" required minLength={10} maxLength={20} />
      </label>
      <label>
        Collection instructions
        <textarea name="instructions" maxLength={300} />
      </label>
    </div>
  );
}

function Action({ action, item, close, done }) {
  async function send(values) {
    await httpClient.post('/transactions/' + item._id + '/' + action, {
      revision: item.revision,
      ...(action === 'propose-pickup' && { pickup: values }),
      ...(action === 'cancel' && { reason: values.reason }),
    });
    done();
  }
  return (
    <Dialog title={labels[action]} close={close}>
      <Submit send={send} label={labels[action]}>
        {action === 'propose-pickup' && <PickupFields />}
        {action === 'cancel' && (
          <>
            <p>
              Cancellation returns reserved stock to availability. A new
              quotation is required to start again.
            </p>
            <label>
              Cancellation reason
              <textarea name="reason" required minLength={10} maxLength={500} />
            </label>
          </>
        )}
        {action === 'collect' && (
          <p>
            Confirm physical handover
            {item.commitments.length > 1
              ? ' and receipt of the buyer’s exchange material'
              : ''}
            . Cancellation closes after this step.
          </p>
        )}
        {action === 'complete' && (
          <p>
            Confirm receipt
            {item.commitments.length > 1
              ? ' and handover of your committed exchange material'
              : ''}
            . This finalizes the stock transfer.
          </p>
        )}
        {['ready', 'confirm-pickup'].includes(action) && (
          <p>Confirm this update for {item.reference}.</p>
        )}
      </Submit>
    </Dialog>
  );
}

function ReviewRows({ items }) {
  return (
    <ul className="wm-quote-list wm-tx-reviews">
      {items.map((row) => (
        <li key={row._id}>
          <strong>
            {row.rating}/5 {row.isDemo ? ' · Demonstration' : ''}
          </strong>
          {row.reviewer?.businessName && (
            <span>{row.reviewer.businessName}</span>
          )}
          <p>{row.comment}</p>
          <small>{date(row.createdAt)}</small>
        </li>
      ))}
    </ul>
  );
}

export function SupplierReviews({ id }) {
  const [page, setPage] = useState(1);
  const result = useMarketData(
    '/materials/' + id + '/reviews',
    new URLSearchParams({ page, limit: 5 }),
  );
  return (
    <section className="wm-quote-panel">
      <h2>Supplier reviews</h2>
      <MarketState
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
        empty={
          result.payload?.data.length === 0 && 'No transaction reviews yet'
        }
      >
        {result.payload && (
          <>
            {result.payload.reviewCount > 0 && (
              <p>
                {result.payload.average.toFixed(1)}/5 from{' '}
                {result.payload.reviewCount} review(s)
              </p>
            )}
            <ReviewRows items={result.payload.data} />
            <MarketPagination
              pagination={result.payload.pagination}
              onPage={setPage}
            />
          </>
        )}
      </MarketState>
    </section>
  );
}

function TransactionReviews({ id }) {
  const { user } = useAuth();
  const result = useMarketData('/transactions/' + id + '/reviews');
  const items = result.payload?.data || [];
  const reviewed = items.some(
    (row) => row.reviewer?._id === (user.id || user._id),
  );
  async function send(values) {
    await httpClient.post('/transactions/' + id + '/reviews', {
      rating: Number(values.rating),
      comment: values.comment,
    });
    result.reload();
  }
  return (
    <section className="wm-quote-panel wm-tx-no-print">
      <h2>Transaction reviews</h2>
      <MarketState
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
      >
        {result.payload && (
          <>
            {items.length ? (
              <ReviewRows items={items} />
            ) : (
              <p>No reviews yet.</p>
            )}
            {!reviewed && (
              <Submit label="Submit review" send={send}>
                <p>
                  Reviews are permanent and may be shown publicly without
                  transaction details.
                </p>
                <div className="wm-quote-grid">
                  <label>
                    Rating
                    <select name="rating" required defaultValue="">
                      <option value="">Choose a rating</option>
                      {[5, 4, 3, 2, 1].map((number) => (
                        <option key={number} value={number}>
                          {number} / 5
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Feedback
                    <textarea
                      name="comment"
                      minLength={3}
                      maxLength={1000}
                      required
                    />
                  </label>
                </div>
              </Submit>
            )}
          </>
        )}
      </MarketState>
    </section>
  );
}

export function TransactionDetailPage({ printable = false }) {
  const { id } = useParams();
  const result = useMarketData(
    '/transactions/' + id + (printable ? '/summary' : ''),
  );
  const [action, setAction] = useState('');
  const [notice, setNotice] = useState('');
  const item = result.payload?.data;
  return (
    <div className={'wm-quote ' + (printable ? 'wm-tx-print' : '')}>
      <Link
        className="wm-tx-no-print"
        to={printable ? '/transactions/' + id : '/transactions'}
      >
        Back to {printable ? 'transaction' : 'transactions'}
      </Link>
      {notice && <p role="status">{notice}</p>}
      <MarketState
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
      >
        {item && (
          <>
            <header>
              {printable && (
                <p className="wm-tx-brand">WasteMatch · Transaction summary</p>
              )}
              <h1>{item.reference}</h1>
              <p>
                {states[item.status]}
                {item.isDemo ? ' · Demonstration' : ''}
              </p>
              <p>
                Quotation {item.quotationReference} · Created{' '}
                {date(item.createdAt)}
              </p>
              {printable ? (
                <button
                  className="wm-account-button wm-tx-no-print"
                  onClick={() => window.print()}
                >
                  Print or save PDF
                </button>
              ) : (
                <Link to={'/transactions/' + id + '/summary'}>
                  View transaction summary
                </Link>
              )}
            </header>
            {!printable && <BusinessContact contact={item.contact} />}
            <Details item={item} />
            <section className="wm-quote-panel">
              <h2>Transaction timeline</h2>
              <ol className="wm-quote-timeline">
                {item.statusHistory.map((entry, index) => (
                  <li key={index}>
                    <strong>{states[entry.status]}</strong> ·{' '}
                    {entry.actor === item.buyer?._id ? 'Buyer' : 'Supplier'}
                    <time dateTime={entry.at}>{date(entry.at)}</time>
                  </li>
                ))}
              </ol>
              {!printable && (
                <div className="wm-quote-actions">
                  {item.actions.map((key) => (
                    <button
                      key={key}
                      className="wm-account-button"
                      onClick={() => setAction(key)}
                    >
                      {labels[key]}
                    </button>
                  ))}
                  <button type="button" onClick={result.reload}>
                    Refresh transaction
                  </button>
                </div>
              )}
            </section>
            {printable && (
              <p>
                For transaction reference only. WasteMatch does not certify
                material quality or payment.
              </p>
            )}
            {!printable && item.status === 'completed' && (
              <TransactionReviews id={id} />
            )}
            {action && (
              <Action
                action={action}
                item={item}
                close={() => setAction('')}
                done={() => {
                  setAction('');
                  setNotice('Transaction updated.');
                  result.reload();
                }}
              />
            )}
          </>
        )}
      </MarketState>
    </div>
  );
}
