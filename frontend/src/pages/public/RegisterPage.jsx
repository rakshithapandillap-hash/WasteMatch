import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import httpClient from '../../api/httpClient';
import { apiMessage } from '../../api/authSession';
import AccountLayout from './AccountLayout';
import { AccountDetails, AccountFields } from './AccountFields';
import {
  BUSINESS_FIELDS,
  CONTACT_FIELDS,
  PREFERENCE_FIELDS,
  PROFILE_FIELDS,
  profileValidationMessage,
} from './profileFields';

const EMAIL = {
  name: 'email',
  label: 'Business email',
  type: 'email',
  max: 254,
  autocomplete: 'email',
};
const ACCOUNT_FIELDS = [
  CONTACT_FIELDS[0],
  EMAIL,
  CONTACT_FIELDS[1],
  {
    name: 'password',
    label: 'Password (at least 12 characters)',
    type: 'password',
    min: 12,
    max: 72,
    autocomplete: 'new-password',
  },
  {
    name: 'confirmation',
    label: 'Confirm password',
    type: 'password',
    min: 12,
    max: 72,
    autocomplete: 'new-password',
  },
];
const STEPS = ['Account', 'Business', 'Preferences', 'Review'];
const STEP_FIELDS = [ACCOUNT_FIELDS, BUSINESS_FIELDS, PREFERENCE_FIELDS];

export default function RegisterPage() {
  const [values, setValues] = useState({
    preferredCategories: [],
    businessPreference: 'both',
  });
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();

  function move(next) {
    setStep(next);
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (
      step === 0 &&
      (values.password !== values.confirmation ||
        new TextEncoder().encode(values.password).length > 72)
    ) {
      setError('Passwords must match and use at most 72 UTF-8 bytes.');
      return;
    }
    if (step < 3) {
      const invalid = profileValidationMessage(
        STEP_FIELDS[step].filter(({ type }) => type !== 'password'),
        values,
      );
      if (invalid) {
        setError(invalid);
        return;
      }
      move(step + 1);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { confirmation: _confirmation, ...registration } = values;
      await httpClient.post('/auth/register', registration);
      navigate('/login', { replace: true, state: { registered: true } });
    } catch (failure) {
      setError(apiMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountLayout
      title="Create a business account"
      description="Use one business account to buy, sell, exchange and donate. An administrator reviews your application before you can participate."
    >
      <ol className="wm-account-steps" aria-label="Registration progress">
        {STEPS.map((title, index) => (
          <li key={title} aria-current={step === index ? 'step' : undefined}>
            {index + 1}. {title}
          </li>
        ))}
      </ol>
      <form onSubmit={submit}>
        <motion.div
          key={step}
          className="wm-account-fields"
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          {step === 3 ? (
            <>
              <AccountDetails
                fields={[EMAIL, ...PROFILE_FIELDS]}
                values={values}
              />
              <div className="wm-account-actions">
                {STEPS.slice(0, 3).map((label, index) => (
                  <button
                    key={label}
                    type="button"
                    className="wm-account-button wm-account-button--secondary"
                    disabled={busy}
                    onClick={() => move(index)}
                  >
                    Edit {label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <AccountFields
              fields={STEP_FIELDS[step]}
              values={values}
              onChange={(name, value) =>
                setValues((current) => ({ ...current, [name]: value }))
              }
            />
          )}
        </motion.div>
        {error && (
          <p role="alert" className="wm-account-error">
            {error}
          </p>
        )}
        <div className="wm-account-actions">
          {step > 0 && (
            <button
              type="button"
              className="wm-account-button wm-account-button--secondary"
              disabled={busy}
              onClick={() => move(step - 1)}
            >
              Back
            </button>
          )}
          <button className="wm-account-button" disabled={busy}>
            {busy
              ? 'Creating account…'
              : step === 3
                ? 'Create Business Account'
                : 'Continue'}
          </button>
        </div>
      </form>
      <p className="wm-account__back">
        Already registered? <Link to="/login">Sign In</Link>
      </p>
    </AccountLayout>
  );
}
