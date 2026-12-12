(function (ns) {
  'use strict';

  var STORAGE_KEY = 'soul_harvester_ledger_v1';

  function formatRelativeTime(ts) {
    var diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'just now';
    var diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return diffMin + 'm ago';
    var diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return diffHr + 'h ago';
    return Math.floor(diffHr / 24) + 'd ago';
  }

  function LedgerController(callbacks) {
    this.backdrop = document.getElementById('ledger-backdrop');
    this.drawer = document.getElementById('ledger-drawer');
    this.body = document.getElementById('ledger-body');
    this.countLabel = document.getElementById('ledger-count-label');
    this.closeBtn = document.getElementById('close-ledger-btn');
    this.callbacks = callbacks || {};
    this.souls = this.load();
    this.searchQuery = '';
    this.lastFocusedEl = null;

    var self = this;
    if (this.backdrop) {
      this.backdrop.addEventListener('click', function (e) {
        if (e.target === self.backdrop) {
          self.close();
        }
      });
    }
    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', function () {
        self.close();
      });
    }
  }

  LedgerController.prototype.load = function () {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  };

  LedgerController.prototype.save = function () {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.souls));
    } catch (_err) {
      // Ignore storage quota errors
    }
  };

  LedgerController.prototype.getTotalReaps = function () {
    return this.souls.reduce(function (acc, item) {
      return acc + (typeof item.count === 'number' ? item.count : 1);
    }, 0);
  };

  function resolveLedgerRitual(ritualId) {
    if (ritualId === 'karthus_requiem') {
      var kCfg = ns.KARTHUS_EVENT || {};
      return {
        id: 'karthus_requiem',
        name: 'Requiem',
        shortLabel: 'Requiem',
        accent: kCfg.accent || '#16804a',
        verdict: kCfg.verdict || 'REQUIEM DETONATED \u00B7 +3 SOULS',
        calmQuote:
          (kCfg.calmQuotes && kCfg.calmQuotes[0]) ||
          'The Deathsinger answered your tilt with a triple harvest (+3 Souls).',
      };
    }
    if (ritualId === 'kalista_save') {
      var kalCfg = ns.KALISTA_EVENT || {};
      return {
        id: 'kalista_save',
        name: "Fate's Call",
        shortLabel: "Fate's Call",
        accent: kalCfg.accent || '#17c3d1',
        verdict: 'REAPING PREVENTED BY KALISTA',
        calmQuote:
          (kalCfg.quips && kalCfg.quips[0]) ||
          'Kalista pulled this Oathsworn soul beyond your reach for 12 hours.',
      };
    }
    return (
      (ns.RITUALS || []).find(function (r) {
        return r.id === ritualId;
      }) || ns.RITUALS[0]
    );
  }

  function soulKey(name) {
    var id = ns.normalizeRiotId ? ns.normalizeRiotId(name) : null;
    return id ? id.key : String(name).trim().toLowerCase();
  }

  LedgerController.prototype.record = function (name, ritualId, offense, region, tiltLevel, bonusCount) {
    var normalized = soulKey(name);
    var addCount = typeof bonusCount === 'number' && bonusCount >= 0 ? Math.floor(bonusCount) : 1;
    var existingIdx = -1;
    for (var i = 0; i < this.souls.length; i++) {
      if (soulKey(this.souls[i].name) === normalized) {
        existingIdx = i;
        break;
      }
    }

    var safeTilt = typeof tiltLevel === 'number' && !isNaN(tiltLevel) ? tiltLevel : null;

    if (existingIdx >= 0) {
      var existing = this.souls[existingIdx];
      this.souls.splice(existingIdx, 1);
      this.souls.unshift({
        id: existing.id,
        name: name,
        ritualId: ritualId,
        offense: offense || existing.offense,
        region: region || existing.region || null,
        tiltLevel: safeTilt || existing.tiltLevel || 7,
        count: (typeof existing.count === 'number' ? existing.count : 1) + addCount,
        lastReapedAt: Date.now(),
      });
    } else {
      this.souls.unshift({
        id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        name: name,
        ritualId: ritualId,
        offense: offense || '',
        region: region || null,
        tiltLevel: safeTilt || 7,
        count: addCount,
        lastReapedAt: Date.now(),
      });
    }

    this.save();
    this.syncCountBadge();
    if (this.isOpen()) {
      this.render();
    }
  };

  LedgerController.prototype.release = function (id) {
    this.souls = this.souls.filter(function (item) {
      return item.id !== id;
    });
    this.save();
    this.syncCountBadge();
    this.render();
    if (this.callbacks.onChange) this.callbacks.onChange();
  };

  LedgerController.prototype.clearAll = function () {
    this.souls = [];
    this.save();
    this.syncCountBadge();
    this.render();
    if (this.callbacks.onChange) this.callbacks.onChange();
  };

  LedgerController.prototype.syncCountBadge = function () {
    if (this.countLabel) {
      this.countLabel.textContent = 'My Souls (' + this.souls.length + ')';
    }
  };

  LedgerController.prototype.isOpen = function () {
    return this.backdrop && !this.backdrop.classList.contains('hidden');
  };

  LedgerController.prototype.open = function () {
    this.lastFocusedEl = document.activeElement;
    this.searchQuery = '';
    this.render();
    if (this.backdrop) {
      this.backdrop.classList.remove('hidden');
    }
    if (this.closeBtn && typeof this.closeBtn.focus === 'function') {
      this.closeBtn.focus();
    }
  };

  LedgerController.prototype.close = function () {
    if (this.backdrop) {
      this.backdrop.classList.add('hidden');
    }
    if (this.lastFocusedEl && typeof this.lastFocusedEl.focus === 'function') {
      try {
        this.lastFocusedEl.focus();
      } catch (_err) {
        // ignore
      }
      this.lastFocusedEl = null;
    }
  };

  LedgerController.prototype.buildExportPayload = function (entry) {
    var ritualMeta = resolveLedgerRitual(entry.ritualId);
    var tiltLevel = entry.tiltLevel || 7;
    var tiltMeta = ns.getTiltMeta ? ns.getTiltMeta(tiltLevel) : { level: tiltLevel, label: 'Tilted', tier: 'high' };
    var reaperRiotId =
      this.callbacks && typeof this.callbacks.getReaperRiotId === 'function'
        ? this.callbacks.getReaperRiotId()
        : null;

    return {
      targetName: entry.name,
      region: entry.region || null,
      offense: entry.offense || '',
      ritual: ritualMeta,
      tilt: tiltMeta,
      timestamp: entry.lastReapedAt || Date.now(),
      reaperRiotId: reaperRiotId || null,
      isRevenge: false,
    };
  };

  LedgerController.prototype.renderItems = function (listEl) {
    if (!listEl) return;
    var self = this;
    var q = String(this.searchQuery || '').trim().toLowerCase();
    var filtered = q
      ? this.souls.filter(function (entry) {
          var hay = (
            String(entry.name || '') +
            ' ' +
            String(entry.offense || '') +
            ' ' +
            String(entry.region || '')
          ).toLowerCase();
          return hay.indexOf(q) !== -1;
        })
      : this.souls;

    if (filtered.length === 0) {
      listEl.innerHTML =
        '<div class="ledger-empty ledger-search-empty">' +
        '  <p>No matching souls</p>' +
        '  <span>No sealed summoners match &ldquo;' + ns.escapeHtml(this.searchQuery) + '&rdquo;.</span>' +
        '</div>';
      return;
    }

    var hasCard = typeof ns.downloadReceiptCard === 'function';
    var hasPoster = typeof ns.downloadStoryPoster === 'function';

    listEl.innerHTML = filtered
      .map(function (entry) {
        var ritualMeta = resolveLedgerRitual(entry.ritualId);

        var repeatBadge =
          entry.ritualId === 'kalista_save' && (!entry.count || entry.count === 0)
            ? '<span class="repeat-badge">Saved</span>'
            : entry.count > 1
              ? '<span class="repeat-badge">&times;' + entry.count + '</span>'
              : '';
        var offenseHtml = entry.offense
          ? '<span class="offense-note">' + ns.escapeHtml(entry.offense) + '</span>'
          : '';
        var regionMeta = ns.getRegion(entry.region);
        var regionHtml = regionMeta
          ? '<span class="region-tag">' + ns.escapeHtml(regionMeta.label) + '</span>'
          : '';
        var opggHtml = regionMeta ? ns.opggButtonHtml(regionMeta.id, entry.name) : '';
        var cardBtnHtml = hasCard
          ? '    <button type="button" class="mini-btn" data-action="card" data-id="' + ns.escapeHtml(entry.id) + '" title="Download 1200×630 Receipt Card PNG">' +
            '      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>' +
            '      <span>Card</span>' +
            '    </button>'
          : '';
        var posterBtnHtml = hasPoster
          ? '    <button type="button" class="mini-btn poster" data-action="poster" data-id="' + ns.escapeHtml(entry.id) + '" title="Download 9:16 Wanted Story Poster PNG">' +
            '      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>' +
            '      <span>9:16</span>' +
            '    </button>'
          : '';

        return (
          '<div class="ledger-item" style="--item-accent:' + ritualMeta.accent + '">' +
          '  <div class="ledger-item-top">' +
          '    <span class="ledger-name">' + ns.escapeHtml(entry.name) + '</span>' +
          regionHtml +
          repeatBadge +
          '  </div>' +
          '  <div class="ledger-meta">' +
          '    <span class="ritual-pill">' + ns.escapeHtml(ritualMeta.shortLabel) + '</span>' +
          offenseHtml +
          '    <span class="time-ago">' + formatRelativeTime(entry.lastReapedAt) + '</span>' +
          '  </div>' +
          '  <div class="ledger-actions">' +
          '    <button type="button" class="mini-btn accent" data-action="rereap" data-id="' + ns.escapeHtml(entry.id) + '" title="Harvest again">' +
          '      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>' +
          '      <span>Re-Reap</span>' +
          '    </button>' +
          cardBtnHtml +
          posterBtnHtml +
          '    <button type="button" class="mini-btn" data-action="release" data-id="' + ns.escapeHtml(entry.id) + '" title="Forgive and release soul">' +
          '      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>' +
          '      <span>Release</span>' +
          '    </button>' +
          opggHtml +
          '  </div>' +
          '</div>'
        );
      })
      .join('');

    listEl.querySelectorAll('[data-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        var action = btn.getAttribute('data-action');
        var found = self.souls.find(function (s) {
          return s.id === id;
        });
        if (action === 'release') {
          self.release(id);
        } else if (action === 'rereap') {
          if (found && self.callbacks.onReReap) {
            self.callbacks.onReReap(found);
          }
        } else if ((action === 'card' || action === 'poster') && found) {
          if (btn.disabled) return;
          var labelSpan = btn.querySelector('span');
          var origText = labelSpan ? labelSpan.textContent : '';
          btn.disabled = true;
          if (labelSpan) labelSpan.textContent = '...';
          var exportFn =
            action === 'poster'
              ? ns.shareOrDownloadStoryPoster || ns.downloadStoryPoster
              : ns.downloadReceiptCard;
          exportFn(self.buildExportPayload(found))
            .then(function (res) {
              btn.disabled = false;
              var method = res && res.method;
              if (method === 'cancelled') {
                if (labelSpan) labelSpan.textContent = origText;
                return;
              }
              if (labelSpan) labelSpan.textContent = method === 'share' ? 'Shared' : 'Saved';
              setTimeout(function () {
                if (labelSpan) labelSpan.textContent = origText;
              }, 1600);
            })
            .catch(function () {
              btn.disabled = false;
              if (labelSpan) labelSpan.textContent = origText;
            });
        }
      });
    });
  };

  LedgerController.prototype.render = function () {
    if (!this.body) return;
    var self = this;

    if (this.souls.length === 0) {
      this.body.innerHTML =
        '<div class="ledger-empty">' +
        ns.getRitualIconSvg('lantern', 28) +
        '  <p>Your lantern is hungry.</p>' +
        '  <span>Enter a tilted teammate&apos;s Riot ID and reap their soul to seal it here.</span>' +
        '</div>';
      return;
    }

    this.body.innerHTML =
      '<div class="ledger-search-wrap">' +
      '  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
      '  <input type="search" id="ledger-search-input" class="ledger-search-input" placeholder="Filter by Riot ID, crime, or region..." autocomplete="off" value="' + ns.escapeHtml(this.searchQuery) + '" aria-label="Filter My Souls" />' +
      '</div>' +
      '<div id="ledger-list" class="ledger-list"></div>' +
      '<div class="drawer-footer">' +
      '  <button type="button" id="clear-all-souls-btn" class="btn-danger-ghost">' +
      '    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>' +
      '    <span>Release All Souls</span>' +
      '  </button>' +
      '</div>';

    var listEl = document.getElementById('ledger-list');
    this.renderItems(listEl);

    var searchInput = document.getElementById('ledger-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        self.searchQuery = searchInput.value;
        self.renderItems(listEl);
      });
    }

    var clearBtn = document.getElementById('clear-all-souls-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        self.clearAll();
      });
    }
  };

  ns.LedgerController = LedgerController;
})((window.SoulHarvester = window.SoulHarvester || {}));
