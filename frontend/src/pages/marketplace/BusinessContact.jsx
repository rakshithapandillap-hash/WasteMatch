import { useState } from 'react';
import { Link } from 'react-router-dom';

export function BusinessContact({
  contact,
  unavailable = 'The other business has no shared contact number. Each business can update its number in My Profile.',
}) {
  const [notice, setNotice] = useState('');
  return (
    <section className="wm-business-contact">
      <h3>Business contact</h3>
      {contact?.phone ? (
        <>
          <p>
            {contact.businessName} · {contact.phone}
          </p>
          <div className="wm-market-actions">
            <a href={'tel:' + contact.phone.replace(/[^+0-9]/g, '')}>
              Call business
            </a>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(contact.phone);
                  setNotice('Contact number copied.');
                } catch {
                  setNotice('Select and copy the number shown above.');
                }
              }}
            >
              Copy number
            </button>
          </div>
          {notice && <p role="status">{notice}</p>}
        </>
      ) : (
        <>
          <p>{unavailable}</p>
          <Link to="/account/profile">My Profile</Link>
        </>
      )}
    </section>
  );
}
