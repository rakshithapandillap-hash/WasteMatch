import { MATERIAL_CATEGORIES } from '../../data/landingContent';
import { Link } from 'react-router-dom';
import { marketplaceLink } from '../../pages/marketplace/materials';
import RevealSection from '../ui/RevealSection';

function MaterialCategoriesSection() {
  return (
    <section id="categories" className="wm-section wm-section--white">
      <div className="wm-container">
        <RevealSection>
          <header className="wm-section-header">
            <div className="wm-section-header__lead">
              <span className="wm-eyebrow wm-eyebrow--light">
                Material Categories
              </span>
              <h2 className="wm-headline-lg">
                Safe, reusable industrial surplus across six core streams
              </h2>
            </div>
            <p className="wm-section-header__note">
              Exclusively non-hazardous materials ready for secondary
              manufacturing, remanufacturing, or recovery.
            </p>
          </header>

          <div className="wm-categories-grid">
            {MATERIAL_CATEGORIES.map((category) => (
              <article key={category.id} className="wm-category-card">
                <div className="wm-category-card__media">
                  <img
                    src={category.image}
                    alt={category.imageAlt}
                    loading="lazy"
                  />
                </div>
                <div className="wm-category-card__body">
                  <h3 className="wm-card-title">
                    <Link to={marketplaceLink(category.title)}>
                      {category.title}
                    </Link>
                  </h3>
                  <p className="wm-muted-light">{category.description}</p>
                </div>
              </article>
            ))}
          </div>
        </RevealSection>
      </div>
    </section>
  );
}

export default MaterialCategoriesSection;
