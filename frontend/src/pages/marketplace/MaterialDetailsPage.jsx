import { useState } from 'react';
import { ArrowLeft, BadgeCheck, MapPin, ShieldCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  MarketFrame,
  MarketState,
  MaterialCard,
  MaterialImage,
  SaveButton,
  MaterialAction,
} from './MarketComponents';
import useSavedFlags from './useSavedFlags';
import useMarketData from './useMarketData';
import { CONDITIONS, MODES, formatNumber, priceLabel } from './materials';

function MaterialGallery({ images, title }) {
  const [index, setIndex] = useState(0);
  return (
    <div className="wm-material-gallery">
      <div className="wm-material-gallery__main">
        <MaterialImage image={images[index]} alt={title} eager />
      </div>
      {images.length > 1 && (
        <div
          className="wm-material-gallery__thumbs"
          aria-label="Material images"
        >
          {images.map((image, number) => (
            <button
              key={image.url}
              type="button"
              aria-label={`Show image ${number + 1}`}
              aria-pressed={index === number}
              onClick={() => setIndex(number)}
            >
              <MaterialImage image={image} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

import { SupplierReviews } from './TransactionPages';

import { useAuth } from '../../api/useAuth';
import { BusinessContact } from './BusinessContact';

function MaterialDetail({ material }) {
  const { user } = useAuth();
  const allowed = user?.role === 'business' && user.reviewStatus === 'approved';
  const contact = useMarketData(
    allowed ? '/materials/' + material._id + '/contact' : null,
  );
  const {
    _id,
    category,
    images,
    title,
    description,
    specifications,
    pickupLocation,
    supplier,
    condition,
    exchangePreferences,
    materialGrade,
    transactionMode,
    unit,
    availableQuantity,
    minOrderQuantity,
  } = material;
  const related = useMarketData(
    '/materials',
    new URLSearchParams({ category, limit: '4' }),
  );
  const materials = (related.payload?.data || [])
    .filter((item) => item._id !== _id)
    .slice(0, 3);
  const saved = useSavedFlags([material, ...materials]);
  return (
    <>
      <div className="wm-material-detail">
        <div className="wm-material-detail__content">
          <MaterialGallery images={images || []} title={title} />
          <section className="wm-market-panel">
            <h2>Material description</h2>
            <p className="wm-market-preserve">{description}</p>
            {exchangePreferences && (
              <p>
                <strong>Exchange preferences:</strong> {exchangePreferences}
              </p>
            )}
          </section>
          <section className="wm-market-panel">
            <h2>Technical specifications</h2>
            <dl className="wm-market-data">
              <div>
                <dt>Condition</dt>
                <dd>{CONDITIONS[condition]}</dd>
              </div>
              {materialGrade && (
                <div>
                  <dt>Grade</dt>
                  <dd>{materialGrade}</dd>
                </div>
              )}
              {(specifications || []).map(({ label, value }, index) => (
                <div key={`${label}-${index}`}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="wm-market-panel wm-market-safety">
            <ShieldCheck aria-hidden="true" size={23} />
            <div>
              <h2>Supplier-declared safety information</h2>
              <p>
                The supplier declares this material non-hazardous. Confirm
                suitability and handling requirements directly with the
                supplier.
              </p>
            </div>
          </section>
        </div>
        <aside className="wm-material-detail__summary">
          <div className="wm-market-panel">
            <p className="wm-market-eyebrow">{category}</p>
            <h1>{title}</h1>
            {material.isDemo && (
              <p className="wm-market-eyebrow">
                Demo listing · Illustrative offer
              </p>
            )}
            <span className="wm-market-badge">{MODES[transactionMode]}</span>
            <p className="wm-market-price">
              {material.transactionMode === 'donation'
                ? 'Free'
                : priceLabel(material)}
            </p>
            <dl className="wm-market-data">
              <div>
                <dt>Available</dt>
                <dd>
                  {formatNumber(availableQuantity)} {unit}
                </dd>
              </div>
              <div>
                <dt>Minimum order</dt>
                <dd>
                  {formatNumber(minOrderQuantity)} {unit}
                </dd>
              </div>
            </dl>
            <p className="wm-market__location">
              <MapPin size={18} aria-hidden="true" /> {pickupLocation.city},{' '}
              {pickupLocation.state}
              {pickupLocation.pinCode ? ` · ${pickupLocation.pinCode}` : ''}
            </p>
            <div className="wm-market-actions">
              <SaveButton
                id={_id}
                saved={saved.isSaved(_id)}
                ready={saved.ready}
                onChange={(value) => saved.toggle(_id, value)}
              />
            </div>
            {saved.error && (
              <p role="alert" className="wm-market__error-text">
                {saved.error}
              </p>
            )}
            <MaterialAction material={material} />
          </div>
          <div className="wm-market-panel">
            <p className="wm-market-eyebrow">Supplier</p>
            <h2>{supplier.businessName}</h2>
            {allowed ? (
              <MarketState
                loading={contact.loading}
                error={contact.error}
                onRetry={contact.reload}
              >
                <BusinessContact
                  contact={contact.payload?.data}
                  unavailable="This business has not shared its contact number for browsing. Contact becomes available after request acceptance."
                />
              </MarketState>
            ) : (
              <p>
                Business contact is available to approved business accounts when
                shared by the owner.
              </p>
            )}
            <p className="wm-market__location">
              <BadgeCheck size={18} aria-hidden="true" /> Business profile
              approved
            </p>
            <p className="wm-market-footnote">
              This approval covers the profile. It does not certify material
              safety.
            </p>
          </div>
        </aside>
      </div>
      <SupplierReviews id={_id} />
      <section
        className="wm-market-related"
        aria-labelledby="related-materials"
      >
        <h2 id="related-materials">Related industrial materials</h2>
        <MarketState
          loading={related.loading}
          error={related.error}
          onRetry={related.reload}
          empty={!materials.length && 'No related materials available'}
        >
          <div className="wm-market-card-grid">
            {materials.map((item) => (
              <MaterialCard
                key={item._id}
                material={item}
                saved={saved.isSaved(item._id)}
                saveReady={saved.ready}
                onSave={(value) => saved.toggle(item._id, value)}
              />
            ))}
          </div>
        </MarketState>
      </section>
    </>
  );
}

export default function MaterialDetailsPage() {
  const { id } = useParams();
  const { payload, error, loading, reload } = useMarketData(`/materials/${id}`);
  return (
    <MarketFrame>
      <div className="wm-container wm-market-body">
        <Link className="wm-market-back" to="/marketplace">
          <ArrowLeft size={17} aria-hidden="true" /> Back to marketplace
        </Link>
        <MarketState loading={loading} error={error} onRetry={reload}>
          {payload && <MaterialDetail key={id} material={payload.data} />}
        </MarketState>
      </div>
    </MarketFrame>
  );
}
