import {
  ArrowLeftRight,
  ArrowUpRight,
  HandHeart,
  PackagePlus,
  ShoppingCart,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import './DashboardActions.css';

const actions = [
  {
    title: 'Buy Materials',
    description: 'Find materials your business needs.',
    label: 'Explore marketplace',
    to: '/marketplace?mode=sale',
    icon: ShoppingCart,
  },
  {
    title: 'Sell Materials',
    description: 'Turn surplus materials into value.',
    label: 'Create listing',
    to: '/list-material?mode=sale',
    icon: PackagePlus,
  },
  {
    title: 'Exchange Materials',
    description: 'Trade surplus for useful resources.',
    label: 'Explore exchanges',
    to: '/marketplace?mode=exchange',
    icon: ArrowLeftRight,
    secondary: {
      label: 'Publish for exchange',
      to: '/list-material?mode=exchange',
    },
  },
  {
    title: 'Donate Materials',
    description: 'Give unused materials a second life.',
    label: 'Donate surplus',
    to: '/list-material?mode=donation',
    icon: HandHeart,
    secondary: { label: 'Explore donations', to: '/marketplace?mode=donation' },
  },
];

export default function DashboardActions() {
  return (
    <section
      className="wm-dashboard-quick-actions"
      aria-labelledby="dashboard-actions-heading"
    >
      <h2 id="dashboard-actions-heading">What would you like to do today?</h2>
      <div className="wm-dashboard-action-grid">
        {actions.map(
          ({ title, description, label, to, icon: Icon, secondary }) => (
            <article className="wm-dashboard-action-card" key={title}>
              <Link
                className="wm-dashboard-action-primary"
                to={to}
                aria-label={title + ': ' + label}
              >
                <span className="wm-dashboard-action-top" aria-hidden="true">
                  <span className="wm-dashboard-action-icon">
                    <Icon size={24} strokeWidth={1.8} />
                  </span>
                  <ArrowUpRight
                    className="wm-dashboard-action-arrow"
                    size={18}
                  />
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
                <span className="wm-dashboard-action-caption">{label}</span>
              </Link>
              {secondary && (
                <Link
                  className="wm-dashboard-action-secondary"
                  to={secondary.to}
                >
                  {secondary.label}
                </Link>
              )}
            </article>
          ),
        )}
      </div>
    </section>
  );
}
