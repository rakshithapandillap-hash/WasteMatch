import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import SiteHeader from '../../components/layout/SiteHeader';
import SiteFooter from '../../components/layout/SiteFooter';
import './PlaceholderPage.css';

function InformationPage({ title, phaseLabel, description }) {
  return (
    <div className="wm-placeholder-page">
      <SiteHeader variant="light" />
      <main className="wm-placeholder-main">
        <div className="wm-container">
          <div className="wm-placeholder-card">
            <span className="wm-placeholder-badge">
              <Layers size={14} aria-hidden="true" />
              <span>{phaseLabel}</span>
            </span>
            <h1 className="wm-headline-lg">{title}</h1>
            <p className="wm-muted-light">{description}</p>
            <div className="wm-placeholder-actions">
              <Link to="/" className="wm-placeholder-btn-primary">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Back to Home</span>
              </Link>
              <Link to="/marketplace" className="wm-placeholder-btn-secondary">
                <span>Browse Marketplace</span>
              </Link>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export default InformationPage;
