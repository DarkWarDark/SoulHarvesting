import { useEffect, useState } from 'react';
import { Flame, RotateCcw, ShieldAlert, Skull, Sparkles, VolumeX, Wind } from 'lucide-react';
import { soulAudio } from '../audio/soulAudio';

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
        return <Flame size={22} />;
      case 'shatter':
        return <Skull size={22} />;
      case 'iron_curse':
        return <ShieldAlert size={22} />;
      case 'perma_mute':
        return <VolumeX size={22} />;
      default:
        return <Sparkles size={22} />;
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

      <div className={`reap-stage-card ${phase === 'ritual' ? 'stage-shake' : ''}`}>
        {/* Ritual-specific SVG FX layers */}
        {phase === 'ritual' && ritual.id === 'lantern' && (
          <svg className="fx-layer fx-chains" viewBox="0 0 600 320" aria-hidden="true">
            <line x1="0" y1="0" x2="290" y2="155" className="chain-beam chain-1" />
            <line x1="600" y1="0" x2="310" y2="155" className="chain-beam chain-2" />
            <line x1="0" y1="320" x2="290" y2="165" className="chain-beam chain-3" />
            <line x1="600" y1="320" x2="310" y2="165" className="chain-beam chain-4" />
            <circle cx="300" cy="160" r="24" className="soul-orb-capture" />
          </svg>
        )}

        {phase === 'ritual' && ritual.id === 'shatter' && (
          <svg className="fx-layer fx-scythe" viewBox="0 0 600 320" aria-hidden="true">
            <path
              d="M40 270 Q300 40 565 45 Q340 125 90 290 Z"
              className="scythe-arc"
            />
            <line x1="65" y1="265" x2="535" y2="55" className="slash-core-line" />
          </svg>
        )}

        {phase === 'ritual' && ritual.id === 'iron_curse' && (
          <svg className="fx-layer fx-curse" viewBox="0 0 600 320" aria-hidden="true">
            <circle cx="300" cy="160" r="110" className="curse-ring outer" />
            <circle cx="300" cy="160" r="76" className="curse-ring inner" />
          </svg>
        )}

        {phase === 'ritual' && ritual.id === 'perma_mute' && (
          <div className="fx-layer fx-shackles" aria-hidden="true">
            <div className="shackle-bar left" />
            <div className="shackle-bar right" />
          </div>
        )}

        {/* Target Nameplate */}
        <div className="reap-target-plate">
          <div className="plate-eyebrow">
            {renderRitualIcon()}
            <span>{phase === 'ritual' ? ritual.name.toUpperCase() : ritual.verdict}</span>
          </div>

          <div className={`plate-name-wrap ${phase === 'ritual' ? `anim-${ritual.id}` : 'settled'}`}>
            <h2 className="plate-summoner">{targetName}</h2>
            {offense && <div className="plate-offense">Crime: {offense}</div>}
          </div>

          {phase === 'ritual' && ritual.id === 'iron_curse' && (
            <div className="iron-stamp">IRON IV</div>
          )}

          {phase === 'ritual' && ritual.id === 'perma_mute' && (
            <div className="mute-seal">? PINGS REVOKED</div>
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
