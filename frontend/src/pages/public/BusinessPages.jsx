import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import httpClient from '../../api/httpClient';
import { apiMessage, readUser } from '../../api/authSession';
import { useAuth } from '../../api/useAuth';
import { AccountDetails, AccountFields } from './AccountFields';
import {
  PROFILE_FIELDS,
  REVIEW_LABELS,
  profileValidationMessage,
} from './profileFields';

const REVIEW_DESCRIPTIONS = {
  pending:
    'You can browse the marketplace and edit your profile while we review it. Commercial actions require approval.',
  approved:
    'Your business profile has been approved for commercial features as they become available.',
  changes_requested:
    'Review the notes below and update your business details to submit them again.',
  rejected:
    'Your current profile was declined. Review the feedback before submitting corrected business details.',
};

export function ReviewPage() {
  const { user, setUser } = useAuth();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    readUser('/customers/me')
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch((failure) => {
        if (active) setError(apiMessage(failure));
      });
    return () => {
      active = false;
    };
  }, [setUser]);
  return (
    <>
      <header>
        <h1>Business review</h1>
        <p>{user.businessName}</p>
      </header>
      {error && (
        <p className="wm-account-error" role="alert">
          {error}
        </p>
      )}
      <h2>{REVIEW_LABELS[user.reviewStatus]}</h2>
      <p>{REVIEW_DESCRIPTIONS[user.reviewStatus]}</p>
      {user.reviewNotes && (
        <p className="wm-account-notice">{user.reviewNotes}</p>
      )}
      {user.reviewedAt && (
        <p>Reviewed on {new Date(user.reviewedAt).toLocaleDateString()}</p>
      )}
      <p className="wm-account__back">
        Administrative profile review does not certify GST registration,
        government approval, or material safety.
      </p>
      <div className="wm-account-actions">
        <Link to="/account/profile">View business profile</Link>
      </div>
    </>
  );
}

function DeactivationDialog({ dialog }) {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await httpClient.delete('/customers/me', {
        data: {
          password: fields.get('password'),
          confirmation: fields.get('confirmation'),
        },
      });
      setUser(null);
      navigate('/login', { replace: true });
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="wm-account-dialog"
      aria-labelledby="deactivate-title"
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClose={(event) => {
        event.currentTarget.querySelector('form').reset();
        setError('');
      }}
    >
      <h2 id="deactivate-title">Deactivate your account?</h2>
      <p>This ends account access and preserves your business record.</p>
      <form className="wm-account-fields" onSubmit={submit}>
        <label className="wm-account-field">
          Current password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <label className="wm-account-field">
          Type DEACTIVATE to confirm
          <input name="confirmation" pattern="DEACTIVATE" required />
        </label>
        {error && (
          <p className="wm-account-error" role="alert">
            {error}
          </p>
        )}
        <div className="wm-account-actions">
          <button
            type="button"
            className="wm-account-button wm-account-button--secondary"
            disabled={busy}
            onClick={() => dialog.current.close()}
          >
            Cancel
          </button>
          <button
            className="wm-account-button wm-account-button--danger"
            disabled={busy}
          >
            {busy ? 'Deactivating…' : 'Deactivate account'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const [values, setValues] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [readReady, setReadReady] = useState(false);
  const dialog = useRef(null);

  useEffect(() => {
    let active = true;
    readUser('/customers/me')
      .then((profile) => {
        if (active) {
          setUser(profile);
          setReadReady(true);
        }
      })
      .catch((failure) => {
        if (active) setError(apiMessage(failure));
      });
    return () => {
      active = false;
    };
  }, [setUser]);

  async function submit(event) {
    event.preventDefault();
    const changes = Object.fromEntries(
      [...PROFILE_FIELDS, { name: 'showBusinessPhone' }]
        .map(({ name }) => [name, values[name]])
        .filter(
          ([name, value]) =>
            JSON.stringify(value) !== JSON.stringify(user[name]) &&
            value !== undefined,
        ),
    );
    const invalid = profileValidationMessage(PROFILE_FIELDS, changes);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (!Object.keys(changes).length) {
      setValues(null);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await httpClient.patch('/customers/me', changes);
      setUser(data.data);
      setValues(null);
      setNotice('Profile updated.');
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header>
        <h1>Business profile</h1>
        <p>{user.email}</p>
      </header>
      {notice && (
        <p role="status" className="wm-account-notice">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="wm-account-error">
          {error}
        </p>
      )}
      {!readReady && !error && <p role="status">Loading profile…</p>}
      {readReady &&
        (values ? (
          <form className="wm-account-fields" onSubmit={submit}>
            <p>
              Changes to core business details send your profile back for
              review.
            </p>
            <AccountFields
              fields={PROFILE_FIELDS}
              values={values}
              requireAll={false}
              onChange={(name, value) =>
                setValues((current) => ({ ...current, [name]: value }))
              }
            />
            <label>
              <input
                type="checkbox"
                checked={Boolean(values.showBusinessPhone)}
                onChange={(event) =>
                  setValues({
                    ...values,
                    showBusinessPhone: event.target.checked,
                  })
                }
              />{' '}
              Share my business contact number with approved businesses browsing
              my listings
            </label>
            <p>
              After a request is accepted, the other participating business can
              see your business contact number.
            </p>
            <div className="wm-account-actions">
              <button className="wm-account-button" disabled={busy}>
                Save changes
              </button>
              <button
                type="button"
                className="wm-account-button wm-account-button--secondary"
                disabled={busy}
                onClick={() => {
                  setValues(null);
                  setError('');
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <AccountDetails fields={PROFILE_FIELDS} values={user} />
            <div className="wm-account-actions">
              <button
                className="wm-account-button"
                onClick={() => {
                  setValues({ ...user });
                  setNotice('');
                }}
              >
                Edit profile
              </button>
              <button
                className="wm-account-button wm-account-button--danger"
                onClick={() => dialog.current.showModal()}
              >
                Deactivate account
              </button>
            </div>
          </>
        ))}
      <DeactivationDialog dialog={dialog} />
    </>
  );
}
