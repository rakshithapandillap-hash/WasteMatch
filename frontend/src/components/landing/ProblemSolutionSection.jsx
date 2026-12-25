import RevealSection from '../ui/RevealSection';

function ProblemSolutionSection() {
  return (
    <section id="about" className="wm-section wm-section--ivory">
      <div className="wm-container">
        <RevealSection className="wm-split-grid">
          <div className="wm-problem-copy">
            <span className="wm-eyebrow wm-eyebrow--light">
              The Challenge &amp; Opportunity
            </span>
            <h2 className="wm-display-md">
              Industrial surplus is an asset waiting for its next production
              line.
            </h2>
            <div className="wm-two-col-notes">
              <div>
                <h3 className="wm-note-title">The Problem</h3>
                <p className="wm-muted-light">
                  Factories and workshops routinely store or scrap clean
                  offcuts, excess polymers, and unused packaging because finding
                  qualified B2B buyers takes too long.
                </p>
              </div>
              <div>
                <h3 className="wm-note-title wm-note-title--accent">
                  Our Solution
                </h3>
                <p className="wm-muted-light">
                  WasteMatch connects suppliers directly with manufacturers,
                  SMEs, and recyclers through structured specifications,
                  transparent quotations, and scheduled pickups.
                </p>
              </div>
            </div>
          </div>

          <div className="wm-problem-media">
            <div className="wm-media-frame">
              <img
                src="/images/warehouse-surplus.webp"
                alt="Clean modern manufacturing warehouse with organized pallets of reusable industrial materials"
                loading="lazy"
              />
            </div>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

export default ProblemSolutionSection;
