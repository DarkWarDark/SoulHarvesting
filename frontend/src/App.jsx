import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Crown,
  Dices,
  Flame,
  Globe,
  ShieldAlert,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import MistCanvas from './components/MistCanvas';
import SoulLantern from './components/SoulLantern';
import ReapStage from './components/ReapStage';
import SoulLedger from './components/SoulLedger';
import SanctumVaultModal from './components/SanctumVaultModal';
import { OFFENSE_TAGS, RITUALS, SAMPLE_TARGETS, getTiltMeta } from './data/rituals';
import { soulAudio } from './audio/soulAudio';
import { fetchLeaderboard, submitReap } from './api/soulApi';

const STORAGE_KEY = 'soul_harvester_ledger_v1';

function loadLedger() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [targetName, setTargetName] = useState('');
  const [offense, setOffense] = useState('');
  const [selectedRitualId, setSelectedRitualId] = useState(RITUALS[0].id);
  const [tiltValue, setTiltValue] = useState(5);
  const [muted, setMuted] = useState(false);

  const [ledger, setLedger] = useState(loadLedger);
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);
  const [ledgerTab, setLedgerTab] = useState('global');
  const [isVaultOpen, setIsVaultOpen] = useState(false);

  const [globalSouls, setGlobalSouls] = useState([]);
  const [globalStats, setGlobalStats] = useState({
    unique_souls: 0,
    total_reaps: 0,
    avg_tilt: 0,
    top_ritual: 'lantern',
  });
  const [globalOnline, setGlobalOnline] = useState(true);
  const [globalQuery, setGlobalQuery] = useState('');

  const [activeReap, setActiveReap] = useState(null);
  const [burstEvent, setBurstEvent] = useState(null);
  const [inputShake, setInputShake] = useState(false);

  const inputRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
    } catch {
      // Ignore storage quota errors
    }
  }, [ledger]);

  const refreshGlobalBoard = async (queryText = globalQuery) => {
    try {
      const data = await fetchLeaderboard(queryText);
      setGlobalSouls(data.entries || []);
      if (data.stats) setGlobalStats(data.stats);
      setGlobalOnline(true);
    } catch {
      setGlobalOnline(false);
    }
  };

  useEffect(() => {
    refreshGlobalBoard('');
  }, []);

  useEffect(() => {
    if (!isLedgerOpen || ledgerTab !== 'global') return;
    const timer = setTimeout(() => {
      refreshGlobalBoard(globalQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [globalQuery, isLedgerOpen, ledgerTab]);

  const selectedRitual = useMemo(
    () => RITUALS.find((r) => r.id === selectedRitualId) || RITUALS[0],
    [selectedRitualId],
  );

  const currentTilt = useMemo(() => getTiltMeta(tiltValue), [tiltValue]);

  const totalReaps = useMemo(
    () => ledger.reduce((acc, item) => acc + (item.count || 1), 0),
    [ledger],
  );

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soulAudio.setMuted(next);
  };

  const handleRandomVictim = () => {
    const candidates = SAMPLE_TARGETS.filter((s) => s !== targetName);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || SAMPLE_TARGETS[0];
    setTargetName(pick);
    if (!offense) {
      setOffense(OFFENSE_TAGS[Math.floor(Math.random() * OFFENSE_TAGS.length)]);
    }
    inputRef.current?.focus();
  };

  const executeReap = (nameToReap, offenseNote, ritualObj) => {
    const cleanName = nameToReap.trim();
    if (!cleanName) {
      setInputShake(true);
      setTimeout(() => setInputShake(false), 420);
      inputRef.current?.focus();
      return;
    }

    const cleanOffense = offenseNote.trim();

    // Play synthesized Shadow Isles SFX & canvas burst
    soulAudio.playRitual(ritualObj.id, tiltValue);
    setBurstEvent({
      id: Date.now(),
      ritualId: ritualObj.id,
    });

    // Save to local ledger (merge repeat offenders by normalized name)
    const normalized = cleanName.toLowerCase();
    setLedger((prev) => {
      const existingIdx = prev.findIndex((item) => item.name.toLowerCase() === normalized);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const existing = updated[existingIdx];
        updated.splice(existingIdx, 1);
        return [
          {
            ...existing,
            name: cleanName,
            ritualId: ritualObj.id,
            offense: cleanOffense || existing.offense,
            count: (existing.count || 1) + 1,
            lastReapedAt: Date.now(),
          },
          ...updated,
        ];
      }
      return [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: cleanName,
          ritualId: ritualObj.id,
          offense: cleanOffense,
          count: 1,
          lastReapedAt: Date.now(),
        },
        ...prev,
      ];
    });

    setActiveReap({
      targetName: cleanName,
      offense: cleanOffense,
      ritual: ritualObj,
      tilt: currentTilt,
    });

    // Persist globally to FastAPI + SQLite (non-blocking)
    submitReap({
      targetName: cleanName,
      ritualId: ritualObj.id,
      offense: cleanOffense,
      tiltLevel: tiltValue,
    })
      .then((res) => {
        if (res?.stats) setGlobalStats(res.stats);
        setGlobalOnline(true);
        refreshGlobalBoard(globalQuery);
      })
      .catch(() => {
        setGlobalOnline(false);
      });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    executeReap(targetName, offense, selectedRitual);
  };

  const handleReReap = (entry) => {
    const ritualObj = RITUALS.find((r) => r.id === entry.ritualId) || selectedRitual;
    setIsLedgerOpen(false);
    setTargetName(entry.name);
    setOffense(entry.offense || '');
    setSelectedRitualId(ritualObj.id);
    executeReap(entry.name, entry.offense || '', ritualObj);
  };

  const handleRelease = (id) => {
    setLedger((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearAll = () => {
    setLedger([]);
  };

  const handleReapAnother = () => {
    setActiveReap(null);
    setTargetName('');
    setOffense('');
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const renderRitualIcon = (id) => {
    switch (id) {
      case 'lantern':
        return <Flame size={18} />;
      case 'shatter':
        return <Skull size={18} />;
      case 'iron_curse':
        return <ShieldAlert size={18} />;
      case 'perma_mute':
        return <VolumeX size={18} />;
      default:
        return <Sparkles size={18} />;
    }
  };

  return (
    <div className="app-shell">
      <MistCanvas tiltLevel={tiltValue} burstEvent={burstEvent} />
      <div className="vignette-overlay" aria-hidden="true" />

      {/* Top Bar */}
      <header className="top-bar">
        <div className="brand">
          <div className="brand-sigil" aria-hidden="true">
            <Flame size={18} />
          </div>
          <div>
            <span className="brand-title">SOUL HARVESTER</span>
            <span className="brand-sub">Shadow Isles Tilt Sanctum</span>
          </div>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="nav-pill"
            onClick={() => setIsVaultOpen(true)}
            title="Preview supporter cosmetics"
          >
            <Crown size={15} />
            <span>Vault</span>
          </button>

          <button
            type="button"
            className="nav-pill"
            onClick={() => {
              setLedgerTab('global');
              setIsLedgerOpen(true);
            }}
            title="Global Most-Reaped Summoners"
          >
            <Globe size={15} />
            <span>Global ({globalOnline ? globalStats.total_reaps : 'Offline'})</span>
          </button>

          <button
            type="button"
            className="nav-pill"
            onClick={() => {
              setLedgerTab('local');
              setIsLedgerOpen(true);
            }}
          >
            <BookOpen size={15} />
            <span>My Souls ({ledger.length})</span>
          </button>

          <button
            type="button"
            className={`nav-pill icon-only ${muted ? 'muted' : ''}`}
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute SFX' : 'Mute SFX'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </header>

      {/* Main Sanctum Content */}
      <main className="sanctum-main">
        <section className="lantern-column">
          <SoulLantern
            soulCount={totalReaps}
            tiltLevel={tiltValue}
            isReaping={Boolean(activeReap)}
            accent={selectedRitual.accent}
          />

          <div className="tilt-meter-card">
            <div className="tilt-header">
              <label htmlFor="tilt-slider" className="tilt-eyebrow">
                TILT-O-METER
              </label>
              <div className="tilt-status-right">
                <span className="tilt-value-readout">{tiltValue}/10</span>
                <span className={`tilt-badge tier-${currentTilt.tier}`}>{currentTilt.label}</span>
              </div>
            </div>

            <div className="tilt-slider-wrap">
              <input
                id="tilt-slider"
                type="range"
                min={1}
                max={10}
                step={1}
                value={tiltValue}
                onChange={(e) => setTiltValue(Number(e.target.value))}
                className={`tilt-slider tier-${currentTilt.tier}`}
                style={{ '--tilt-pct': `${((tiltValue - 1) / 9) * 100}%` }}
                aria-label="Tilt-O-Meter from 1 to 10"
              />
              <div className="tilt-ticks" aria-hidden="true">
                <span>1</span>
                <span>5</span>
                <span>10</span>
              </div>
            </div>
            <p className="tilt-hint">{currentTilt.hint}</p>
          </div>
        </section>

        <section className="altar-column">
          <div className="altar-card">
            <div className="altar-intro">
              <h1>Name the Summoner. Reap Their Soul.</h1>
              <p>
                Lost LP to an inting Yasuo or spam-pinging jungler? Seal their Riot ID into the
                lantern and let the mist take your tilt.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="reap-form">
              <div className="field-group">
                <div className="label-row">
                  <label htmlFor="summoner-input">Target Riot ID or Summoner Name</label>
                  <button
                    type="button"
                    className="sample-btn"
                    onClick={handleRandomVictim}
                    title="Fill a sample Riot ID"
                  >
                    <Dices size={14} />
                    <span>Sample Name</span>
                  </button>
                </div>

                <div className={`input-wrap ${inputShake ? 'shake' : ''}`}>
                  <input
                    ref={inputRef}
                    id="summoner-input"
                    type="text"
                    maxLength={42}
                    placeholder="e.g. xXMidOrFeedXx #NA1"
                    value={targetName}
                    onChange={(e) => setTargetName(e.target.value)}
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="offense-input">Crime Against Your LP (optional)</label>
                <input
                  id="offense-input"
                  type="text"
                  maxLength={54}
                  className="secondary-input"
                  placeholder="Optional note (e.g. Smited my cannon minion)"
                  value={offense}
                  onChange={(e) => setOffense(e.target.value)}
                />
                <div className="offense-pills">
                  {OFFENSE_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={`offense-pill ${offense === tag ? 'selected' : ''}`}
                      onClick={() => setOffense((prev) => (prev === tag ? '' : tag))}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Choose Your Harvest Ritual</span>
                <div className="ritual-grid">
                  {RITUALS.map((ritual) => {
                    const active = ritual.id === selectedRitualId;
                    return (
                      <button
                        key={ritual.id}
                        type="button"
                        className={`ritual-card ${active ? 'active' : ''}`}
                        style={{ '--card-accent': ritual.accent }}
                        onClick={() => setSelectedRitualId(ritual.id)}
                      >
                        <div className="ritual-card-head">
                          <span className="ritual-icon">{renderRitualIcon(ritual.id)}</span>
                          <span className="ritual-name">{ritual.name}</span>
                        </div>
                        <p className="ritual-desc">{ritual.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="reap-cta-btn"
                style={{ '--cta-accent': selectedRitual.accent }}
              >
                <Skull size={19} />
                <span>HARVEST SOUL</span>
              </button>
            </form>
          </div>
        </section>
      </main>

      <footer className="sanctum-footer">
        <span>
          Satirical League tilt-relief sanctum &middot; 100% client-side, zero real-world harm, only LP vibes harvested.
        </span>
      </footer>

      <ReapStage
        activeReap={activeReap}
        onClose={() => setActiveReap(null)}
        onReapAnother={handleReapAnother}
      />

      <SoulLedger
        isOpen={isLedgerOpen}
        activeTab={ledgerTab}
        onTabChange={setLedgerTab}
        souls={ledger}
        globalSouls={globalSouls}
        globalStats={globalStats}
        globalOnline={globalOnline}
        globalQuery={globalQuery}
        onGlobalQueryChange={setGlobalQuery}
        onClose={() => setIsLedgerOpen(false)}
        onRelease={handleRelease}
        onReReap={handleReReap}
        onClearAll={handleClearAll}
      />

      <SanctumVaultModal isOpen={isVaultOpen} onClose={() => setIsVaultOpen(false)} />
    </div>
  );
}
