export default function SoulLantern({ soulCount = 0, tiltLevel = 5, isReaping = false, accent = '#2de2b3' }) {
  const trappedWisps = Math.min(8, Math.max(1, soulCount));
  const pulseDuration = `${Math.max(0.85, 3.2 - tiltLevel * 0.22).toFixed(2)}s`;

  return (
    <div
      className={`lantern-wrap ${isReaping ? 'lantern-reaping' : ''}`}
      style={{
        '--lantern-accent': accent,
        '--pulse-duration': pulseDuration,
      }}
    >
      <div className="lantern-halo" aria-hidden="true" />
      <svg
        className="lantern-svg"
        viewBox="0 0 220 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={`Shadow Isles Soul Lantern holding ${soulCount} harvested souls`}
      >
        <defs>
          <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#eafffa" />
            <stop offset="35%" stopColor={accent} />
            <stop offset="78%" stopColor="#0d5f54" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#051316" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ironMetal" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#263840" />
            <stop offset="50%" stopColor="#121d23" />
            <stop offset="100%" stopColor="#091014" />
          </linearGradient>
          <linearGradient id="spectralEdge" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.85" />
            <stop offset="100%" stopColor="#134e4a" stopOpacity="0.35" />
          </linearGradient>
          <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Hanging Chain Links */}
        <g stroke="#294048" strokeWidth="4" strokeLinecap="round">
          <ellipse cx="110" cy="14" rx="7" ry="11" />
          <ellipse cx="110" cy="31" rx="5" ry="9" stroke={accent} strokeOpacity="0.45" strokeWidth="2.5" />
          <circle cx="110" cy="46" r="8" fill="#0b1418" stroke="#36545f" strokeWidth="3.5" />
        </g>

        {/* Crown Spike & Upper Cap */}
        <path
          d="M110 48L130 70L156 80L146 92H74L64 80L90 70L110 48Z"
          fill="url(#ironMetal)"
          stroke="url(#spectralEdge)"
          strokeWidth="2"
        />
        <path d="M84 82H136" stroke={accent} strokeOpacity="0.6" strokeWidth="1.5" />

        {/* Glass Chamber */}
        <path
          d="M74 92L60 148L72 204H148L160 148L146 92H74Z"
          fill="#061418"
          fillOpacity="0.86"
          stroke={accent}
          strokeOpacity="0.45"
          strokeWidth="1.8"
        />

        {/* Core Soul Orb */}
        <circle cx="110" cy="148" r="48" fill="url(#coreGlow)" className="lantern-core-pulse" />
        <circle cx="110" cy="148" r="15" fill="#e6fff9" filter="url(#softGlow)" className="lantern-inner-orb" />

        {/* Trapped Orbiting Soul Wisps */}
        <g filter="url(#softGlow)">
          {Array.from({ length: trappedWisps }).map((_, idx) => {
            const angle = (Math.PI * 2 * idx) / trappedWisps;
            const cx = 110 + Math.cos(angle) * 26;
            const cy = 148 + Math.sin(angle) * 28;
            return (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={idx % 2 === 0 ? 3.5 : 2.6}
                fill={idx % 2 === 0 ? '#a7fff0' : accent}
                className="trapped-wisp"
                style={{ animationDelay: `${idx * 0.25}s` }}
              />
            );
          })}
        </g>

        {/* Gothic Cage Ribs */}
        <g stroke="url(#ironMetal)" strokeWidth="6" strokeLinecap="round">
          <path d="M74 92C60 128 60 168 72 204" />
          <path d="M146 92C160 128 160 168 148 204" />
          <path d="M96 92C91 128 91 168 96 204" strokeWidth="3.5" />
          <path d="M124 92C129 128 129 168 124 204" strokeWidth="3.5" />
        </g>
        <g stroke={accent} strokeOpacity="0.45" strokeWidth="1.2">
          <path d="M74 92C60 128 60 168 72 204" />
          <path d="M146 92C160 128 160 168 148 204" />
        </g>

        {/* Bottom Base & Spike */}
        <path
          d="M66 204H154L142 222H78L66 204Z"
          fill="url(#ironMetal)"
          stroke="url(#spectralEdge)"
          strokeWidth="2"
        />
        <path
          d="M88 222H132L110 264L88 222Z"
          fill="url(#ironMetal)"
          stroke={accent}
          strokeOpacity="0.4"
          strokeWidth="1.5"
        />
        <circle cx="110" cy="213" r="4" fill={accent} filter="url(#softGlow)" />
      </svg>

      <div className="lantern-counter-pill">
        <span className="counter-dot" />
        <span>
          <strong>{soulCount}</strong> {soulCount === 1 ? 'Soul' : 'Souls'} Sealed
        </span>
      </div>
    </div>
  );
}
