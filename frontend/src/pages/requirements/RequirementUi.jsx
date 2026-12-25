import { Link } from 'react-router-dom';
import { formatNumber, MODES } from '../marketplace/materials';
import '../marketplace/Marketplace.css';
import './Requirements.css';

export function RequirementState({ loading, error, reload }) {
  if (loading)
    return (
      <div role="status" aria-busy="true" className="wm-market-skeletons">
        <span className="wm-market-skeleton" />
        <span className="wm-market-skeleton" />
        <span className="wm-market__sr">Loading requirements…</span>
      </div>
    );
  if (error)
    return (
      <div className="wm-market-state" role="alert">
        <h2>Could not load requirements</h2>
        <p>{error}</p>
        <button type="button" className="wm-market-button" onClick={reload}>
          Try again
        </button>
      </div>
    );
  return null;
}

export function RequirementFacts({ item }) {
  return (
    <dl className="wm-market-data">
      <div>
        <dt>Quantity</dt>
        <dd>
          {formatNumber(item.requiredQuantity)} {item.unit}
        </dd>
      </div>
      <div>
        <dt>Listing types</dt>
        <dd>{item.acceptedModes.map((mode) => MODES[mode]).join(', ')}</dd>
      </div>
      <div>
        <dt>Pickup</dt>
        <dd>
          {[item.preferredLocation.city, item.preferredLocation.state]
            .filter(Boolean)
            .join(', ')}
        </dd>
      </div>
      {item.maxBudgetPerUnit != null && (
        <div>
          <dt>Sale budget</dt>
          <dd>
            ₹{formatNumber(item.maxBudgetPerUnit)} / {item.unit}
          </dd>
        </div>
      )}
      {item.neededByDate && (
        <div>
          <dt>Needed by (UTC)</dt>
          <dd>{item.neededByDate.slice(0, 10)}</dd>
        </div>
      )}
    </dl>
  );
}

export function RequirementCard({ item }) {
  return (
    <article className="wm-market-panel wm-requirement-card">
      <div className="wm-market-toolbar">
        <p className="wm-market-eyebrow">{item.category}</p>
        <span className="wm-dashboard-tag">{item.status}</span>
      </div>
      <h2>
        <Link to={`/requirements/${item._id}`}>{item.title}</Link>
      </h2>
      <p>{item.materialName || item.title}</p>
      <RequirementFacts item={item} />
    </article>
  );
}
