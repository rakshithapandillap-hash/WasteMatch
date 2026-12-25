import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardCheck } from 'lucide-react';
import { SAMPLE_FEATURED_LISTINGS } from '../../data/sampleListings';
import useMarketData from '../../pages/marketplace/useMarketData';
import {
  formatNumber,
  materialImage,
  MODES,
  priceLabel,
} from '../../pages/marketplace/materials';
import RevealSection from '../ui/RevealSection';

function FeaturedSurplusSection() {
  const { payload, loading } = useMarketData('/materials', 'limit=3');
  const live = payload?.data || [];
  const samples = !loading && !live.length;
  const listings = samples
    ? SAMPLE_FEATURED_LISTINGS
    : live.map((material) => ({
        id: material._id,
        isDemo: material.isDemo,
        title: material.title,
        image: materialImage(material.images?.[0]),
        imageAlt: material.title,
        modeLabel: MODES[material.transactionMode],
        profileBadge: 'Business profile approved',
        location: [
          material.pickupLocation.city,
          material.pickupLocation.state,
        ].join(', '),
        supplierName: material.supplier.businessName,
        safetyNote: 'Supplier-declared non-hazardous',
        specs: [
          {
            label: 'Quantity',
            value:
              formatNumber(material.availableQuantity) + ' ' + material.unit,
          },
          {
            label: 'Minimum',
            value:
              formatNumber(material.minOrderQuantity) + ' ' + material.unit,
          },
          { label: 'Terms', value: priceLabel(material), highlight: true },
        ],
      }));
  return (
    <section id="featured-listings" className="wm-section wm-section--ivory">
      <div className="wm-container">
        <RevealSection>
          <header className="wm-featured-header">
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <span className="wm-eyebrow wm-eyebrow--light">
                  Featured Surplus
                </span>
                {samples && (
                  <span className="wm-sample-pill">
                    Illustrative Sample Data
                  </span>
                )}
              </div>
              <h2 className="wm-headline-lg">
                {samples
                  ? 'Representative industrial listings'
                  : 'Available industrial listings'}
              </h2>
            </div>
            <Link to="/marketplace" className="wm-text-link">
              <span>Browse all listings</span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </header>

          <div className="wm-listings-grid">
            {loading && <p role="status">Loading featured materials…</p>}
            {listings.map((item) => (
              <article key={item.id} className="wm-listing-card">
                <div>
                  <div className="wm-listing-card__media">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.imageAlt}
                        loading="lazy"
                      />
                    ) : (
                      <span className="wm-listing-card__placeholder">
                        No photo provided
                      </span>
                    )}
                    <span
                      className={`wm-badge-mode ${
                        item.modeVariant === 'secondary'
                          ? 'wm-badge-mode--secondary'
                          : ''
                      }`}
                    >
                      {item.modeLabel}
                    </span>
                    {(samples || item.isDemo) && (
                      <span className="wm-badge-sample">
                        {samples ? 'Sample' : 'Demo'}
                      </span>
                    )}
                  </div>

                  <div className="wm-listing-card__body">
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div className="wm-listing-card__meta">
                        <span className="wm-reviewed-badge">
                          <ClipboardCheck size={14} aria-hidden="true" />
                          <span>{item.profileBadge}</span>
                        </span>
                        <span className="wm-muted-light">{item.location}</span>
                      </div>

                      <h3 className="wm-card-title">{item.title}</h3>
                      <p
                        className="wm-muted-light"
                        style={{ fontSize: '13px', lineHeight: '18px' }}
                      >
                        {item.supplierName}
                      </p>
                      <span className="wm-safety-tag">{item.safetyNote}</span>
                    </div>

                    <dl className="wm-spec-strip">
                      {item.specs.map((spec) => (
                        <div key={spec.label}>
                          <dt>{spec.label}</dt>
                          <dd
                            className={`tabular-nums ${
                              spec.highlight ? 'is-rate' : ''
                            }`}
                          >
                            {spec.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>

                <footer className="wm-listing-card__footer">
                  <Link
                    to={samples ? '/marketplace' : `/materials/${item.id}`}
                    className="wm-btn-card"
                  >
                    {samples
                      ? 'Browse live marketplace'
                      : 'View material details'}
                  </Link>
                </footer>
              </article>
            ))}
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

export default FeaturedSurplusSection;
