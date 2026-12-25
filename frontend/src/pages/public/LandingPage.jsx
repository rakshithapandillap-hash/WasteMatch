import HeroSection from '../../components/landing/HeroSection';
import ProblemSolutionSection from '../../components/landing/ProblemSolutionSection';
import MaterialCategoriesSection from '../../components/landing/MaterialCategoriesSection';
import HowItWorksSection from '../../components/landing/HowItWorksSection';
import FeaturedSurplusSection from '../../components/landing/FeaturedSurplusSection';
import SuppliersBuyersSection from '../../components/landing/SuppliersBuyersSection';
import CircularLifecycleSection from '../../components/landing/CircularLifecycleSection';
import FaqSection from '../../components/landing/FaqSection';
import FinalCtaSection from '../../components/landing/FinalCtaSection';
import SiteFooter from '../../components/layout/SiteFooter';
import '../../components/landing/LandingSections.css';

function LandingPage() {
  return (
    <div className="wm-landing">
      <HeroSection />
      <main>
        <ProblemSolutionSection />
        <MaterialCategoriesSection />
        <HowItWorksSection />
        <FeaturedSurplusSection />
        <SuppliersBuyersSection />
        <CircularLifecycleSection />
        <FaqSection />
        <FinalCtaSection />
      </main>
      <SiteFooter />
    </div>
  );
}

export default LandingPage;
