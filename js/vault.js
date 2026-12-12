(function (ns) {
  'use strict';

  function formatTimeAgo(ts) {
    var diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'just now';
    var diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return diffMin + 'm ago';
    var diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return diffHr + 'h ago';
    return Math.floor(diffHr / 24) + 'd ago';
  }

  function shakeElement(wrapEl, inputEl) {
    if (wrapEl) {
      wrapEl.classList.remove('shake');
      void wrapEl.offsetWidth;
      wrapEl.classList.add('shake');
      setTimeout(function () {
        wrapEl.classList.remove('shake');
      }, 420);
    }
    if (inputEl) inputEl.focus();
  }

  function VaultController(opts) {
    var self = this;
    this.store = opts.store;
    this.shield = opts.shield;
    this.profile = opts.profile;
    this.getCurrentRegion = opts.getCurrentRegion || function () { return ns.DEFAULT_REGION; };
    this.onLoadTarget = opts.onLoadTarget || function () {};

    this.backdrop = document.getElementById('vault-backdrop');
    this.closeBtn = document.getElementById('close-vault-btn');

    this.dailyCounterText = document.getElementById('daily-counter-text');
    this.dailyScopeTag = document.getElementById('daily-scope-tag');
    this.dailyCounterPill = document.getElementById('daily-counter-pill');
    this.vaultDailyCount = document.getElementById('vault-daily-count');
    this.vaultDailyScope = document.getElementById('vault-daily-scope');
    this.vaultDailyReset = document.getElementById('vault-daily-reset');

    this.tabLeaderboard = document.getElementById('vault-tab-leaderboard');
    this.tabWard = document.getElementById('vault-tab-ward');
    this.panelLeaderboard = document.getElementById('vault-panel-leaderboard');
    this.panelWard = document.getElementById('vault-panel-ward');
    this.leaderboardModeBadge = document.getElementById('leaderboard-mode-badge');
    this.leaderboardHarvestersEl = document.getElementById('leaderboard-harvesters-list');
    this.leaderboardSinsEl = document.getElementById('leaderboard-sins-list');

    this.registryForm = document.getElementById('registry-search-form');
    this.registryInput = document.getElementById('registry-search-input');
    this.registryInputWrap = document.getElementById('registry-input-wrap');
    this.registryResultEl = document.getElementById('registry-result');
    this.registryModeBadge = document.getElementById('registry-mode-badge');

    this.activeTab = 'leaderboard';
    this.registryTickId = null;
    this.registryLastQuery = '';
    this.registrySearchSeq = 0;

    this.dailyState = {
      dayKey: ns.getHarvestDayKey ? ns.getHarvestDayKey() : '',
      count: 0,
      nextResetAt: ns.getNextResetAt ? ns.getNextResetAt() : Date.now() + 3600000,
      scope: 'local',
    };

    this.leaderboardState = {
      harvesters: [],
      sins: [],
      scope: 'local',
    };

    if (this.dailyCounterPill) {
      this.dailyCounterPill.style.cursor = 'pointer';
      this.dailyCounterPill.addEventListener('click', function () {
        self.open('leaderboard');
      });
    }

    if (this.tabLeaderboard) {
      this.tabLeaderboard.addEventListener('click', function () {
        self.setTab('leaderboard');
      });
    }

    if (this.tabWard) {
      this.tabWard.addEventListener('click', function () {
        self.setTab('ward');
      });
    }

    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', function () {
        self.close();
      });
    }

    if (this.backdrop) {
      this.backdrop.addEventListener('click', function (e) {
        if (e.target === self.backdrop) {
          self.close();
        }
      });
    }

    if (this.registryInput) {
      this.registryInput.addEventListener('paste', function (e) {
        if (!ns.cleanLeagueChatPaste || !e.clipboardData) return;
        var rawText = e.clipboardData.getData('text');
        if (!rawText) return;
        var cleaned = ns.cleanLeagueChatPaste(rawText);
        if (cleaned && cleaned !== rawText.trim()) {
          e.preventDefault();
          self.registryInput.value = cleaned.slice(0, 42);
        }
      });
    }

    if (this.registryForm) {
      this.registryForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var query = self.registryInput ? self.registryInput.value : '';
        self.registryLastQuery = query.trim();
        self.renderRegistryResult(query);
      });
    }
  }

  VaultController.prototype.isOpen = function () {
    return Boolean(this.backdrop && !this.backdrop.classList.contains('hidden'));
  };

  VaultController.prototype.open = function (initialTab) {
    this.lastFocusedEl = document.activeElement;
    this.syncRegistryModeBadge();
    this.refreshDailyCount();
    if (this.backdrop) {
      this.backdrop.classList.remove('hidden');
    }
    this.setTab(initialTab || this.activeTab || 'leaderboard');
    if (this.closeBtn && typeof this.closeBtn.focus === 'function') {
      this.closeBtn.focus();
    }
  };

  VaultController.prototype.close = function () {
    this.stopRegistryTick();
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

  VaultController.prototype.syncRegistryModeBadge = function () {
    if (!this.registryModeBadge || !this.shield) return;
    var isRemote = this.shield.getStoreMode() === 'remote';
    this.registryModeBadge.textContent = this.shield.getStoreModeLabel();
    this.registryModeBadge.classList.toggle('mode-remote', isRemote);
  };

  VaultController.prototype.renderDailyCounter = function () {
    var countStr = this.dailyState.count.toLocaleString();
    var isGlobal = this.dailyState.scope === 'global';
    var remaining = Math.max(0, this.dailyState.nextResetAt - Date.now());
    var resetStr = ns.formatCountdown ? ns.formatCountdown(remaining) : '';

    if (this.dailyCounterText) {
      this.dailyCounterText.innerHTML = '<strong>' + countStr + '</strong> Reaped Today';
    }
    if (this.dailyScopeTag) {
      this.dailyScopeTag.textContent = isGlobal ? 'Global' : 'Local';
      this.dailyScopeTag.classList.toggle('is-global', isGlobal);
    }
    if (this.dailyCounterPill) {
      this.dailyCounterPill.title =
        (isGlobal ? 'Global daily harvest' : 'Local daily harvest') +
        ' · resets at 03:00 UTC (in ' + resetStr + ')';
    }
    if (this.vaultDailyCount) {
      this.vaultDailyCount.textContent = countStr;
    }
    if (this.vaultDailyScope) {
      this.vaultDailyScope.textContent = isGlobal ? 'Global · Live' : 'Local (Offline)';
      this.vaultDailyScope.classList.toggle('mode-remote', isGlobal);
    }
    if (this.vaultDailyReset) {
      this.vaultDailyReset.textContent = 'in ' + resetStr;
    }
  };

  VaultController.prototype.applyDailyPayload = function (data) {
    if (!data) return;
    this.dailyState.dayKey = data.dayKey || this.dailyState.dayKey;
    this.dailyState.count = typeof data.count === 'number' ? data.count : this.dailyState.count;
    this.dailyState.nextResetAt = data.nextResetAt || this.dailyState.nextResetAt;
    this.dailyState.scope = data.scope || 'local';
    this.renderDailyCounter();
  };

  VaultController.prototype.refreshDailyCount = function () {
    var self = this;
    return this.store.getDailyCount().then(function (data) {
      self.applyDailyPayload(data);
    });
  };

  VaultController.prototype.tickDaily = function (now) {
    if ((now || Date.now()) >= this.dailyState.nextResetAt) {
      this.refreshDailyCount();
    } else {
      this.renderDailyCounter();
    }
  };

  VaultController.prototype.renderLeaderboard = function (data) {
    if (data) {
      this.leaderboardState.harvesters = Array.isArray(data.harvesters) ? data.harvesters : [];
      this.leaderboardState.sins = Array.isArray(data.sins) ? data.sins : [];
      this.leaderboardState.scope = data.scope || 'local';
    }

    var isGlobal = this.leaderboardState.scope === 'global';
    if (this.leaderboardModeBadge) {
      this.leaderboardModeBadge.textContent = isGlobal ? 'Global · Live' : 'Local (Offline)';
      this.leaderboardModeBadge.classList.toggle('mode-remote', isGlobal);
    }

    var activeProfile = this.profile ? this.profile.getProfile() : null;
    var myWarden = activeProfile ? String(activeProfile.riotId || '').slice(0, 18).toLowerCase() : '';

    if (this.leaderboardHarvestersEl) {
      if (!this.leaderboardState.harvesters.length) {
        this.leaderboardHarvestersEl.innerHTML =
          '<li class="leaderboard-empty">No souls claimed yet today. Be the first on the board.</li>';
      } else {
        this.leaderboardHarvestersEl.innerHTML = this.leaderboardState.harvesters
          .map(function (entry, idx) {
            var rank = idx + 1;
            var rankClass = rank <= 3 ? ' rank-' + rank : '';
            var isSelf = myWarden && String(entry.name || '').toLowerCase() === myWarden;
            return (
              '<li class="leaderboard-row' +
              rankClass +
              (isSelf ? ' is-self' : '') +
              '">' +
              '  <span class="lb-rank">#' + rank + '</span>' +
              '  <span class="lb-name" title="' + ns.escapeHtml(entry.name) + '">' + ns.escapeHtml(entry.name) + '</span>' +
              '  <span class="lb-count">' + entry.count + '</span>' +
              '</li>'
            );
          })
          .join('');
      }
    }

    if (this.leaderboardSinsEl) {
      if (!this.leaderboardState.sins.length) {
        this.leaderboardSinsEl.innerHTML =
          '<li class="leaderboard-empty">No crimes logged yet today.</li>';
      } else {
        var maxSin = Math.max(1, this.leaderboardState.sins[0].count || 1);
        this.leaderboardSinsEl.innerHTML = this.leaderboardState.sins
          .map(function (entry, idx) {
            var rank = idx + 1;
            var pct = Math.max(12, Math.round((entry.count / maxSin) * 100));
            return (
              '<li class="leaderboard-row sin-row">' +
              '  <div class="sin-row-top">' +
              '    <span class="lb-rank">#' + rank + '</span>' +
              '    <span class="lb-name" title="' + ns.escapeHtml(entry.name) + '">' + ns.escapeHtml(entry.name) + '</span>' +
              '    <span class="lb-count">&times;' + entry.count + '</span>' +
              '  </div>' +
              '  <div class="sin-bar" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' +
              '</li>'
            );
          })
          .join('');
      }
    }
  };

  VaultController.prototype.refreshLeaderboard = function () {
    var self = this;
    if (!this.store.getDailyLeaderboard) return Promise.resolve();
    return this.store.getDailyLeaderboard().then(function (data) {
      self.renderLeaderboard(data);
    });
  };

  VaultController.prototype.setTab = function (tabName) {
    var self = this;
    this.activeTab = tabName === 'ward' ? 'ward' : 'leaderboard';
    var isBoard = this.activeTab === 'leaderboard';

    if (this.tabLeaderboard) {
      this.tabLeaderboard.classList.toggle('active', isBoard);
      this.tabLeaderboard.setAttribute('aria-selected', String(isBoard));
    }
    if (this.tabWard) {
      this.tabWard.classList.toggle('active', !isBoard);
      this.tabWard.setAttribute('aria-selected', String(!isBoard));
    }
    if (this.panelLeaderboard) this.panelLeaderboard.classList.toggle('hidden', !isBoard);
    if (this.panelWard) this.panelWard.classList.toggle('hidden', isBoard);

    if (isBoard) {
      this.stopRegistryTick();
      this.refreshLeaderboard();
    } else {
      if (this.registryLastQuery) {
        this.renderRegistryResult(this.registryLastQuery, { skipRateLimit: true });
      } else {
        this.renderRegistryIdle();
      }
      setTimeout(function () {
        if (self.registryInput) self.registryInput.focus();
      }, 60);
    }
  };

  VaultController.prototype.stopRegistryTick = function () {
    if (this.registryTickId) {
      clearInterval(this.registryTickId);
      this.registryTickId = null;
    }
  };

  VaultController.prototype.renderRegistryIdle = function () {
    if (!this.registryResultEl) return;
    this.registryResultEl.innerHTML =
      '<p class="registry-hint">Speak a full Riot ID into the mist to see if its spirit is <strong>Warded</strong> or <strong>Exposed</strong>.</p>';
  };

  VaultController.prototype.renderRegistryFeedback = function (message, tone) {
    if (!this.registryResultEl) return;
    this.registryResultEl.innerHTML =
      '<p class="registry-feedback ' + (tone || 'error') + '">' + ns.escapeHtml(message) + '</p>';
  };

  VaultController.prototype.renderRegistryResult = function (query, opts) {
    var self = this;
    this.stopRegistryTick();
    var seq = ++this.registrySearchSeq;

    this.shield
      .lookup(query, opts)
      .then(function (lookupRes) {
        if (seq !== self.registrySearchSeq) return;
        self.syncRegistryModeBadge();

        if (!lookupRes.ok) {
          self.renderRegistryFeedback(
            lookupRes.message,
            lookupRes.reason === 'rate_limited' ? 'warn' : 'error'
          );
          shakeElement(self.registryInputWrap, self.registryInput);
          return;
        }

        var result = lookupRes.status;
        var id = result.id;
        var rec = result.record;
        var currentRegion = self.getCurrentRegion();
        var tagTip = id.hasTag
          ? ''
          : '<p class="registry-tip">Include the <code>#TAG</code> &mdash; the Sanctum matches exact Riot IDs only.</p>';

        if (result.status === 'unknown') {
          var guessOpgg = ns.opggButtonHtml(currentRegion, id.display);
          self.registryResultEl.innerHTML =
            '<div class="registry-card status-unknown">' +
            '  <div class="registry-card-top">' +
            '    <span class="registry-name">' + ns.escapeHtml(id.display) + '</span>' +
            '    <span class="status-chip vulnerable">Exposed &middot; Vulnerable</span>' +
            '  </div>' +
            '  <p class="registry-empty">The Black Mist holds no echo of this Riot ID. Their soul walks unwarded.</p>' +
            (guessOpgg
              ? '  <div class="registry-actions">' + guessOpgg +
                '    <span class="registry-region-note">using ' + ns.escapeHtml(ns.getRegion(currentRegion).label) + ' from the altar</span>' +
                '  </div>'
              : '') +
            tagTip +
            '</div>';
          return;
        }

        var shielded = result.status === 'shielded';
        var isKalistaWard = Boolean(
          shielded && (rec.shieldType === 'kalista' || rec.protectedBy === 'kalista')
        );
        var ritualMeta =
          ns.RITUALS.find(function (r) {
            return r.id === rec.lastRitual;
          }) || null;
        var recRegion = ns.getRegion(rec.region);
        var opggHtml = ns.opggButtonHtml(recRegion ? recRegion.id : currentRegion, rec.riotId);
        var isFeud = self.profile ? self.profile.isBloodFeudWith(rec.key) : false;
        var claimedByHtml = rec.lastReaperRiotId
          ? ns.escapeHtml(rec.lastReaperRiotId)
          : isKalistaWard && rec.reapCount === 0
            ? '<span class="muted">Saved by Kalista</span>'
            : '<span class="muted">Anonymous Reaper</span>';
        var lastClaimedLabel =
          isKalistaWard && rec.reapCount === 0 ? 'Prevented' : formatTimeAgo(rec.reapedAt);
        var statusCardClass = isKalistaWard
          ? 'status-shielded status-kalista'
          : shielded
            ? 'status-shielded'
            : 'status-vulnerable';
        var statusChipHtml = isKalistaWard
          ? '    <span class="status-chip kalista-ward">Reaping prevented by Kalista</span>'
          : shielded
            ? '    <span class="status-chip shielded">Warded &middot; Shield Active</span>'
            : '    <span class="status-chip vulnerable">Exposed &middot; Vulnerable</span>';
        var countdownPrefix = isKalistaWard
          ? 'Kalista\u2019s 12h Fate\u2019s Call fades in '
          : 'Ward fades in ';

        self.registryResultEl.innerHTML =
          '<div class="registry-card ' + statusCardClass + '">' +
          '  <div class="registry-card-top">' +
          '    <div class="registry-name-group">' +
          '      <span class="registry-name">' + ns.escapeHtml(rec.riotId) + '</span>' +
          (isFeud ? '      <span class="feud-badge">Blood Feud</span>' : '') +
          '    </div>' +
          statusChipHtml +
          '  </div>' +
          (shielded
            ? '  <div class="registry-countdown">' + countdownPrefix + '<strong data-registry-countdown>' +
              ns.formatCountdown(result.remainingMs) +
              '</strong></div>'
            : '') +
          '  <dl class="registry-stats">' +
          '    <div><dt>Souls Claimed</dt><dd>' + rec.reapCount + '</dd></div>' +
          '    <div><dt>Last Claimed</dt><dd>' + lastClaimedLabel + '</dd></div>' +
          '    <div><dt>Last Ritual</dt><dd>' + ns.escapeHtml(ritualMeta ? ritualMeta.shortLabel : '—') + '</dd></div>' +
          '    <div><dt>Realm</dt><dd>' + ns.escapeHtml(recRegion ? recRegion.label : '—') + '</dd></div>' +
          '    <div class="wide"><dt>Claimed By</dt><dd>' + claimedByHtml + '</dd></div>' +
          '    <div class="wide"><dt>Logged Transgression</dt><dd>' + (rec.lastCrime ? ns.escapeHtml(rec.lastCrime) : '<span class="muted">Unspoken</span>') + '</dd></div>' +
          '  </dl>' +
          '  <div class="registry-actions">' +
          (shielded
            ? ''
            : '    <button type="button" class="mini-btn accent" data-registry-load>Bind to Altar</button>') +
          opggHtml +
          '  </div>' +
          tagTip +
          '</div>';

        var loadBtn = self.registryResultEl.querySelector('[data-registry-load]');
        if (loadBtn) {
          loadBtn.addEventListener('click', function () {
            self.close();
            self.onLoadTarget(rec.riotId, recRegion ? recRegion.id : null);
          });
        }

        if (shielded) {
          var shieldUntil = rec.shieldUntil;
          self.registryTickId = setInterval(function () {
            var rem = Math.max(0, shieldUntil - Date.now());
            var el = self.registryResultEl.querySelector('[data-registry-countdown]');
            if (rem <= 0) {
              self.renderRegistryResult(query, { skipRateLimit: true });
              return;
            }
            if (el) el.textContent = ns.formatCountdown(rem);
          }, 1000);
        }
      })
      .catch(function () {
        if (seq !== self.registrySearchSeq) return;
        self.renderRegistryFeedback('The mist obscured that lookup. Try again in a moment.', 'error');
      });
  };

  ns.VaultController = VaultController;
})((window.SoulHarvester = window.SoulHarvester || {}));
