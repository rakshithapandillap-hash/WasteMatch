import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MarketPagination,
  MarketState,
  MaterialCard,
  SaveButton,
} from './MarketComponents';
import useMarketData from './useMarketData';

export default function SavedMaterialsPage() {
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const { payload, loading, error, reload } = useMarketData(
    '/saved-materials',
    new URLSearchParams({ page }),
  );
  const records = payload?.data || [];

  function removed() {
    setNotice('Material removed from your saved list.');
    if (records.length === 1 && page > 1) setPage(page - 1);
    else reload();
  }

  return (
    <section className="wm-market-workspace">
      <header>
        <h1>Saved materials</h1>
        <p>Your private shortlist of industrial surplus.</p>
      </header>
      <Link className="wm-market-back" to="/marketplace">
        Browse marketplace
      </Link>
      {notice && (
        <p className="wm-market-notice" role="status">
          {notice}
        </p>
      )}
      <MarketState
        loading={loading}
        error={error}
        onRetry={reload}
        empty={!records.length && 'No saved materials yet'}
      >
        <div className="wm-market-card-grid">
          {records.map(({ listingId, listing }) =>
            listing ? (
              <MaterialCard
                key={listingId}
                material={listing}
                saved
                onSave={removed}
              />
            ) : (
              <article key={listingId} className="wm-market-panel">
                <h2>Material no longer available</h2>
                <SaveButton id={listingId} saved onChange={removed} />
              </article>
            ),
          )}
        </div>
        <MarketPagination pagination={payload?.pagination} onPage={setPage} />
      </MarketState>
    </section>
  );
}
