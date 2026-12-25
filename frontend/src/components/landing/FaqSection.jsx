import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FAQ_ITEMS } from '../../data/landingContent';
import RevealSection from '../ui/RevealSection';

function FaqSection() {
  const [openId, setOpenId] = useState(FAQ_ITEMS[0].id);

  const toggleItem = (id) => {
    setOpenId((current) => (current === id ? null : id));
  };

  return (
    <section id="faq" className="wm-section wm-section--ivory">
      <div className="wm-container">
        <RevealSection className="wm-faq-grid">
          <div
            className="wm-faq-intro"
            style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
          >
            <span className="wm-eyebrow wm-eyebrow--light">FAQ</span>
            <h2 className="wm-headline-lg">Common questions</h2>
            <p className="wm-muted-light">
              Clear operational details for suppliers, buyers, and recyclers.
            </p>
          </div>

          <div className="wm-faq-list">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id} className="wm-faq-item">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${item.id}`}
                    className="wm-faq-trigger"
                    onClick={() => toggleItem(item.id)}
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      size={20}
                      className={`wm-faq-chevron ${isOpen ? 'is-open' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-panel-${item.id}`}
                        className="wm-faq-panel"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{
                          duration: 0.22,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      >
                        <p className="wm-faq-answer">{item.answer}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

export default FaqSection;
