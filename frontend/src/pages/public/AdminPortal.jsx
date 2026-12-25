import { useRef, useState } from 'react';
import {
  Activity,
  Building2,
  ClipboardList,
  FileClock,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  Package,
  Shield,
  Star,
  UserRound,
} from 'lucide-react';
import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { useAuth } from '../../api/useAuth';
import { apiMessage } from '../../api/authSession';
import httpClient from '../../api/httpClient';
import useMarketData from '../marketplace/useMarketData';
import { CATEGORIES } from '../marketplace/materials';
import {
  MaterialImage,
  MarketPagination,
  MarketState,
} from '../marketplace/MarketComponents';
import AdminCustomersPage from './AdminCustomersPage';
import { REVIEW_LABELS } from './profileFields';
import './AdminPortal.css';

const directories = {
  businesses: {
    label: 'Business Management',
    to: '/admin/customers',
    icon: Building2,
    name: 'businessName',
    columns: [
      ['Business', 'businessName'],
      ['Approval', 'reviewStatus'],
      ['Access', 'isActive'],
      ['City', 'city'],
    ],
    filters: {
      status: ['pending', 'approved', 'changes_requested', 'rejected'],
      access: ['active', 'inactive'],
    },
  },
  materials: {
    label: 'Material Management',
    icon: Package,
    name: 'title',
    columns: [
      ['Material', 'title'],
      ['Supplier', 'supplier.businessName'],
      ['Category', 'category'],
      ['Type', 'transactionMode'],
      ['Available', 'availableQuantity'],
      ['Status', 'status'],
    ],
    filters: {
      category: CATEGORIES,
      type: ['sale', 'exchange', 'donation'],
      status: [
        'active',
        'paused',
        'reserved',
        'fulfilled',
        'withdrawn',
        'moderated',
      ],
    },
  },
  requirements: {
    label: 'Buyer Requirements',
    icon: ClipboardList,
    name: 'title',
    columns: [
      ['Requirement', 'title'],
      ['Buyer', 'buyer.businessName'],
      ['Category', 'category'],
      ['Visibility', 'shared'],
      ['Status', 'status'],
    ],
    filters: {
      category: CATEGORIES,
      visibility: ['shared', 'private'],
      status: [
        'open',
        'matched',
        'fulfilled',
        'closed',
        'cancelled',
        'expired',
      ],
    },
  },
  requests: {
    label: 'Requests & Offers',
    icon: MessagesSquare,
    name: 'reference',
    columns: [
      ['Reference', 'reference'],
      ['Material', 'material.title'],
      ['Buyer', 'buyer.businessName'],
      ['Supplier', 'supplier.businessName'],
      ['Type', 'transactionMode'],
      ['Status', 'status'],
      ['Created', 'createdAt'],
    ],
    filters: {
      type: ['sale', 'exchange', 'donation'],
      status: [
        'pending',
        'countered',
        'accepted',
        'rejected',
        'withdrawn',
        'expired',
        'converted',
      ],
    },
  },
  deals: {
    label: 'Deal Monitoring',
    icon: Handshake,
    name: 'reference',
    columns: [
      ['Reference', 'reference'],
      ['Material', 'material.title'],
      ['Buyer', 'buyer.businessName'],
      ['Supplier', 'supplier.businessName'],
      ['Type', 'transactionMode'],
      ['Status', 'status'],
    ],
    filters: {
      type: ['sale', 'exchange', 'donation'],
      status: [
        'reserved',
        'pickup_proposed',
        'pickup_scheduled',
        'ready',
        'in_transit',
        'completed',
        'cancelled',
      ],
    },
  },
  reviews: {
    label: 'Reviews',
    icon: Star,
    name: 'rating',
    columns: [
      ['Rating', 'rating'],
      ['Author', 'reviewer.businessName'],
      ['Business', 'reviewee.businessName'],
      ['Visibility', 'isModeratedHidden'],
      ['Created', 'createdAt'],
    ],
    filters: { visibility: ['visible', 'hidden'] },
  },
  audit: {
    label: 'Audit Logs',
    icon: FileClock,
    name: 'action',
    columns: [
      ['Action', 'action'],
      ['Actor', 'actor.businessName'],
      ['Role', 'actorRole'],
      ['Record type', 'entityType'],
      ['Record ID', 'entityId'],
      ['Time', 'createdAt'],
    ],
    filters: {
      type: [
        'User',
        'MaterialListing',
        'BuyerRequirement',
        'SavedMaterial',
        'Quotation',
        'Transaction',
        'Review',
        'System',
      ],
    },
  },
};

