import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Check } from 'lucide-react';
import RevealSection from '../ui/RevealSection';

function SuppliersBuyersSection() {
  return (
    <section id="suppliers-buyers" className="wm-section wm-section--white">
      <div className="wm-container">
        <RevealSection>
          <div className="wm-dual-grid">
            <div className="wm-role-card wm-role-card--dark">
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                }}
              >
                <span className="wm-eyebrow wm-eyebrow--dark">
                  For Material Suppliers
                </span>
                <h2 className="wm-headline-lg" style={{ color: '#FFFFFF' }}>
                  Turn idle warehouse inventory into recovered value.
                </h2>
                <ul className="wm-check-list wm-muted-dark">
                  <li>
                    <Check
                      size={18}
                      style={{
                        color: '#C7F58A',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                      aria-hidden="true"
                    />
                    <span>
                      List unused raw materials, offcuts, and packaging in
                      minutes.
                    </span>
                  </li>
                  <li>
                    <Check
                      size={18}
                      style={{
                        color: '#C7F58A',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                      aria-hidden="true"
                    />
                    <span>
                      Receive structured quotations and reserve stock only when
                      confirmed.
                    </span>
                  </li>
                  <li>
                    <Check
                      size={18}
                      style={{
                        color: '#C7F58A',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                      aria-hidden="true"
                    />
                    <span>
                      Sell, exchange, or donate reusable surplus to other
                      businesses.
                    </span>
                  </li>
                </ul>
              </div>
              <div>
                <Link to="/list-material" className="wm-btn wm-btn--accent">
                  <span>List Your Materials</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="wm-role-card wm-role-card--light">
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                }}
              >
                <span className="wm-eyebrow wm-eyebrow--light">
                  For Material Buyers
                </span>
                <h2 className="wm-headline-lg">
                  Source secondary materials with clear specifications.
                </h2>
                <ul className="wm-check-list wm-muted-light">
                  <li>
                    <Check
                      size={18}
                      style={{
                        color: '#247A52',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                      aria-hidden="true"
                    />
                    <span>
                      Search active categories by grade, volume, unit, and
                      industrial region.
                    </span>
                  </li>
                  <li>
                    <Check
                      size={18}
                      style={{
                        color: '#247A52',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                      aria-hidden="true"
                    />
                    <span>
                      Post ongoing buyer requirements for automated rule-based
                      matching.
                    </span>
                  </li>
                  <li>
                    <Check
                      size={18}
                      style={{
                        color: '#247A52',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                      aria-hidden="true"
                    />
                    <span>
                      Negotiate rates and coordinate direct facility pickup
                      schedules.
                    </span>
                  </li>
                </ul>
              </div>
              <div>
                <Link
                  to="/marketplace"
                  className="wm-btn"
                  style={{
                    backgroundColor: 'var(--color-primary)',
                    color: 'var(--color-on-primary)',
                  }}
                >
                  <span>Explore Marketplace</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          <div className="wm-unified-note">
            <Building2
              size={18}
              style={{ color: 'var(--color-secondary)', flexShrink: 0 }}
              aria-hidden="true"
            />
            <span>
              <strong>One business account, dual capability:</strong>{' '}
              Manufacturers, fabricators, SMEs, and recyclers can supply
              surplus, source materials, or manage both from a single account.
            </span>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

export default SuppliersBuyersSection;
