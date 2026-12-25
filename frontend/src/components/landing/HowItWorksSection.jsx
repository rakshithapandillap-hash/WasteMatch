import { FilePlus2, FileSpreadsheet, SearchCheck, Truck } from 'lucide-react';
import { WORKFLOW_STEPS } from '../../data/landingContent';
import RevealSection from '../ui/RevealSection';

const STEP_ICONS = {
  postAdd: FilePlus2,
  search: SearchCheck,
  quote: FileSpreadsheet,
  shipping: Truck,
};

function HowItWorksSection() {
  return (
    <section id="how-it-works" className="wm-section wm-section--forest">
      <div className="wm-container">
        <RevealSection className="wm-workflow-grid">
          <div className="wm-workflow-intro">
            <span className="wm-eyebrow wm-eyebrow--dark">How It Works</span>
            <h2 className="wm-display-md">
              Structured B2B exchange from listing to pickup.
            </h2>
            <p
              className="wm-muted-dark"
              style={{ fontSize: '18px', lineHeight: '28px' }}
            >
              Every transaction follows a clear, auditable workflow built for
              procurement and plant operations teams.
            </p>
          </div>

          <ol className="wm-workflow-list">
            {WORKFLOW_STEPS.map((step) => {
              const Icon = STEP_ICONS[step.icon];
              return (
                <li key={step.number} className="wm-workflow-step">
                  <span className="wm-workflow-step__num tabular-nums">
                    {step.number}
                  </span>
                  <div className="wm-workflow-step__copy">
                    <h3 className="wm-workflow-step__title">{step.title}</h3>
                    <p className="wm-muted-dark">{step.description}</p>
                  </div>
                  {Icon && (
                    <Icon
                      size={22}
                      className="wm-workflow-step__icon"
                      aria-hidden="true"
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </RevealSection>
      </div>
    </section>
  );
}

export default HowItWorksSection;
