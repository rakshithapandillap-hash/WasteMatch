import { Link } from 'react-router-dom';
import { ArrowLeftRight, ArrowRight, BadgeCheck, Factory } from 'lucide-react';
import SiteHeader from '../layout/SiteHeader';
import './HeroSection.css';

function HeroSection() {
  return (
    <section id="top" className="wm-hero">
      <div className="wm-hero__backdrop" aria-hidden="true">
        <img
          src="/images/hero-landscape.webp"
          alt=""
          className="wm-hero__landscape"
        />
        <div className="wm-hero__scrim-lr" />
        <div className="wm-hero__scrim-tb" />
      </div>

      <SiteHeader variant="dark" />

      <div className="wm-container wm-hero__body">
        <div className="wm-hero__copy">
          <div className="wm-hero__badge wm-reveal-1">
            <span className="wm-hero__dot" aria-hidden="true" />
            <span className="wm-eyebrow">B2B Circular Economy Marketplace</span>
          </div>

          <h1 className="wm-display-lg wm-reveal-1">
            Waste less.
            <br />
            Build more.
          </h1>

          <p className="wm-hero__subtitle wm-reveal-2">
            Transform industrial surplus into new business opportunities through
            a smarter circular economy marketplace.
          </p>

          <div className="wm-hero__actions wm-reveal-3">
            <Link to="/marketplace" className="wm-btn wm-btn--accent">
              <span>Browse Materials</span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/list-material" className="wm-btn wm-btn--ghost-dark">
              <span>List Surplus</span>
            </Link>
          </div>
        </div>

        <div className="wm-hero__visual">
          <div className="wm-hero__glow" aria-hidden="true" />
          <div className="wm-hero__orbit-halo" aria-hidden="true" />
          <div className="wm-hero__shadow" aria-hidden="true" />
          <div className="wm-hero__globe-wrap">
            <img
              src="/images/hero-circular-globe.webp"
              alt="Sculptural moss-covered Earth encircled by a clear orbital ring representing industrial circularity"
              className="wm-hero__globe"
            />
          </div>
        </div>
      </div>

      <div className="wm-container wm-hero__trust-bar">
        <div className="wm-hero__trust-items">
          <div className="wm-hero__trust-item">
            <BadgeCheck
              size={18}
              className="wm-hero__trust-icon"
              aria-hidden="true"
            />
            <span>Non-hazardous industrial surplus</span>
          </div>
          <div className="wm-hero__trust-item">
            <ArrowLeftRight
              size={18}
              className="wm-hero__trust-icon"
              aria-hidden="true"
            />
            <span>Buy, sell, exchange &amp; donate</span>
          </div>
          <div className="wm-hero__trust-item">
            <Factory
              size={18}
              className="wm-hero__trust-icon"
              aria-hidden="true"
            />
            <span>Manufacturers, SMEs &amp; recyclers</span>
          </div>
        </div>
        <span className="wm-hero__platform-tag">
          WasteMatch Circular Platform
        </span>
      </div>
    </section>
  );
}

export default HeroSection;