const navigation = [
  ['Overview', '/admin', LayoutDashboard],
  ...[
    'businesses',
    'materials',
    'requirements',
    'requests',
    'deals',
    'reviews',
  ].map((key) => [
    directories[key].label,
    directories[key].to || '/admin/' + key,
    directories[key].icon,
  ]),
  ['Reports & Analytics', '/admin/reports', Activity],
  ['Audit Logs', '/admin/audit', FileClock],
  ['My Profile', '/admin/profile', UserRound],
];
const number = new Intl.NumberFormat('en-IN');
const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
});
const date = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const pretty = (value) => String(value).replaceAll('_', ' ');
const read = (row, key) =>
  key.split('.').reduce((value, field) => value?.[field], row);

function Status({ value }) {
  return <span className="wm-admin-status">{value}</span>;
}
function display(row, key) {
  const value = read(row, key);
  if (key === 'title' && row.shared === false) return 'Private requirement';
  if (key === 'isActive')
    return (
      <Status
        value={value ? 'Active' : row.suspendedAt ? 'Suspended' : 'Inactive'}
      />
    );
  if (key === 'shared') return value ? 'Shared' : 'Private';
  if (key === 'isModeratedHidden')
    return <Status value={value ? 'Hidden' : 'Visible'} />;
  if (key === 'reviewStatus') return <Status value={REVIEW_LABELS[value]} />;
  if (key === 'status') return <Status value={pretty(value)} />;
  if (value == null || value === '') return '—';
  if (key.endsWith('At') || key.endsWith('Date'))
    return date.format(new Date(value));
  return typeof value === 'number' ? number.format(value) : String(value);
}
function Heading({ title }) {
  return <h1>{title}</h1>;
}

