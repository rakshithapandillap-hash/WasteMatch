import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Image as ImageIcon,
  MapPin,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';
import { useAuth } from '../../api/useAuth';
import SiteHeader from '../../components/layout/SiteHeader';
import SiteFooter from '../../components/layout/SiteFooter';
import {
  CONDITIONS,
  formatNumber,
  materialImage,
  MODES,
  priceLabel,
} from './materials';
import './Marketplace.css';

export function MarketFrame({ children }) {
  return (
    <div className="wm-market">
      <SiteHeader variant="light" />
      <main className="wm-market__main">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function MaterialImage({ image, alt = '', eager = false }) {
  const url = materialImage(image);
  const [failed, setFailed] = useState(null);
  return url && failed !== url ? (
    <img
      src={url}
      alt={image.alt || alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(url)}
    />
  ) : (
    <span className="wm-market__no-image">
      <ImageIcon aria-hidden="true" size={28} />
      {url ? 'Photo unavailable' : 'No photo provided'}
    </span>
  );
}

export function SaveButton({ id, saved = false, ready = true, onChange }) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (user && user.role !== 'business') return null;

  async function toggle() {
    if (!user) {
      navigate('/login', {
        state: { from: location.pathname + location.search },
      });
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (saved) await httpClient.delete(`/saved-materials/${id}`);
      else await httpClient.put(`/saved-materials/${id}`);
      onChange?.(!saved);
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="wm-market__save">
      <button
        type="button"
        className="wm-market-button wm-market-button--quiet"
        disabled={loading || busy || !ready}
        aria-pressed={saved}
        onClick={toggle}
      >
        <Bookmark
          size={17}
          aria-hidden="true"
          fill={saved ? 'currentColor' : 'none'}
        />
        {saved ? 'Saved' : 'Save'}
      </button>
      {error && (
        <span role="alert" className="wm-market__error-text">
          {error}
        </span>
      )}
    </div>
  );
}

export function MaterialAction({ material, requirement }) {
  const { user } = useAuth();
  const owned =
    material.ownerId && material.ownerId === (user?.id || user?._id);
  const path = owned
    ? '/inventory/' + material._id + '/edit'
    : '/materials/' + material._id + '/request-quotation';
  const labels = {
    sale: 'Buy',
    exchange: 'Exchange',
    donation: 'Request Donation',
  };
  return (
    <Link
      className="wm-market-button"
      to={
        path +
        (!owned && requirement
          ? '?requirement=' + encodeURIComponent(requirement)
          : '')
      }
    >
      {owned ? 'Manage Listing' : labels[material.transactionMode]}
    </Link>
  );
}

export function MaterialCard({ material, saved, saveReady, onSave }) {
  const {
    _id,
    images,
    title,
    category,
    availableQuantity,
    unit,
    pickupLocation,
    supplier,
    transactionMode,
  } = material;
  return (
    <article className="wm-material-card">
      <Link
        to={`/materials/${_id}`}
        tabIndex={-1}
        aria-hidden="true"
        className="wm-material-card__image"
      >
        <MaterialImage image={images?.[0]} alt={title} />
        <span className="wm-market-badge">{MODES[transactionMode]}</span>
      </Link>
      <div className="wm-material-card__content">
        <p className="wm-market-eyebrow">{category}</p>
        <h2>
          <Link to={`/materials/${_id}`}>{title}</Link>
        </h2>
        <p>{supplier.businessName}</p>
        {material.isDemo && (
          <span className="wm-market-eyebrow">Demo listing</span>
        )}
        <p className="wm-market__location">
          <MapPin size={15} aria-hidden="true" />
          {pickupLocation.city}, {pickupLocation.state}
        </p>
        <dl className="wm-market-data">
          <div>
            <dt>Available</dt>
            <dd>
              {formatNumber(availableQuantity)} {unit}
            </dd>
          </div>
          <div>
            <dt>{transactionMode === 'sale' ? 'Price' : 'Listing type'}</dt>
            <dd>
              {transactionMode === 'donation' ? 'Free' : priceLabel(material)}
            </dd>
          </div>
        </dl>
        <p>
          Minimum {formatNumber(material.minOrderQuantity)} {unit} ·{' '}
          {CONDITIONS[material.condition]}
        </p>
        {transactionMode === 'exchange' && material.exchangePreferences && (
          <p>{material.exchangePreferences}</p>
        )}
        <div className="wm-market-actions">
          <MaterialAction material={material} />
          <Link
            className="wm-market-button wm-market-button--quiet"
            to={`/materials/${_id}`}
          >
            View details <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <SaveButton
            id={_id}
            saved={saved}
            ready={saveReady}
            onChange={onSave}
          />
        </div>
      </div>
    </article>
  );
}

export function MarketState({ loading, error, empty, onRetry, children }) {
  if (loading)
    return (
      <div className="wm-market-skeletons" aria-busy="true" role="status">
        <span className="wm-market__sr">Loading materials…</span>
        {[1, 2, 3].map((number) => (
          <span className="wm-market-skeleton" key={number} />
        ))}
      </div>
    );
  if (error)
    return (
      <div className="wm-market-state" role="alert">
        <h2>Could not load materials</h2>
        <p>{error}</p>
        {onRetry && (
          <button
            className="wm-market-button wm-market-button--quiet"
            type="button"
            onClick={onRetry}
          >
            Try again
          </button>
        )}
      </div>
    );
  if (empty)
    return (
      <div className="wm-market-state">
        <h2>{empty}</h2>
        {children}
      </div>
    );
  return children;
}

export function MarketPagination({ pagination, onPage }) {
  const { page, limit, total } = pagination || {};
  const pages = Math.min(1000, Math.ceil(total / limit));
  if (!total || (pages < 2 && page === 1)) return null;
  return (
    <nav className="wm-market-pagination" aria-label="Results pages">
      <button
        type="button"
        className="wm-market-button wm-market-button--quiet"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ArrowLeft size={16} aria-hidden="true" /> Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button
        type="button"
        className="wm-market-button wm-market-button--quiet"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        Next <ArrowRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
