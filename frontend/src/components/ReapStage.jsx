import { useEffect, useState } from 'react';
import { Flame, Lock, RotateCcw, ShieldAlert, Skull, Sparkles, VolumeX, Wind } from 'lucide-react';
import { soulAudio } from '../audio/soulAudio';

const SHARD_CONFIGS = [
  { tx: '-150px', ty: '-95px', rot: '-140deg', delay: '0.46s', size: 14 },
  { tx: '-110px', ty: '85px', rot: '110deg', delay: '0.48s', size: 11 },
  { tx: '145px', ty: '-105px', rot: '165deg', delay: '0.45s', size: 15 },
  { tx: '165px', ty: '70px', rot: '-120deg', delay: '0.49s', size: 12 },
  { tx: '-45px', ty: '-135px', rot: '95deg', delay: '0.47s', size: 10 },
  { tx: '55px', ty: '120px', rot: '-95deg', delay: '0.5s', size: 13 },
  { tx: '-185px', ty: '-15px', rot: '200deg', delay: '0.48s', size: 9 },
  { tx: '190px', ty: '-22px', rot: '-190deg', delay: '0.46s', size: 10 },
  { tx: '-80px', ty: '-40px', rot: '75deg', delay: '0.51s', size: 8 },
  { tx: '95px', ty: '35px', rot: '-75deg', delay: '0.52s', size: 9 },
  { tx: '-15px', ty: '115px', rot: '135deg', delay: '0.47s', size: 11 },
  { tx: '25px', ty: '-115px', rot: '-155deg', delay: '0.49s', size: 12 },
];

const SPAM_PINGS = [
  { x: '-38%', y: '-34%', delay: '0.05s' },
  { x: '36%', y: '-38%', delay: '0.14s' },
  { x: '-44%', y: '18%', delay: '0.22s' },
  { x: '42%', y: '22%', delay: '0.3s' },
  { x: '4%', y: '-46%', delay: '0.38s' },
];

