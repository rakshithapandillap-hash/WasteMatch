/**
 * Approved WasteMatch W-and-leaf brand logo.
 * Supports "dark" (on deep forest/charcoal) and "light" (on white/ivory) surfaces.
 */
function WasteMatchLogo({ variant = 'dark', compact = false }) {
  const isDark = variant === 'dark';
  const strokeColor = isDark ? '#C7F58A' : '#102D23';
  const leafColor = isDark ? '#C7F58A' : '#247A52';
  const wasteTextColor = isDark ? '#FFFFFF' : '#14221C';
  const matchTextColor = isDark ? '#C7F58A' : '#247A52';

  return (
    <span
      className="wm-logo"
      style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
    >
      <svg
        width={compact ? 28 : 34}
        height={compact ? 24 : 30}
        viewBox="0 0 44 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M5 12L13.5 31L22 15.5L30.5 31L39 12"
          stroke={strokeColor}
          strokeWidth="4.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M23.5 11.5C23.5 6.8 27.6 3.5 32.5 3.5C32.5 8.4 28.4 11.5 23.5 11.5Z"
          fill={leafColor}
        />
      </svg>
      <span
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: compact ? '17px' : '20px',
          lineHeight: '28px',
          fontWeight: 700,
          letterSpacing: '-0.02em',
        }}
      >
        <span style={{ color: wasteTextColor }}>Waste</span>
        <span style={{ color: matchTextColor }}>Match</span>
      </span>
    </span>
  );
}

export default WasteMatchLogo;
