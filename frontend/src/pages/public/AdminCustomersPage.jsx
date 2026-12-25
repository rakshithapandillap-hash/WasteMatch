import { useState } from 'react';
import { useParams } from 'react-router-dom';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';
import useMarketData from '../marketplace/useMarketData';
import { MarketState } from '../marketplace/MarketComponents';
import { AccountDetails } from './AccountFields';
import { PROFILE_FIELDS, REVIEW_LABELS } from './profileFields';

const outcomes = {
  pending: ['approved', 'changes_requested', 'rejected'],
  approved: ['changes_requested', 'rejected'],
  changes_requested: ['approved', 'rejected'],
  rejected: ['changes_requested'],
};

export default function AdminCustomersPage({ onReview }) {
  const { id } = useParams();
  const result = useMarketData('/customers/' + id);
  const customer = result.payload?.data;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  async function review(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (!window.confirm('Save this business review decision?')) return;
    setBusy(true);
    setError('');
    try {
      await httpClient.patch('/customers/' + id + '/review', {
        status,
        notes: fields.get('notes'),
        profileUpdatedAt: customer.updatedAt,
      });
      onReview();
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <MarketState
      loading={result.loading}
      error={result.error}
      onRetry={result.reload}
    >
      {customer && (
        <>
          <h1>{customer.businessName}</h1>
          <p className="wm-admin-status">
            {REVIEW_LABELS[customer.reviewStatus]}
            {!customer.isActive &&
              (customer.suspendedAt ? ' · Suspended' : ' · Inactive')}
          </p>
          <AccountDetails
            fields={[{ label: 'Email', name: 'email' }, ...PROFILE_FIELDS]}
            values={customer}
          />
          {customer.reviewNotes && <p>{customer.reviewNotes}</p>}
          {customer.isActive && (
            <form className="wm-admin-filters" onSubmit={review}>
              <label>
                Review outcome
                <select
                  name="status"
                  required
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  <option value="">Select an outcome</option>
                  {(outcomes[customer.reviewStatus] || []).map((value) => (
                    <option key={value} value={value}>
                      {REVIEW_LABELS[value]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Review notes
                <textarea
                  name="notes"
                  maxLength={500}
                  required={Boolean(status && status !== 'approved')}
                />
              </label>
              <button className="wm-admin-button" disabled={busy}>
                Save review
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </MarketState>
  );
}
