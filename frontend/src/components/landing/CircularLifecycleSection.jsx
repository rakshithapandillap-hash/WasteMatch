import { LIFECYCLE_STAGES } from '../../data/landingContent';
import RevealSection from '../ui/RevealSection';

function CircularLifecycleSection() {
  return (
    <section
      id="circular-economy"
      className="wm-section wm-section--forest"
      style={{ overflow: 'hidden' }}
    >
      <div className="wm-container">
        <RevealSection className="wm-lifecycle-grid">
          <div className="wm-lifecycle-visual">
            <div className="wm-lifecycle-ring-wrap">
              <img
                src="/images/lifecycle-ring.webp"
                alt="Circular material lifecycle ring blending brushed steel, timber, and moss"
                loading="lazy"
              />
            </div>
          </div>

          <div
            className="wm-lifecycle-copy"
            style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}
          >
            <span className="wm-eyebrow wm-eyebrow--dark">
              Circular Material Lifecycle
            </span>
            <h2 className="wm-display-md">
              Keeping productive resources in circulation.
            </h2>
            <p
              className="wm-muted-dark"
              style={{ fontSize: '18px', lineHeight: '28px' }}
            >
              By connecting industrial generators directly with secondary users,
              WasteMatch extends the useful life of metals, polymers, timber,
              paper, and textiles before they enter disposal streams.
            </p>

            <div className="wm-stages-grid">
              {LIFECYCLE_STAGES.map((item) => (
                <div key={item.stage} className="wm-stage-item">
                  <span className="wm-stage-label tabular-nums">
                    {item.stage}
                  </span>
                  <span className="wm-stage-title">{item.title}</span>
                  <span className="wm-stage-detail">{item.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

export default CircularLifecycleSection;
