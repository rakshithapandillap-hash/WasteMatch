import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../api/useAuth';
import './Account.css';

export default function RequireAccount({ role, approved = false }) {
  const { user, loading, sessionError, restore } = useAuth();
  const location = useLocation();
  if (loading)
    return (
      <p role="status" className="wm-account-panel">
        Checking your session…
      </p>
    );
  if (sessionError && !user)
    return (
      <main className="wm-account-workspace wm-session-error">
        <div className="wm-account-panel">
          <p role="alert">Could not check your session. Please try again.</p>
          <button className="wm-account-button" onClick={restore}>
            Retry
          </button>
        </div>
      </main>
    );
  if (!user)
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  if (role && user.role !== role)
    return (
      <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />
    );
  if (approved && user.reviewStatus !== 'approved')
    return <Navigate to="/account/review" replace />;
  return <Outlet />;
}