export default function ReapStage({ activeReap, onClose, onReapAnother }) {
  const [phase, setPhase] = useState('ritual'); // 'ritual' | 'calm'

  useEffect(() => {
    if (!activeReap) return;
    setPhase('ritual');

    const calmTimer = setTimeout(() => {
      setPhase('calm');
      soulAudio.playCalmExhale();
    }, activeReap.ritual.durationMs);

    return () => clearTimeout(calmTimer);
  }, [activeReap]);

  if (!activeReap) return null;

  const { targetName, offense, ritual, tilt } = activeReap;

  const renderRitualIcon = () => {
    switch (ritual.id) {
      case 'lantern':
        return <Flame size={20} />;
      case 'shatter':
        return <Skull size={20} />;
      case 'iron_curse':
        return <ShieldAlert size={20} />;
      case 'perma_mute':
        return <VolumeX size={20} />;
      default:
        return <Sparkles size={20} />;
    }
  };

  return (
    <div
      className={`reap-overlay ritual-${ritual.id} phase-${phase}`}
      style={{ '--ritual-accent': ritual.accent }}
      role="dialog"
      aria-modal="true"
      aria-label={`Soul harvest ritual: ${ritual.name}`}
    >
      <div className="reap-backdrop" onClick={phase === 'calm' ? onClose : undefined} />

      <div className={`reap-stage-card ${phase === 'ritual' ? `stage-impact-${ritual.id}` : ''}`}>
        {/* Impact Flash Overlay */}
        {phase === 'ritual' && <div className={`impact-flash flash-${ritual.id}`} aria-hidden="true" />}

        {/* 1) LANTERN FX: Mini Prison Lantern + Articulated Chains + Extracted Soul Orb */}
        {phase === 'ritual' && ritual.id === 'lantern' && (
          <div className="fx-layer fx-lantern-stage" aria-hidden="true">
            <svg className="fx-svg" viewBox="0 0 600 360">
              <defs>
                <radialGradient id="stageOrbGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="45%" stopColor="#2de2b3" />
                  <stop offset="100%" stopColor="#2de2b3" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Corner Chains snapping in */}
              <g className="chain-group">
                <line x1="-20" y1="20" x2="225" y2="180" className="chain-core chain-1" />
                <line x1="-20" y1="20" x2="225" y2="180" className="chain-links chain-1" />

                <line x1="620" y1="20" x2="375" y2="180" className="chain-core chain-2" />
                <line x1="620" y1="20" x2="375" y2="180" className="chain-links chain-2" />

                <line x1="-20" y1="340" x2="225" y2="215" className="chain-core chain-3" />
                <line x1="-20" y1="340" x2="225" y2="215" className="chain-links chain-3" />

                <line x1="620" y1="340" x2="375" y2="215" className="chain-core chain-4" />
                <line x1="620" y1="340" x2="375" y2="215" className="chain-links chain-4" />
              </g>

              {/* Mini Prison Lantern at Top Center */}
              <g transform="translate(262, 18)">
                <g className="mini-prison-lantern">
                  <path
                    d="M38 4L52 20L64 28H12L24 20L38 4Z"
                    fill="#0f1d22"
                    stroke="#2de2b3"
                    strokeWidth="2"
                  />
                  <path
                    d="M14 28L6 62L14 96H62L70 62L62 28H14Z"
                    fill="#041216"
                    fillOpacity="0.92"
                    stroke="#2de2b3"
                    strokeWidth="2"
                  />
                  <circle cx="38" cy="62" r="24" fill="url(#stageOrbGrad)" className="lantern-prison-core" />
                  <path d="M18 28C10 50 10 74 18 96" stroke="#233a42" strokeWidth="4" fill="none" />
                  <path d="M58 28C66 50 66 74 58 96" stroke="#233a42" strokeWidth="4" fill="none" />
                  <path d="M10 96H66L54 110H22L10 96Z" fill="#0f1d22" stroke="#2de2b3" strokeWidth="1.8" />
                </g>
              </g>
            </svg>

            <div className="extracted-soul-orb" />
            <div className="lantern-seal-ring" />
          </div>
        )}

        {/* 2) SHATTER FX: Glowing Fracture Line + Crimson Scythe Blade + 12 Flying Shards */}
        {phase === 'ritual' && ritual.id === 'shatter' && (
          <div className="fx-layer fx-shatter-stage" aria-hidden="true">
            <div className="slash-fracture-line" />
            <svg className="fx-svg" viewBox="0 0 600 360">
              <defs>
                <linearGradient id="crimsonBlade" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#991b1b" />
                  <stop offset="55%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#fee2e2" />
                </linearGradient>
              </defs>
              {/* Curved Scythe Crescent */}
              <path
                d="M35 315 Q260 60 565 40 Q365 135 125 320 Z"
                fill="url(#crimsonBlade)"
                className="scythe-arc"
              />
              <line x1="55" y1="305" x2="545" y2="50" className="slash-core-line" />
            </svg>

            <div className="shard-burst-origin">
              {SHARD_CONFIGS.map((s, idx) => (
                <span
                  key={idx}
                  className="shatter-shard"
                  style={{
                    '--tx': s.tx,
                    '--ty': s.ty,
                    '--rot': s.rot,
                    '--delay': s.delay,
                    '--size': `${s.size}px`,
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* 3) IRON IV CURSE FX: Spinning Rusted Runes + Anvil Shield Slam + -100 LP */}
        {phase === 'ritual' && ritual.id === 'iron_curse' && (
          <div className="fx-layer fx-curse-stage" aria-hidden="true">
            <svg className="fx-svg" viewBox="0 0 600 360">
              <circle cx="300" cy="180" r="132" className="curse-ring outer" />
              <circle cx="300" cy="180" r="96" className="curse-ring inner" />
            </svg>
            <div className="rust-shockwave" />
            <div className="lp-drain-float">-100 LP &middot; DEMOTED</div>
          </div>
        )}

        {/* 4) PERMA-MUTE FX: Frantic ? Pings + Riveted Iron Clamps + Static Scanline */}
        {phase === 'ritual' && ritual.id === 'perma_mute' && (
          <div className="fx-layer fx-mute-stage" aria-hidden="true">
            <div className="ping-swarm">
              {SPAM_PINGS.map((p, idx) => (
                <span
                  key={idx}
                  className="spam-ping"
                  style={{ '--px': p.x, '--py': p.y, '--pdelay': p.delay }}
                >
                  ?
                </span>
              ))}
            </div>
            <div className="shackle-jaw left">
              <span className="jaw-bolt" />
              <span className="jaw-bolt" />
            </div>
            <div className="shackle-jaw right">
              <span className="jaw-bolt" />
              <span className="jaw-bolt" />
            </div>
            <div className="void-scanline" />
          </div>
        )}

        {/* Target Nameplate */}
        <div className="reap-target-plate">
          <div className="plate-eyebrow">
            {renderRitualIcon()}
            <span>{phase === 'ritual' ? ritual.name.toUpperCase() : ritual.verdict}</span>
          </div>

          {phase === 'ritual' && ritual.id === 'shatter' ? (
            <div className="shatter-split-box">
              <div className="plate-name-wrap shatter-half top-half">
                <h2 className="plate-summoner">{targetName}</h2>
                {offense && <div className="plate-offense">Crime: {offense}</div>}
              </div>
              <div className="plate-name-wrap shatter-half bottom-half" aria-hidden="true">
                <h2 className="plate-summoner">{targetName}</h2>
                {offense && <div className="plate-offense">Crime: {offense}</div>}
              </div>
            </div>
          ) : (
            <div className={`plate-name-wrap ${phase === 'ritual' ? `anim-${ritual.id}` : 'settled'}`}>
              <h2 className="plate-summoner">{targetName}</h2>
              {offense && <div className="plate-offense">Crime: {offense}</div>}
            </div>
          )}

          {phase === 'ritual' && ritual.id === 'iron_curse' && (
            <div className="iron-stamp">
              <ShieldAlert size={22} />
              <span>IRON IV</span>
            </div>
          )}

          {phase === 'ritual' && ritual.id === 'perma_mute' && (
            <div className="mute-seal">
              <Lock size={16} />
              <span>? PINGS REVOKED</span>
            </div>
          )}

          {phase === 'ritual' && tilt.level >= 9 && (
            <div className="demon-chuckle-banner" aria-hidden="true">
              &ldquo;Heh... heh-heh... ha-ha-ha...&rdquo;
            </div>
          )}
        </div>

        {/* Calm-down Exhale Phase */}
        {phase === 'calm' ? (
          <div className="calm-panel">
            <div className="breath-guide">
              <div className="breath-ring" />
              <Wind size={20} className="breath-icon" />
            </div>

            <p className="calm-quote">{ritual.calmQuote}</p>
            <p className="calm-sub">
              {tilt.level >= 9 ? (
                <>
                  Even the Shadow Isles laughed at <strong>{tilt.level}/10</strong> tilt &middot; Take one slow breath before you queue again.
                </>
              ) : (
                <>
                  Tilt released from <strong>{tilt.label} ({tilt.level}/10)</strong> &middot; Take one slow breath before you queue again.
                </>
              )}
            </p>

            <div className="calm-actions">
              <button type="button" className="btn-primary" onClick={onReapAnother}>
                <RotateCcw size={16} />
                <span>Reap Another</span>
              </button>
              <button type="button" className="btn-ghost" onClick={onClose}>
                Return to Sanctum
              </button>
            </div>
          </div>
        ) : (
          <div className="ritual-progress-note">
            <span className="pulse-dot" />
            <span>Harvesting spectral essence...</span>
          </div>
        )}
      </div>
    </div>
  );
}
