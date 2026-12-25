import { Link } from 'react-router-dom';
import WasteMatchLogo from '../brand/WasteMatchLogo';
import './SiteFooter.css';

function SiteFooter() {
  return (
    <footer className="wm-footer">
      <div className="wm-container">
        <div className="wm-footer__grid">
          <div className="wm-footer__brand-col">
            <Link to="/" aria-label="WasteMatch Home">
              <WasteMatchLogo variant="dark" />
            </Link>
            <p className="wm-footer__tagline">Waste less. Build more.</p>
          </div>

          <div>
            <h3 className="wm-footer__col-title">Platform</h3>
            <nav
              aria-label="Footer Platform Links"
              className="wm-footer__links"
            >
              <Link to="/marketplace">Marketplace</Link>
              <a href="/#categories">Material Categories</a>
              <a href="/#how-it-works">How It Works</a>
              <a href="/#suppliers-buyers">For Suppliers &amp; Buyers</a>
            </nav>
          </div>

          <div>
            <h3 className="wm-footer__col-title">Information &amp; Policies</h3>
            <nav aria-label="Footer Policy Links" className="wm-footer__links">
              <a href="/#about">About WasteMatch</a>
              <a href="/#faq">Frequently Asked Questions</a>
              <Link to="/non-hazardous-policy">
                Non-Hazardous Material Policy
              </Link>
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/terms">Terms of Service</Link>
            </nav>
          </div>
        </div>

        <div className="wm-footer__bottom">
          <span>WasteMatch B2B Circular Economy Marketplace</span>
          <span>Non-hazardous industrial surplus exchange</span>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
