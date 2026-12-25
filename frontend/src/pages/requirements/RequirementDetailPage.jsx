import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';
import { useAuth } from '../../api/useAuth';
import {
  MarketPagination,
  MaterialCard,
} from '../marketplace/MarketComponents';
import { CONDITIONS } from '../marketplace/materials';
import useMarketData from '../marketplace/useMarketData';
import useSavedFlags from '../marketplace/useSavedFlags';
import { RequirementFacts, RequirementState } from './RequirementUi';

const factorLabels = {
  material: 'Material',
  quantity: 'Quantity',
  budget: 'Budget',
  location: 'Location',
  condition: 'Condition',
};

function Matches({ item }) {
  const [page, setPage] = useState(1);
  const { payload, loading, error, reload } = useMarketData(
    `/requirements/${item._id}/${item.owned ? 'matches' : 'supplier-matches'}`,
    new URLSearchParams({ page, limit: 12 }),
  );
  const records = payload?.data || [];
  const saved = useSavedFlags(records.map((row) => row.listing));
  return (
    <section className="wm-requirement-matches">
      <h2>{item.owned ? 'Matching materials' : 'Your eligible materials'}</h2>
      <p>
        Compatibility describes these rules and preferences. Review supplier
        specifications before making a decision.
      </p>
      <RequirementState loading={loading} error={error} reload={reload} />
      {saved.error && (
        <p role="alert" className="wm-market__error-text">
          {saved.error}
        </p>
      )}
      {payload && (
        <>
          <p aria-live="polite">
            {payload.pagination.total} eligible{' '}
            {payload.pagination.total === 1 ? 'material' : 'materials'}
          </p>
          {!records.length ? (
            <div className="wm-market-state">
              <h3>No eligible materials yet</h3>
              <p>
                {item.owned
                  ? 'Check the required grade, location, quantity or budget.'
                  : 'None of your published listings meet the buyer’s requirements.'}
              </p>
              {item.owned && (
                <Link to={`/requirements/${item._id}/edit`}>
                  Edit requirement
                </Link>
              )}
            </div>
          ) : (
            <div className="wm-requirement-grid">
              {records.map(({ listing, score, factors, limitations }) => (
                <article className="wm-requirement-match" key={listing._id}>
                  <MaterialCard
                    material={listing}
                    saved={saved.isSaved(listing._id)}
                    saveReady={saved.ready}
                    onSave={(value) => saved.toggle(listing._id, value)}
                  />
                  <div className="wm-market-panel wm-requirement-score">
                    <strong>{score}% compatibility</strong>
                    <meter
                      value={score}
                      min={0}
                      max={100}
                      aria-label="Compatibility score"
                    >
                      {score}%
                    </meter>
                    <ul>
                      {factors.map(({ key, reason }) => (
                        <li key={key}>{reason}</li>
                      ))}
                    </ul>
                    {limitations.map((note) => (
                      <p className="wm-market-muted" key={note}>
                        {note}
                      </p>
                    ))}
                    {item.owned && item.status === 'open' && (
                      <Link
                        to={
                          '/materials/' +
                          listing._id +
                          '/request-quotation?requirement=' +
                          item._id
                        }
                      >
                        Request from this match
                      </Link>
                    )}
                    <details>
                      <summary>Score breakdown</summary>
                      <dl className="wm-market-data">
                        {factors.map(({ key, points, max }) => (
                          <div key={key}>
                            <dt>{factorLabels[key]}</dt>
                            <dd>
                              {points} / {max}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </div>
                </article>
              ))}
            </div>
          )}
          <MarketPagination pagination={payload.pagination} onPage={setPage} />
        </>
      )}
    </section>
  );
}

export default function RequirementDetailPage({ showMatches = false }) {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { payload, error, loading, reload } = useMarketData(
    `/requirements/${id}`,
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const item = payload?.data;
  const open = item && ['open', 'matched'].includes(item.status);
  const manage = item?.owned && user.reviewStatus === 'approved';

  async function change(status) {
    if (busy) return;
    if (
      status === 'cancelled' &&
      !window.confirm(
        'Cancel this requirement? Its record will remain in your workspace.',
      )
    )
      return;
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      if (status === 'cancelled')
        await httpClient.delete(`/requirements/${id}`);
      else
        await httpClient.patch(`/requirements/${id}`, {
          status,
          ...(status === 'open' &&
            item.status === 'expired' && { neededByDate: null }),
        });
      setNotice('Requirement status updated.');
      reload();
    } catch (error) {
      setFailure(apiMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="wm-market-workspace wm-requirements">
      <Link
        to={item && !item.owned ? '/requirements?tab=feed' : '/requirements'}
      >
        Back to requirements
      </Link>
      {notice || location.state?.message ? (
        <p className="wm-market-notice" role="status">
          {notice || location.state.message}
        </p>
      ) : null}
      {failure && (
        <p role="alert" className="wm-market__error-text">
          {failure}
        </p>
      )}
      <RequirementState loading={loading} error={error} reload={reload} />
      {item && (
        <>
          <header>
            <p className="wm-market-eyebrow">{item.category}</p>
            <h1>{item.title}</h1>
            <span className="wm-dashboard-tag">{item.status}</span>
          </header>
          <article className="wm-market-panel">
            <h2>Requirement details</h2>
            <p>{item.materialName || item.title}</p>
            <RequirementFacts item={item} />
            <p>{item.description}</p>
            <dl className="wm-market-data">
              <div>
                <dt>Grade or specification</dt>
                <dd>{item.preferredGrade || 'Any grade'}</dd>
              </div>
              <div>
                <dt>Condition</dt>
                <dd>
                  {CONDITIONS[item.preferredCondition] || 'Any condition'}
                </dd>
              </div>
              <div>
                <dt>Alternative locations</dt>
                <dd>
                  {item.allowAlternativeLocations
                    ? 'Accepted'
                    : 'Preferred location required'}
                </dd>
              </div>
              {item.owned && (
                <div>
                  <dt>Visibility</dt>
                  <dd>{item.shared ? 'Shared when open' : 'Private'}</dd>
                </div>
              )}
            </dl>
            <div className="wm-market-actions">
              {open && !showMatches && (
                <Link
                  className="wm-market-button"
                  to={`/requirements/${id}/matches`}
                >
                  {item.owned
                    ? 'View matching materials'
                    : 'Find matches in my inventory'}
                </Link>
              )}
              {showMatches && (
                <Link to={`/requirements/${id}`}>Requirement overview</Link>
              )}
              {manage && open && (
                <>
                  <Link
                    className="wm-market-button wm-market-button--quiet"
                    to={`/requirements/${id}/edit`}
                  >
                    Edit requirement
                  </Link>
                  <button
                    type="button"
                    className="wm-market-button wm-market-button--quiet"
                    disabled={busy}
                    onClick={() => change('closed')}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    className="wm-market-button wm-market-button--quiet"
                    disabled={busy}
                    onClick={() => change('fulfilled')}
                  >
                    Mark fulfilled
                  </button>
                </>
              )}
              {manage && ['closed', 'expired'].includes(item.status) && (
                <button
                  type="button"
                  className="wm-market-button wm-market-button--quiet"
                  disabled={busy}
                  onClick={() => change('open')}
                >
                  {item.status === 'expired'
                    ? 'Reopen without a deadline'
                    : 'Reopen'}
                </button>
              )}
              {manage && !['fulfilled', 'cancelled'].includes(item.status) && (
                <button
                  type="button"
                  className="wm-market-button wm-market-button--quiet"
                  disabled={busy}
                  onClick={() => change('cancelled')}
                >
                  Cancel requirement
                </button>
              )}
            </div>
          </article>
          {showMatches &&
            (open ? (
              <Matches key={id} item={item} />
            ) : (
              <p className="wm-market-notice">
                Matching is available for open requirements.
              </p>
            ))}
        </>
      )}
    </section>
  );
}
