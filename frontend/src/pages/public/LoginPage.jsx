import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../api/useAuth';
import { apiMessage } from '../../api/authSession';
import AccountLayout from './AccountLayout';

export default function LoginPage() {
  const { login, user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const home = (account) =>
    location.state?.from ||
    (account.role === 'admin' ? '/admin' : '/dashboard');

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const account = await login({
        email: fields.get('email'),
        password: fields.get('password'),
      });
      navigate(home(account), { replace: true });
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  if (user) return <Navigate to={home(user)} replace />;

  return (
    <AccountLayout
      title="Welcome back"
      description="Sign in to your WasteMatch Business Portal or Admin Portal."
    >
      {location.state?.registered && (
        <p role="status" className="wm-account-notice">
          Account created. Sign in to see your review status.
        </p>
      )}
      {error && (
        <p role="alert" className="wm-account-error">
          {error}
        </p>
      )}
      <form onSubmit={submit} className="wm-account-fields">
        <label className="wm-account-field">
          Business email
          <input
            name="email"
            type="email"
            maxLength={254}
            required
            autoComplete="username"
          />
        </label>
        <div className="wm-account-field">
          <label htmlFor="login-password">Password</label>
          <div className="wm-account-password">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              className="wm-account-button wm-account-button--secondary"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <button className="wm-account-button" disabled={busy || loading}>
          {busy ? 'Signing in…' : 'Sign In'}
        </button>
        <p>
          New to WasteMatch? <Link to="/register">Create Business Account</Link>
        </p>
      </form>
    </AccountLayout>
  );
}