export function AdminWorkspace() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    try {
      await logout();
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="wm-admin">
      <header className="wm-admin-top">
        <Link to="/admin">
          <Shield size={20} aria-hidden="true" /> WasteMatch Admin
        </Link>
        <button
          className="wm-admin-menu"
          type="button"
          aria-expanded={open}
          aria-controls="admin-navigation"
          onClick={() => setOpen(!open)}
        >
          <Menu size={20} aria-hidden="true" /> Navigation
        </button>
        <span>{user.fullName}</span>
      </header>
      <nav
        id="admin-navigation"
        className={'wm-admin-nav' + (open ? ' wm-admin-nav--open' : '')}
        aria-label="Admin Portal"
      >
        {navigation.map(([label, to, Icon]) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/admin'}
            onClick={() => setOpen(false)}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
        <button type="button" disabled={busy} onClick={signOut}>
          <LogOut size={18} aria-hidden="true" />
          Sign Out
        </button>
      </nav>
      <main className="wm-admin-main">
        {error && <p role="alert">{error}</p>}
        <Outlet />
      </main>
    </div>
  );
}

function SmallChart({ title, rows }) {
  const scale = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section className="wm-admin-panel">
      <h2>{title}</h2>
      {rows.length ? (
        <ul className="wm-admin-bars">
          {rows.map(({ _id, count }) => (
            <li key={_id}>
              <span>{_id}</span>
              <strong>{number.format(count)}</strong>
              <span className="wm-admin-bar" aria-hidden="true">
                <i style={{ width: (count / scale) * 100 + '%' }} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No records for this period.</p>
      )}
    </section>
  );
}

export function AdminOverview({ reports = false }) {
  const result = useMarketData('/admin/overview');
  const data = result.payload?.data;
  const tiles = data
    ? [
        ['Total businesses', data.businesses],
        ['Pending approvals', data.pending],
        ['Approved businesses', data.approved],
        ['Active listings', data.materials],
        ['Sale listings', data.modes.sale || 0],
        ['Exchange listings', data.modes.exchange || 0],
        ['Donation listings', data.modes.donation || 0],
        ['Pending requests', data.pendingRequests],
        ['Active deals', data.activeDeals],
        ['Completed deals', data.completedDeals],
      ]
    : [];
  return (
    <>
      <Heading title={reports ? 'Reports & Analytics' : 'Overview'} />
      {reports && (
        <section className="wm-admin-panel">
          <h2>CSV exports</h2>
          <ul className="wm-admin-downloads">
            {['businesses', 'materials', 'requests', 'deals'].map(
              (directory) => (
                <li key={directory}>
                  <a
                    className="wm-admin-button"
                    href={
                      httpClient.defaults.baseURL +
                      '/admin/reports/' +
                      directory +
                      '.csv'
                    }
                  >
                    Download {directory} CSV
                  </a>
                </li>
              ),
            )}
          </ul>
        </section>
      )}
      <MarketState
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
      >
        {data && (
          <>
            <dl className="wm-admin-stats">
              {tiles.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{number.format(value)}</dd>
                </div>
              ))}
            </dl>
            <div className="wm-admin-charts">
              <SmallChart
                title="Active listings by category"
                rows={data.categories}
              />
              <SmallChart
                title="Business registrations · last six months"
                rows={data.registrations}
              />
              <SmallChart
                title="Deals created · last six months"
                rows={data.deals}
              />
            </div>
          </>
        )}
      </MarketState>
    </>
  );
}

export function AdminDirectory({ directory }) {
  const config = directories[directory];
  const [query, setQuery] = useState({ page: 1 });
  const result = useMarketData(
    '/admin/' + directory,
    new URLSearchParams(query),
  );
  const rows = result.payload?.data;
  function filter(event) {
    event.preventDefault();
    const params = Object.fromEntries(
      [...new FormData(event.currentTarget)]
        .filter(([, value]) => String(value).trim())
        .map(([key, value]) => [key, String(value).trim()]),
    );
    setQuery({ ...params, page: 1 });
  }
  return (
    <>
      <Heading title={config.label} />
      <section className="wm-admin-panel">
        <form
          className="wm-admin-filters"
          onSubmit={filter}
          onReset={() => setQuery({ page: 1 })}
        >
          <label>
            Search
            <input name="q" type="search" maxLength={100} />
          </label>
          {Object.entries(config.filters).map(([name, values]) => (
            <label key={name}>
              {name}
              <select name={name}>
                <option value="">All</option>
                {values.map((value) => (
                  <option key={value} value={value}>
                    {pretty(value)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button className="wm-admin-button">Apply filters</button>
          <button className="wm-admin-secondary" type="reset">
            Clear
          </button>
        </form>
        <MarketState
          loading={result.loading}
          error={result.error}
          onRetry={result.reload}
          empty={rows?.length === 0 && 'No records match these filters'}
        >
          {!!rows?.length && (
            <>
              <div
                className="wm-admin-table"
                tabIndex={0}
                role="region"
                aria-label={config.label + ' table'}
              >
                <table>
                  <thead>
                    <tr>
                      {config.columns.map(([label]) => (
                        <th scope="col" key={label}>
                          {label}
                        </th>
                      ))}
                      <th scope="col">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row._id}>
                        {config.columns.map(([label, key]) => (
                          <td key={label}>{display(row, key)}</td>
                        ))}
                        <td>
                          <Link
                            to={
                              (config.to || '/admin/' + directory) +
                              '/' +
                              row._id
                            }
                            aria-label={
                              'View ' + (row[config.name] || 'record')
                            }
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <MarketPagination
                pagination={result.payload.pagination}
                onPage={(page) => setQuery({ ...query, page })}
              />
            </>
          )}
        </MarketState>
      </section>
    </>
  );
}

function moderation(directory, row) {
  if (directory === 'businesses')
    return row.isActive
      ? ['suspend', 'Suspend business']
      : row.suspendedAt
        ? ['reactivate', 'Reactivate business']
        : null;
  if (directory === 'materials' && row.status !== 'withdrawn')
    return ['withdraw', 'Withdraw listing'];
  if (
    directory === 'requirements' &&
    row.shared &&
    ['open', 'matched', 'expired'].includes(row.status)
  )
    return ['withdraw', 'Withdraw requirement'];
  if (directory === 'reviews')
    return row.isModeratedHidden
      ? ['restore', 'Restore review']
      : ['hide', 'Hide review'];
  return null;
}

function Moderation({ directory, row, onChange }) {
  const dialog = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const action = moderation(directory, row);
  if (!action) return null;
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await httpClient.patch(
        '/admin/' + directory + '/' + row._id + '/moderation',
        {
          action: action[0],
          reason: values.get('reason'),
          updatedAt: row.updatedAt,
        },
      );
      dialog.current.close();
      onChange();
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="wm-admin-secondary"
        type="button"
        onClick={() => {
          setError('');
          dialog.current.showModal();
        }}
      >
        {action[1]}
      </button>
      <dialog
        ref={dialog}
        className="wm-admin-dialog"
        aria-labelledby="admin-moderation-heading"
      >
        <h2 id="admin-moderation-heading">{action[1]}</h2>
        <form onSubmit={submit}>
          <label>
            Reason
            <textarea name="reason" required minLength={10} maxLength={500} />
          </label>
          {directory === 'businesses' && action[0] === 'suspend' && (
            <p>
              Existing deals and stock reservations are preserved. An eligible
              participant can cancel before handover.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="wm-admin-actions">
            <button className="wm-admin-button" disabled={busy}>
              {busy ? 'Saving…' : 'Confirm'}
            </button>
            <button
              className="wm-admin-secondary"
              type="button"
              disabled={busy}
              onClick={() => dialog.current.close()}
            >
              Back
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

const details = {
  materials: [
    ['Condition', 'condition'],
    ['Reserved stock', 'reservedQuantity'],
    ['Transferred stock', 'transferredQuantity'],
    ['Unit', 'unit'],
    ['Minimum order', 'minOrderQuantity'],
    ['City', 'pickupLocation.city'],
    ['State', 'pickupLocation.state'],
    ['Moderation reason', 'moderationNotes'],
    ['Description', 'description'],
  ],
  requirements: [
    ['Material', 'materialName'],
    ['Quantity', 'requiredQuantity'],
    ['Unit', 'unit'],
    ['Needed by', 'neededByDate'],
  ],
  deals: [
    ['Quotation', 'quotationReference'],
    ['Agreed quantity', 'reservedQuantity'],
    ['Unit', 'unit'],
    ['Pickup scheduled', 'pickupSchedule.scheduledDate'],
    ['Pickup confirmed', 'pickupSchedule.confirmedAt'],
    ['Handover confirmed', 'handedOverAt'],
    ['Receipt confirmed', 'receivedAt'],
    ['Completed', 'completedAt'],
  ],
  reviews: [
    ['Feedback', 'comment'],
    ['Deal ID', 'transaction'],
    ['Demonstration record', 'isDemo'],
  ],
  audit: [
    ['Summary', 'summary'],
    ['Actor name', 'actor.fullName'],
  ],
};

function Agreement({ directory, row }) {
  if (!['requests', 'deals'].includes(directory)) return null;
  const terms = row.agreedTerms || row.acceptedTerms || row.currentOffer;
  const payment =
    { cod: 'Cash on Delivery (COD)', online: 'Online Payment' }[
      terms?.paymentPreference
    ] || 'Not specified';
  return (
    <section>
      <h2>Commercial terms</h2>
      {directory === 'requests' && (
        <p>
          {terms?.quantity ?? row.requestedQuantity} {terms?.unit ?? row.unit}
        </p>
      )}
      {row.transactionMode === 'sale' && (
        <>
          <p>Preferred payment method · {payment}</p>
          {Number.isFinite(terms?.pricePaise) && (
            <p>
              {currency.format(terms.pricePaise / 100)} per{' '}
              {terms.unit || row.unit}
            </p>
          )}
          {Number.isFinite(terms?.totalPaise) && (
            <p>
              Agreed or proposed amount ·{' '}
              {currency.format(terms.totalPaise / 100)}
            </p>
          )}
          <p>
            Businesses arrange payment directly. WasteMatch does not verify
            payment.
          </p>
        </>
      )}
      {row.transactionMode === 'donation' && <p>Free</p>}
      {terms?.offeredTitle && (
        <p>
          Offered material · {terms.offeredTitle} · {terms.offeredQuantity}{' '}
          {terms.offeredUnit}
        </p>
      )}
      {terms?.exchangeOfferDetails && <p>{terms.exchangeOfferDetails}</p>}
      {row.commitments?.length > 0 && (
        <ul>
          {row.commitments.map((item, index) => (
            <li key={index}>
              {item.title} · {item.quantity} {item.unit}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminDetail({ directory }) {
  const { id } = useParams();
  const config = directories[directory];
  const result = useMarketData('/admin/' + directory + '/' + id);
  const row = result.payload?.data;
  const [notice, setNotice] = useState('');
  function updated() {
    setNotice('Moderation saved.');
    result.reload();
  }
  return (
    <>
      <Link to={config.to || '/admin/' + directory}>
        Back to {config.label}
      </Link>
      {notice && <p role="status">{notice}</p>}
      <MarketState
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
      >
        {row && (
          <>
            {directory === 'businesses' ? (
              <section className="wm-admin-panel">
                <AdminCustomersPage
                  key={id}
                  onReview={() => {
                    setNotice('Business review saved.');
                    result.reload();
                  }}
                />
                <Moderation
                  directory={directory}
                  row={row}
                  onChange={updated}
                />
              </section>
            ) : (
              <>
                <Heading
                  title={
                    row[config.name]
                      ? String(row[config.name])
                      : directory === 'requirements'
                        ? 'Private requirement'
                        : config.label
                  }
                />
                <section className="wm-admin-panel">
                  {row.images?.[0] && (
                    <div className="wm-admin-image">
                      <MaterialImage image={row.images[0]} alt={row.title} />
                    </div>
                  )}
                  <dl className="wm-admin-facts">
                    {[...config.columns, ...(details[directory] || [])].map(
                      ([label, key]) => (
                        <div key={key}>
                          <dt>{label}</dt>
                          <dd>
                            {key === 'isDemo'
                              ? row.isDemo
                                ? 'Yes'
                                : 'No'
                              : display(row, key)}
                          </dd>
                        </div>
                      ),
                    )}
                  </dl>
                  <Agreement directory={directory} row={row} />
                  <Moderation
                    directory={directory}
                    row={row}
                    onChange={updated}
                  />
                </section>
              </>
            )}
          </>
        )}
      </MarketState>
    </>
  );
}

export function AdminProfile() {
  const { user } = useAuth();
  return (
    <>
      <Heading title="My Profile" />
      <section className="wm-admin-panel">
        <dl className="wm-admin-facts">
          <div>
            <dt>Name</dt>
            <dd>{user.fullName}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>Administrator</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
