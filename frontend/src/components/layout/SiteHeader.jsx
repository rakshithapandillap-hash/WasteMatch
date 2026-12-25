import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../api/useAuth';
import WasteMatchLogo from '../brand/WasteMatchLogo';
import './SiteHeader.css';

function SiteHeader({ variant = 'dark' }) {
  const { user, loading } = useAuth();
  const accountPath = user?.role === 'admin' ? '/admin' : '/dashboard';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className={`wm-header wm-header--${variant}`}>
      <div className="wm-container wm-header__inner">
        <Link
          to="/"
          className="wm-header__brand"
          aria-label="WasteMatch Home"
          onClick={closeMenu}
        >
          <WasteMatchLogo variant={variant} />
        </Link>

        <nav className="wm-header__nav" aria-label="Primary Navigation">
          <Link to="/marketplace" className="wm-header__nav-link">
            Marketplace
          </Link>
          <a href="/#how-it-works" className="wm-header__nav-link">
            How It Works
          </a>
          <a href="/#about" className="wm-header__nav-link">
            About
          </a>
        </nav>

        <div className="wm-header__actions">
          {!loading && (
            <Link
              to={user ? accountPath : '/login'}
              className="wm-header__login"
            >
              {user ? 'My account' : 'Login'}
            </Link>
          )}
          <Link to="/list-material" className="wm-header__cta">
            List Material
          </Link>
          <button
            type="button"
            className="wm-header__menu-btn"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={
              mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            className="wm-mobile-drawer"
            aria-label="Mobile Navigation"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <Link
              to="/marketplace"
              className="wm-mobile-drawer__link"
              onClick={closeMenu}
            >
              Marketplace
            </Link>
            <a
              href="/#how-it-works"
              className="wm-mobile-drawer__link"
              onClick={closeMenu}
            >
              How It Works
            </a>
            <a
              href="/#about"
              className="wm-mobile-drawer__link"
              onClick={closeMenu}
            >
              About
            </a>
            <Link
              to={user ? accountPath : '/register'}
              className="wm-mobile-drawer__link"
              onClick={closeMenu}
            >
              {user ? 'My account' : 'Register Business'}
            </Link>
            <div className="wm-mobile-drawer__footer">
              <Link
                to="/list-material"
                className="wm-mobile-drawer__cta"
                onClick={closeMenu}
              >
                List Material
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

export default SiteHeader;
