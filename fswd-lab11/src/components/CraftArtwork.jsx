/**
 * Presentational SVG artwork component for Kaarigar Pakistani handicrafts.
 * Keeps every product card crisp and zero-dependency offline or online.
 */
export function CraftArtwork({ motif = 'craft', accent = '#0f766e', title }) {
  return (
    <div
      className="craft-art"
      style={{
        background: `linear-gradient(135deg, ${accent}1f, ${accent}40)`,
        borderBottom: `3px solid ${accent}`,
      }}
      aria-label={title}
    >
      <svg viewBox="0 0 120 90" className="craft-svg" role="img">
        <circle cx="60" cy="45" r="34" fill={`${accent}22`} />
        {motif === 'vase' && (
          <g fill="none" stroke={accent} strokeWidth="3.2" strokeLinecap="round">
            <path d="M48 20h24l-5 12c12 8 12 28 3 38H50c-9-10-9-30 3-38l-5-12Z" fill={`${accent}33`} />
            <path d="M47 47h26M49 57h22" strokeDasharray="3 3" />
          </g>
        )}
        {motif === 'ajrak' && (
          <g fill="none" stroke={accent} strokeWidth="2.8">
            <rect x="30" y="20" width="60" height="50" rx="5" fill={`${accent}2a`} />
            <path d="M60 26l14 19-14 19-14-19Z" fill={`${accent}44`} />
            <circle cx="60" cy="45" r="5" fill={accent} />
          </g>
        )}
        {motif === 'chappal' && (
          <g fill="none" stroke={accent} strokeWidth="3.2" strokeLinecap="round">
            <ellipse cx="60" cy="48" rx="30" ry="16" fill={`${accent}2c`} />
            <path d="M40 48c10-16 30-16 40 0M46 42l28 12M46 54l28-12" />
          </g>
        )}
        {motif === 'kettle' && (
          <g fill="none" stroke={accent} strokeWidth="3.2" strokeLinecap="round">
            <path d="M40 36h40l-4 32H44l-4-32Z" fill={`${accent}30`} />
            <path d="M46 36c0-10 28-10 28 0M80 42l12-6M40 44c-8 0-8 14 2 14" />
            <circle cx="60" cy="52" r="5" fill={accent} />
          </g>
        )}
        {motif === 'onyx' && (
          <g fill="none" stroke={accent} strokeWidth="3.2">
            <path d="M28 42h64c-2 18-16 26-32 26S30 60 28 42Z" fill={`${accent}33`} />
            <ellipse cx="60" cy="42" rx="32" ry="7" fill={`${accent}20`} />
          </g>
        )}
        {motif === 'cushion' && (
          <g fill="none" stroke={accent} strokeWidth="3">
            <rect x="34" y="20" width="52" height="50" rx="10" fill={`${accent}30`} />
            <path d="M60 28l14 17-14 17-14-17Z" />
            <circle cx="60" cy="45" r="4" fill={accent} />
          </g>
        )}
        {motif === 'lamp' && (
          <g fill="none" stroke={accent} strokeWidth="3.2" strokeLinecap="round">
            <path d="M44 22h32l8 30H36l8-30Z" fill={`${accent}35`} />
            <path d="M60 52v18M46 70h28" />
            <circle cx="60" cy="37" r="4" fill={accent} />
          </g>
        )}
        {motif === 'pakol' && (
          <g fill="none" stroke={accent} strokeWidth="3.2">
            <ellipse cx="60" cy="35" rx="26" ry="11" fill={`${accent}30`} />
            <rect x="33" y="42" width="54" height="14" rx="7" fill={`${accent}44`} />
          </g>
        )}
        {motif === 'craft' && (
          <g fill="none" stroke={accent} strokeWidth="3.2">
            <polygon points="60,18 72,38 94,42 78,57 82,78 60,68 38,78 42,57 26,42 48,38" fill={`${accent}30`} />
          </g>
        )}
      </svg>
    </div>
  );
}
