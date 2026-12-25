import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';
import { useAuth } from '../../api/useAuth';
import {
  MarketPagination,
  MarketState,
  MaterialImage,
} from './MarketComponents';
import useMarketData from './useMarketData';
import { formatNumber, MODES, priceLabel, STATUS } from './materials';

export default function InventoryPage() {
  const { user } = useAuth();
  const approved = user.reviewStatus === 'approved';
  const [filters, setFilters] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const location = useLocation();
  const [notice, setNotice] = useState(location.state?.materialNotice || '');
  const [errorMessage, setErrorMessage] = useState('');
  const dialog = useRef(null);

  const query = new URLSearchParams(filters);
  query.set('page', page);
  const { payload, loading, error, reload } = useMarketData(
    approved ? '/materials/mine' : null,
    query,
  );
  const records = payload?.data || [];
  async function confirmWithdraw(event) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage('');
    try {
      await httpClient.delete(`/materials/${selected._id}`);
      dialog.current.close();
      setNotice('Listing withdrawn from the marketplace.');
      reload();
    } catch (failure) {
      setErrorMessage(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="wm-market-workspace">
      <header className="wm-market-toolbar">
        <div>
          <h1>My inventory</h1>
          <p>Manage the surplus your business lists on WasteMatch.</p>
        </div>
        {approved && (
          <Link className="wm-market-button" to="/list-material">
            Add material
          </Link>
        )}
      </header>
      {!approved ? (
        <div className="wm-market-state">
          <h2>Business approval required</h2>
          <p>
            Your profile needs approval before you can publish or manage
            material listings.
          </p>
          <Link className="wm-market-back" to="/account/review">
            View review status
          </Link>
        </div>
      ) : (
        <>
          <form
            className="wm-market-inventory-filters"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const next = new URLSearchParams();
              for (const [key, value] of data.entries())
                if (value.trim()) next.set(key, value.trim());
              setPage(1);
              setFilters(next.toString());
            }}
          >
            <label>
              Search inventory
              <input name="q" maxLength={100} />
            </label>
            <label>
              Status
              <select name="status">
                <option value="">All statuses</option>
                {Object.entries(STATUS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button className="wm-market-button wm-market-button--quiet">
              Apply
            </button>
          </form>
          {notice && (
            <p className="wm-market-notice" role="status">
              {notice}
            </p>
          )}
          <MarketState
            loading={loading}
            error={error}
            onRetry={reload}
            empty={
              !records.length &&
              (filters ? 'No matching inventory' : 'No listings yet')
            }
          >
            {records.length ? (
              <>
                <div className="wm-market-inventory">
                  {records.map((item) => (
                    <article
                      className="wm-market-inventory__row"
                      key={item._id}
                    >
                      <div className="wm-market-inventory__image">
                        <MaterialImage image={item.images?.[0]} />
                      </div>
                      <div>
                        <h2>{item.title}</h2>
                        <p>
                          {MODES[item.transactionMode]} · {STATUS[item.status]}
                        </p>
                      </div>
                      <dl className="wm-market-data">
                        <div>
                          <dt>Available</dt>
                          <dd>
                            {formatNumber(item.availableQuantity)} {item.unit}{' '}
                            available
                            {!!item.reservedQuantity && (
                              <small>
                                {' '}
                                · {formatNumber(item.reservedQuantity)}{' '}
                                {item.unit} reserved
                              </small>
                            )}
                            {!!item.transferredQuantity && (
                              <small>
                                {' '}
                                · {formatNumber(item.transferredQuantity)}{' '}
                                {item.unit} transferred
                              </small>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>Price or type</dt>
                          <dd>{priceLabel(item)}</dd>
                        </div>
                      </dl>
                      {['active', 'paused'].includes(item.status) && (
                        <div className="wm-market-actions">
                          <Link
                            className="wm-market-button wm-market-button--quiet"
                            to={`/inventory/${item._id}/edit`}
                          >
                            Edit
                          </Link>
                          <button
                            className="wm-market-button wm-market-button--danger"
                            type="button"
                            onClick={() => {
                              setSelected(item);
                              setErrorMessage('');
                              dialog.current.showModal();
                            }}
                          >
                            Withdraw
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
                <MarketPagination
                  pagination={payload?.pagination}
                  onPage={setPage}
                />
              </>
            ) : (
              <Link className="wm-market-button" to="/list-material">
                Add material
              </Link>
            )}
          </MarketState>
        </>
      )}
      <dialog
        className="wm-market-dialog"
        aria-labelledby="inventory-withdraw-title"
        ref={dialog}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <form onSubmit={confirmWithdraw}>
          <h2 id="inventory-withdraw-title">Withdraw listing?</h2>
          <p>
            {selected?.title} will be removed from public discovery. Its
            inventory record is retained.
          </p>
          {errorMessage && (
            <p role="alert" className="wm-market__error-text">
              {errorMessage}
            </p>
          )}
          <div className="wm-market-actions">
            <button
              className="wm-market-button wm-market-button--quiet"
              disabled={busy}
              type="button"
              onClick={() => dialog.current.close()}
            >
              Cancel
            </button>
            <button
              className="wm-market-button wm-market-button--danger"
              disabled={busy}
            >
              {busy ? 'Withdrawing…' : 'Withdraw listing'}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
