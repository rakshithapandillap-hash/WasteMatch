import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../api/useAuth';
import { CATEGORIES, MODES } from '../marketplace/materials';
import { MarketPagination } from '../marketplace/MarketComponents';
import useMarketData from '../marketplace/useMarketData';
import { RequirementCard, RequirementState } from './RequirementUi';

export default function RequirementsPage() {
  const { user } = useAuth();
  const approved = user.reviewStatus === 'approved';
  const [params, setParams] = useSearchParams();
  const feed = params.get('tab') === 'feed';
  const query = new URLSearchParams(
    [...params].filter(
      ([key]) =>
        [
          'q',
          'location',
          'category',
          'mode',
          'sort',
          'status',
          'page',
        ].includes(key) &&
        (!feed || key !== 'status'),
    ),
  );
  const { payload, error, loading, reload } = useMarketData(
    feed ? (approved ? '/requirements' : null) : '/requirements/mine',
    query,
  );

  function filter(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    if (feed) next.set('tab', 'feed');
    for (const [key, value] of data)
      if (value.trim()) next.set(key, value.trim());
    setParams(next);
  }

  return (
    <section className="wm-market-workspace wm-requirements">
      <header className="wm-market-toolbar">
        <div>
          <h1>Buyer requirements</h1>
          <p>
            Publish material demand and compare eligible surplus from other
            businesses.
          </p>
        </div>
        {approved && (
          <Link className="wm-market-button" to="/requirements/new">
            Create requirement
          </Link>
        )}
      </header>
      <nav
        aria-label="Requirements views"
        className="wm-market-actions wm-requirement-tabs"
      >
        <Link aria-current={!feed ? 'page' : undefined} to="/requirements">
          My requirements
        </Link>
        <Link
          aria-current={feed ? 'page' : undefined}
          to="/requirements?tab=feed"
        >
          Browse shared demand
        </Link>
      </nav>
      {!approved && (
        <p className="wm-market-notice">
          Business approval is required to publish requirements and browse
          shared demand. <Link to="/account/review">View review status</Link>
        </p>
      )}
      {(!feed || approved) && (
        <>
          <form
            key={params.toString()}
            className="wm-market-panel wm-requirement-filters"
            onSubmit={filter}
          >
            <label>
              Keyword
              <input
                name="q"
                placeholder="Material or grade"
                maxLength={100}
                defaultValue={params.get('q') || ''}
              />
            </label>
            <label>
              Category
              <select
                name="category"
                defaultValue={params.get('category') || ''}
              >
                <option value="">All categories</option>
                {CATEGORIES.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label>
              Pickup location
              <input
                name="location"
                maxLength={80}
                defaultValue={params.get('location') || ''}
              />
            </label>
            <label>
              Listing type
              <select name="mode" defaultValue={params.get('mode') || ''}>
                <option value="">All listing types</option>
                {Object.entries(MODES).map(([key, name]) => (
                  <option value={key} key={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            {!feed && (
              <label>
                Status
                <select name="status" defaultValue={params.get('status') || ''}>
                  <option value="">All statuses</option>
                  {[
                    'open',
                    'matched',
                    'closed',
                    'fulfilled',
                    'cancelled',
                    'expired',
                  ].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Sort by
              <select name="sort" defaultValue={params.get('sort') || 'newest'}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="updated">Recently updated</option>
              </select>
            </label>
            <div className="wm-market-actions">
              <button className="wm-market-button">Apply filters</button>
              <Link to={feed ? '/requirements?tab=feed' : '/requirements'}>
                Clear
              </Link>
            </div>
          </form>
          <RequirementState loading={loading} error={error} reload={reload} />
          {payload && (
            <>
              <p className="wm-market-muted" aria-live="polite">
                {payload.pagination.total} requirements
              </p>
              {payload.data.length ? (
                <div className="wm-requirement-grid">
                  {payload.data.map((item) => (
                    <RequirementCard key={item._id} item={item} />
                  ))}
                </div>
              ) : (
                <div className="wm-market-state">
                  <h2>
                    {query.size
                      ? 'No matching requirements'
                      : feed
                        ? 'No active shared requirements'
                        : 'No requirements yet'}
                  </h2>
                  <p>
                    {query.size
                      ? 'Clear filters or try a different keyword.'
                      : 'Eligible material demand will appear here.'}
                  </p>
                </div>
              )}
              <MarketPagination
                pagination={payload.pagination}
                onPage={(page) => {
                  const next = new URLSearchParams(params);
                  next.set('page', page);
                  setParams(next);
                }}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}
