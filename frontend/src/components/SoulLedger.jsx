import { Flame, Globe, RotateCw, Search, Trash2, Unlock, X } from 'lucide-react';
import { RITUALS } from '../data/rituals';

function formatRelativeTime(ts) {
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export default function SoulLedger({
  isOpen,
  activeTab,
  onTabChange,
  souls,
  globalSouls,
  globalStats,
  globalOnline,
  globalQuery,
  onGlobalQueryChange,
  onClose,
  onRelease,
  onReReap,
  onClearAll,
}) {
  if (!isOpen) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="ledger-drawer"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Captured Souls Ledger"
      >
        <div className="drawer-header">
          <div>
            <h3>Soul Ledger</h3>
            <p className="drawer-sub">
              {activeTab === 'local'
                ? 'Sealed locally in your lantern'
                : 'Global SQLite Hall of Shame'}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close ledger">
            <X size={18} />
          </button>
        </div>

        <div className="ledger-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'global'}
            className={`ledger-tab ${activeTab === 'global' ? 'active' : ''}`}
            onClick={() => onTabChange('global')}
          >
            <Globe size={14} />
            <span>Global Hall ({globalStats.total_reaps})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'local'}
            className={`ledger-tab ${activeTab === 'local' ? 'active' : ''}`}
            onClick={() => onTabChange('local')}
          >
            <Flame size={14} />
            <span>My Lantern ({souls.length})</span>
          </button>
        </div>

        {activeTab === 'global' ? (
          <>
            <div className="global-search-wrap">
              <Search size={14} className="search-icon" />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => onGlobalQueryChange(e.target.value)}
                placeholder="Search Riot ID in global hall..."
                aria-label="Search Riot ID in global hall"
              />
            </div>

            {!globalOnline ? (
              <div className="ledger-empty">
                <Globe size={28} />
                <p>Python Backend Offline</p>
                <span>
                  Start FastAPI on port 8000 (or press F5 in VS Code) to sync the global SQLite
                  leaderboard.
                </span>
              </div>
            ) : globalSouls.length === 0 ? (
              <div className="ledger-empty">
                <Flame size={28} />
                <p>No souls match yet.</p>
                <span>Harvest a tilted summoner to claim #1 on the Global Hall of Shame.</span>
              </div>
            ) : (
              <div className="ledger-list">
                {globalSouls.map((entry, idx) => {
                  const ritualMeta = RITUALS.find((r) => r.id === entry.ritual_id) || RITUALS[0];
                  return (
                    <div
                      key={entry.id}
                      className="ledger-item"
                      style={{ '--item-accent': ritualMeta.accent }}
                    >
                      <div className="ledger-item-top">
                        <div className="ledger-rank-name">
                          <span className={`rank-badge ${idx < 3 ? `top-${idx + 1}` : ''}`}>
                            #{idx + 1}
                          </span>
                          <span className="ledger-name">{entry.name}</span>
                        </div>
                        <span className="repeat-badge">&times;{entry.reap_count}</span>
                      </div>

                      <div className="ledger-meta">
                        <span className="ritual-pill">{ritualMeta.shortLabel}</span>
                        {entry.offense && <span className="offense-note">{entry.offense}</span>}
                        <span className="time-ago">Avg {entry.avg_tilt}/10</span>
                      </div>

                      <div className="ledger-actions">
                        <button
                          type="button"
                          className="mini-btn accent"
                          onClick={() =>
                            onReReap({
                              name: entry.name,
                              ritualId: entry.ritual_id,
                              offense: entry.offense,
                            })
                          }
                          title="Reap this summoner again"
                        >
                          <RotateCw size={13} />
                          <span>Re-Reap</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : souls.length === 0 ? (
          <div className="ledger-empty">
            <Flame size={28} />
            <p>Your lantern is hungry.</p>
            <span>Enter a tilted teammate&apos;s Riot ID and reap their soul to seal it here.</span>
          </div>
        ) : (
          <>
            <div className="ledger-list">
              {souls.map((entry) => {
                const ritualMeta = RITUALS.find((r) => r.id === entry.ritualId) || RITUALS[0];
                return (
                  <div
                    key={entry.id}
                    className="ledger-item"
                    style={{ '--item-accent': ritualMeta.accent }}
                  >
                    <div className="ledger-item-top">
                      <span className="ledger-name">{entry.name}</span>
                      {entry.count > 1 && <span className="repeat-badge">&times;{entry.count}</span>}
                    </div>

                    <div className="ledger-meta">
                      <span className="ritual-pill">{ritualMeta.shortLabel}</span>
                      {entry.offense && <span className="offense-note">{entry.offense}</span>}
                      <span className="time-ago">{formatRelativeTime(entry.lastReapedAt)}</span>
                    </div>

                    <div className="ledger-actions">
                      <button
                        type="button"
                        className="mini-btn accent"
                        onClick={() => onReReap(entry)}
                        title="Harvest again"
                      >
                        <RotateCw size={13} />
                        <span>Re-Reap</span>
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => onRelease(entry.id)}
                        title="Forgive and release soul"
                      >
                        <Unlock size={13} />
                        <span>Release</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="drawer-footer">
              <button type="button" className="btn-danger-ghost" onClick={onClearAll}>
                <Trash2 size={14} />
                <span>Release All Souls</span>
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
