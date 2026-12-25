import {
  ArrowRight,
  Archive,
  Bookmark,
  CircleCheck,
  Package,
  Pencil,
  Plus,
  Store,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../api/useAuth';
import { REVIEW_LABELS } from '../public/profileFields';
import { MaterialImage } from '../marketplace/MarketComponents';
import {
  formatNumber,
  MODES,
  priceLabel,
  STATUS,
} from '../marketplace/materials';
import useMarketData from '../marketplace/useMarketData';
import DashboardCharts from './DashboardCharts';
import DashboardActions from './DashboardActions';

const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' });
const metrics = [
  ['total', 'Total listings', Package, '/inventory'],
  ['active', 'Active listings', CircleCheck, '/inventory'],
  ['saved', 'Saved materials', Bookmark, '/saved-materials'],
  ['withdrawn', 'Withdrawn', Archive, '/inventory'],
];
const activityLabel = {
  listing_created: 'Listing record created',
  listing_updated: 'Listing record updated',
  profile_reviewed: 'Business profile reviewed',
};
const reviewGuidance = {
  pending:
    'Your profile is awaiting review. You can browse the marketplace, save materials and update your business information while it is reviewed.',
  rejected:
    'Open your review status for feedback and update permitted business details before publishing.',
  changes_requested:
    'Review the feedback and update the requested business details before publishing.',
};

function RecentInventory({ listings, approved }) {
  return (
    <section className="wm-dashboard-panel">
      <div className="wm-dashboard-heading">
        <h2>Recent listings</h2>
        <Link to="/inventory">
          View My Listings <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      {listings.length ? (
        <ul className="wm-dashboard-inventory">
          {listings.map((item) => (
            <li key={item._id}>
              <div className="wm-dashboard-thumbnail">
                <MaterialImage image={item.images?.[0]} />
              </div>
              <div>
                <strong>{item.title}</strong>
                <small>
                  {item.category} · {MODES[item.transactionMode]}
                </small>
                <small>
                  {formatNumber(item.availableQuantity)} {item.unit} available ·{' '}
                  {priceLabel(item)}
                </small>
              </div>
              <div>
                <span className="wm-dashboard-tag">{STATUS[item.status]}</span>
                <small>{dateFormat.format(new Date(item.updatedAt))}</small>
              </div>
              {approved && ['active', 'paused'].includes(item.status) ? (
                <Link
                  aria-label={'Edit ' + item.title}
                  to={`/inventory/${item._id}/edit`}
                >
                  Edit
                </Link>
              ) : (
                <Link to="/inventory">My Listings</Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="wm-dashboard-muted">
          Your recent listings will appear here.
        </p>
      )}
    </section>
  );
}

import { TransactionStats } from '../marketplace/TransactionPages';
import { QuotationSummary } from '../marketplace/QuotationPages';

export default function BusinessDashboard() {
  const { user } = useAuth();
  const { payload, loading, error, reload } =
    useMarketData('/dashboard/summary');
  const data = payload?.data;
  const status = data?.reviewStatus || user.reviewStatus;
  const approved = status === 'approved';
  return (
    <div className="wm-dashboard">
      <header className="wm-dashboard-hero">
        <div>
          <p className="wm-dashboard-eyebrow">Business workspace</p>
          <h1>{user.businessName}</h1>
          <p>
            Welcome, {user.fullName.split(/\s+/)[0]}. Manage surplus materials,
            inventory and your private shortlist.
          </p>
          <span className="wm-dashboard-tag">{REVIEW_LABELS[status]}</span>
        </div>
        <div className="wm-dashboard-actions">
          {approved && (
            <Link
              className="wm-dashboard-button wm-dashboard-button--lime"
              to="/list-material"
            >
              <Plus size={18} aria-hidden="true" /> Add material
            </Link>
          )}
          <Link className="wm-dashboard-button" to="/marketplace">
            <Store size={18} aria-hidden="true" /> Browse marketplace
          </Link>
        </div>
      </header>
      <DashboardActions />
      {!approved && (
        <section className="wm-dashboard-panel wm-dashboard-guidance">
          <h2>{REVIEW_LABELS[status]}</h2>
          <p>{reviewGuidance[status]}</p>
          <Link to="/account/review">View review status</Link>
        </section>
      )}
      {loading && (
        <div className="wm-dashboard-loading" role="status" aria-busy="true">
          <span>Loading dashboard…</span>
          <div>
            {metrics.map(([key]) => (
              <i key={key} aria-hidden="true" />
            ))}
          </div>
        </div>
      )}
      {error && (
        <div className="wm-dashboard-panel" role="alert">
          <h2>Dashboard unavailable</h2>
          <p>{error}</p>
          <button className="wm-account-button" type="button" onClick={reload}>
            Try again
          </button>
        </div>
      )}
      {approved && <QuotationSummary recent />}
      {approved && <TransactionStats dashboard />}
      {data && (
        <>
          <div className="wm-dashboard-metrics">
            {metrics.map(([key, label, Icon, url]) => (
              <Link className="wm-dashboard-stat" key={key} to={url}>
                <span>
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </span>
                <strong>{formatNumber(data.counts[key])}</strong>
                {key === 'active' && (
                  <small>
                    {formatNumber(data.counts.available)} available to browse
                  </small>
                )}
              </Link>
            ))}
          </div>
          {approved && !data.counts.total && (
            <section className="wm-dashboard-panel wm-dashboard-guidance">
              <h2>Start with your first listing</h2>
              <p>
                Add a non-hazardous surplus lot with quantity, pickup location
                and material photos.
              </p>
              <Link to="/list-material">List surplus material</Link>
            </section>
          )}
          {data.requirements && (
            <section className="wm-dashboard-panel">
              <div className="wm-dashboard-heading">
                <h2>Find Materials</h2>
                <Link to="/requirements">View requirements</Link>
              </div>
              <p>
                {data.requirements.open} open · {data.requirements.closed}{' '}
                closed
              </p>
              <p>
                {data.requirements.opportunities} of the latest{' '}
                {data.requirements.requirementsChecked} open requirements have
                eligible matches.
              </p>
              {data.requirements.recent.length > 0 && (
                <ul className="wm-dashboard-activity">
                  {data.requirements.recent.map((row) => (
                    <li key={row._id}>
                      <Link to={`/requirements/${row._id}`}>{row.title}</Link>
                      <span>{row.status}</span>
                    </li>
                  ))}
                </ul>
              )}
              {approved && (
                <Link to="/requirements/new">Create requirement</Link>
              )}
            </section>
          )}
          <DashboardCharts data={data} />
          <RecentInventory listings={data.recent} approved={approved} />
          <section className="wm-dashboard-panel">
            <h2>Recent activity</h2>
            {data.activity.length ? (
              <ul className="wm-dashboard-activity">
                {data.activity.map(({ type, title, at }, index) => (
                  <li key={`${at}-${index}`}>
                    <div>
                      <strong>{activityLabel[type]}</strong>
                      {title && <small>{title}</small>}
                    </div>
                    <time dateTime={at}>{dateFormat.format(new Date(at))}</time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="wm-dashboard-muted">
                No recent activity has been recorded.
              </p>
            )}
          </section>
        </>
      )}
      <section className="wm-dashboard-panel">
        <h2>Workspace shortcuts</h2>
        <div className="wm-dashboard-quick">
          {approved && (
            <Link to="/list-material">
              <Plus size={17} aria-hidden="true" /> Add material
            </Link>
          )}
          <Link to="/marketplace">
            <Store size={17} aria-hidden="true" /> Browse marketplace
          </Link>
          <Link to="/inventory">
            <Package size={17} aria-hidden="true" /> Manage listings
          </Link>
          <Link to="/saved-materials">
            <Bookmark size={17} aria-hidden="true" /> View saved materials
          </Link>
          <Link to="/account/profile">
            <Pencil size={17} aria-hidden="true" /> Edit business profile
          </Link>
        </div>
      </section>
    </div>
  );
}
