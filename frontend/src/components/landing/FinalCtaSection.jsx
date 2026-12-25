import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import RevealSection from '../ui/RevealSection';

function FinalCtaSection() {
  return (
    <section
      id="get-started"
      className="wm-section wm-section--forest wm-final-cta"
    >
      <div className="wm-container">
        <RevealSection className="wm-final-cta__inner">
          <span className="wm-eyebrow wm-eyebrow--dark">
            Start Circular Trading
          </span>
          <h2 className="wm-display-lg">Give surplus a second life.</h2>
          <p
            className="wm-muted-dark"
            style={{
              fontSize: '18px',
              lineHeight: '28px',
              maxWidth: '560px',
            }}
          >
            Join manufacturers, SMEs, and recyclers building a more
            resource-efficient industrial supply chain.
          </p>
          <div className="wm-final-cta__actions">
            <Link to="/register" className="wm-btn wm-btn--accent">
              <span>Get Started</span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/marketplace" className="wm-btn wm-btn--ghost-dark">
              <span>Explore Marketplace</span>
            </Link>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

export default FinalCtaSection;
