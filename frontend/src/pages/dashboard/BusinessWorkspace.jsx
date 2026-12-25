import { useRef, useState } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  LayoutDashboard,
  Store,
  Package,
  Bookmark,
  ClipboardList,
  MessagesSquare,
  ArrowLeftRight,
  UserRound,
  Settings,
  LogOut,
  PanelLeft,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';
import WasteMatchLogo from '../../components/brand/WasteMatchLogo';
import { useAuth } from '../../api/useAuth';
import { apiMessage } from '../../api/authSession';
import { REVIEW_LABELS } from '../public/profileFields';
import './Workspace.css';
import useMarketData from '../marketplace/useMarketData';

const links = [
  ['/dashboard', 'Home', LayoutDashboard],
  ['/marketplace', 'Marketplace', Store],
  ['/inventory', 'My Listings', Package],
  ['/saved-materials', 'Saved Materials', Bookmark],
  ['/requirements', 'Find Materials', ClipboardList],
  ['/quotations', 'Requests & Offers', MessagesSquare],
  ['/transactions', 'My Deals', ArrowLeftRight],
  ['/account/profile', 'My Profile', UserRound],
  ['/account/settings', 'Settings', Settings],
];

function Navigation({ onNavigate, signOut, busy, pending }) {
  return (
    <nav className="wm-workspace-nav" aria-label="Business workspace">
      {links.map(([to, label, Icon]) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/dashboard'}
          onClick={onNavigate}
          title={label}
        >
          <Icon size={19} aria-hidden="true" />
          <span>
            {label}
            {to === '/quotations' && pending > 0 && (
              <small
                className="wm-workspace-request-count"
                aria-label={pending + ' requests need a response'}
              >
                {pending}
              </small>
            )}
          </span>
        </NavLink>
      ))}
      <button type="button" onClick={signOut} disabled={busy} title="Sign out">
        <LogOut size={19} aria-hidden="true" />
        <span>{busy ? 'Signing out…' : 'Sign out'}</span>
      </button>
    </nav>
  );
}

export default function BusinessWorkspace() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const activity = useMarketData(
    user.reviewStatus === 'approved' ? '/quotations/summary' : null,
    '',
    pathname,
  );
  const pending = activity.payload?.data.pendingResponses || 0;
  const navigate = useNavigate();
  const drawer = useRef(null);
  const [collapsed, setCollapsed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const initials =
    user.businessName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase() || 'WM';
  const title =
    links.find(([to]) => to === pathname)?.[1] ||
    (pathname === '/list-material'
      ? 'New listing'
      : pathname === '/requirements/new'
        ? 'Create requirement'
        : pathname.startsWith('/requirements/') && pathname.endsWith('/edit')
          ? 'Edit requirement'
          : pathname.endsWith('/edit')
            ? 'Edit listing'
            : pathname.startsWith('/requirements/')
              ? 'Requirement details'
              : 'Review status');

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`wm-workspace${collapsed ? ' wm-workspace--collapsed' : ''}`}
    >
      <a href="#workspace-main" className="wm-workspace-skip">
        Skip to content
      </a>
      <aside className="wm-workspace-sidebar">
        <Link
          className="wm-workspace-brand"
          to="/"
          aria-label="WasteMatch home"
        >
          <WasteMatchLogo variant="dark" compact={collapsed} />
        </Link>
        <Navigation pending={pending} busy={busy} signOut={signOut} />
      </aside>
      <dialog
        ref={drawer}
        className="wm-workspace-drawer"
        aria-label="Business navigation"
      >
        <div className="wm-workspace-drawer-heading">
          <Link to="/" aria-label="WasteMatch home">
            <WasteMatchLogo variant="dark" />
          </Link>
          <button
            type="button"
            className="wm-workspace-icon"
            aria-label="Close workspace navigation"
            onClick={() => drawer.current.close()}
          >
            <X size={20} />
          </button>
        </div>
        <Navigation
          pending={pending}
          busy={busy}
          signOut={signOut}
          onNavigate={() => drawer.current.close()}
        />
        {error && <p role="alert">{error}</p>}
      </dialog>
      <div className="wm-workspace-main">
        <header className="wm-workspace-top">
          <button
            className="wm-workspace-icon wm-workspace-collapse"
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeft size={21} />
          </button>
          <button
            className="wm-workspace-icon wm-workspace-mobile"
            type="button"
            aria-label="Open workspace navigation"
            aria-haspopup="dialog"
            onClick={() => drawer.current.showModal()}
          >
            <Menu size={21} />
          </button>
          <nav className="wm-workspace-breadcrumb" aria-label="Breadcrumb">
            {title !== 'Overview' && (
              <>
                <Link to="/dashboard">Overview</Link>
                <span aria-hidden="true">/</span>
              </>
            )}
            <span aria-current="page">{title}</span>
          </nav>
          <details className="wm-workspace-account" key={pathname}>
            <summary aria-label="Business account menu">
              <span className="wm-workspace-avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="wm-workspace-account-name">
                {user.businessName}
                <small>{REVIEW_LABELS[user.reviewStatus]}</small>
              </span>
              <ChevronDown size={15} aria-hidden="true" />
            </summary>
            <div>
              <Link to="/account/profile">Business profile</Link>
              <Link to="/account/review">Review status</Link>
              <button type="button" onClick={signOut} disabled={busy}>
                Sign out
              </button>
            </div>
          </details>
        </header>
        <main
          id="workspace-main"
          tabIndex={-1}
          className="wm-account-panel wm-workspace-body"
        >
          {error && (
            <p role="alert" className="wm-account-error">
              {error}
            </p>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function WorkspaceSettings() {
  return (
    <section>
      <header className="wm-dashboard-settings">
        <h1>Settings</h1>
        <p>Manage your business account and review status.</p>
      </header>
      <div className="wm-dashboard-panel">
        <h2>Business account</h2>
        <p>
          Update business details or deactivate the account with password
          confirmation from your profile.
        </p>
        <div className="wm-dashboard-quick">
          <Link to="/account/profile">Manage profile and account</Link>
          <Link to="/account/review">View approval status</Link>
        </div>
      </div>
    </section>
  );
}
