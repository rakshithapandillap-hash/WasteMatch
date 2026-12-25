import { Link } from 'react-router-dom';
import WasteMatchLogo from '../../components/brand/WasteMatchLogo';
import './Account.css';

export default function AccountLayout({ title, description, children }) {
  return (
    <main className="wm-account">
      <aside className="wm-account__visual">
        <div className="wm-account__story">
          <h2>
            Waste less.
            <br />
            Build more.
          </h2>
          <p>
            Connect with businesses that give industrial surplus a second life.
          </p>
        </div>
      </aside>
      <div className="wm-account__content">
        <div className="wm-account__form">
          <Link to="/" aria-label="WasteMatch home">
            <WasteMatchLogo variant="light" />
          </Link>
          <header>
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          {children}
          <Link to="/marketplace" className="wm-account__back">
            Back to Marketplace
          </Link>
        </div>
      </div>
    </main>
  );
}
