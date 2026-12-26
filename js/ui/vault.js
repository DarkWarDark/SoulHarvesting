(function (ns) {
  'use strict';

  function VaultController(opts) {
    var o = opts || {};
    var self = this;
    this.store = o.store;
    this.shield = o.shield;
    this.profile = o.profile;
    this.onLoadTarget = o.onLoadTarget || function () {};

    this.backdrop = document.getElementById('vault-backdrop');
    this.closeBtn = document.getElementById('close-vault-btn');
    this.dailyCounterText = document.getElementById('daily-counter-text');
    this.dailyCounterPill = document.getElementById('daily-counter-pill');
    this.vaultDailyCount = document.getElementById('vault-daily-count');
    this.vaultDailyReset = document.getElementById('vault-daily-reset');

    this.tabLeaderboard = document.getElementById('vault-tab-leaderboard');
    this.tabWeekly = document.getElementById('vault-tab-weekly');
    this.tabWard = document.getElementById('vault-tab-ward');
    this.panelLeaderboard = document.getElementById('vault-panel-leaderboard');
    this.panelWeekly = document.getElementById('vault-panel-weekly');
    this.panelWard = document.getElementById('vault-panel-ward');
    this.leaderboardHarvestersEl = document.getElementById('leaderboard-harvesters-list');
    this.leaderboardSinsEl = document.getElementById('leaderboard-sins-list');

    this.registryForm = document.getElementById('registry-search-form');
    this.registryInput = document.getElementById('registry-search-input');
    this.registryInputWrap = document.getElementById('registry-input-wrap');
    this.registryResultEl = document.getElementById('registry-result');

    this.activeTab = 'leaderboard';
    this.registryTickId = null;
    this.registryLastQuery = '';
    this.registrySearchSeq = 0;
    this.focusTimerId = null;
    this.dailyRefreshing = false;
    this._lastDailyCountStr = null;
    this._lastDailyTitle = null;
    this._lastVaultCountStr = null;
    this._lastVaultResetStr = null;

    this.dailyState = {
      dayKey: ns.getHarvestDayKey ? ns.getHarvestDayKey() : '',
      count: 0,
      nextResetAt: ns.getNextResetAt ? ns.getNextResetAt() : Date.now() + 3600000,
      scope: 'local',
    };
    this.leaderboardState = { harvesters: [], sins: [], scope: 'local' };

    this.modal = ns.utils.bindModal({
      backdrop: this.backdrop,
      closeBtn: this.closeBtn,
      onClose: function () {
        self.registrySearchSeq += 1;
        self.stopRegistryTick();
        if (self.focusTimerId) {
          clearTimeout(self.focusTimerId);
          self.focusTimerId = null;
        }
      },
    });

    if (this.dailyCounterPill) {
      this.dailyCounterPill.style.cursor = 'pointer';
      this.dailyCounterPill.addEventListener('click', function () { self.open('leaderboard'); });
    }
    if (this.tabLeaderboard) {
      this.tabLeaderboard.addEventListener('click', function () { self.setTab('leaderboard'); });
    }
    if (this.tabWeekly) {
      this.tabWeekly.addEventListener('click', function () { self.setTab('weekly'); });
    }
    if (this.tabWard) {
      this.tabWard.addEventListener('click', function () { self.setTab('ward'); });
    }
    if (this.registryInput) {
      this.registryInput.addEventListener('paste', function (e) {
        if (!ns.cleanLeagueChatPaste || !e.clipboardData) return;
        var raw = e.clipboardData.getData('text');
        if (!raw) return;
        var cleaned = ns.cleanLeagueChatPaste(raw);
        if (cleaned && cleaned !== raw.trim()) {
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
    return this.modal.isOpen();
  };

  VaultController.prototype.open = function (initialTab) {
    var self = this;
    var targetTab = initialTab || this.activeTab || 'leaderboard';
    if (targetTab !== 'leaderboard') {
      this.refreshDailyCount();
    }
    this.modal.open(function () {
      if (self.activeTab !== 'ward' && self.closeBtn && typeof self.closeBtn.focus === 'function') {
        self.closeBtn.focus();
      }
    });
    this.renderDailyCounter();
    this.setTab(targetTab);
  };

  VaultController.prototype.close = function () {
    this.modal.close();
  };

  VaultController.prototype.renderDailyCounter = function () {
    var countNum = Number(this.dailyState.count) || 0;
    var countChanged = countNum !== this.lastRenderedDailyCount;
    var countStr = countChanged ? countNum.toLocaleString() : (this._lastDailyCountStr || '0');
    var isGlobal = this.dailyState.scope === 'global';
    var remaining = Math.max(0, this.dailyState.nextResetAt - Date.now());
    var resetStr = ns.formatCountdown ? ns.formatCountdown(remaining) : '';

    if (countChanged) {
      this._lastDailyCountStr = countStr;
      if (this.dailyCounterText) {
        this.dailyCounterText.textContent = countStr;
        if (
          typeof this.lastRenderedDailyCount === 'number' &&
          countNum > this.lastRenderedDailyCount &&
          ns.utils &&
          ns.utils.restartCssAnimation
        ) {
          ns.utils.restartCssAnimation(this.dailyCounterText, 'counter-bump', 420);
        }
      }
      this.lastRenderedDailyCount = countNum;
    }
    if (this.dailyCounterPill) {
      var nextTitle =
        (isGlobal ? 'Global daily harvest' : 'Local daily harvest') + ' \u00B7 resets at 00:00 UTC (in ' + resetStr + ')';
      if (nextTitle !== this._lastDailyTitle) {
        this._lastDailyTitle = nextTitle;
        this.dailyCounterPill.title = nextTitle;
      }
    }
    if (this.isOpen()) {
      if (this.vaultDailyCount && countStr !== this._lastVaultCountStr) {
        this._lastVaultCountStr = countStr;
        this.vaultDailyCount.textContent = countStr;
      }
      var nextReset = 'in ' + resetStr;
      if (this.vaultDailyReset && nextReset !== this._lastVaultResetStr) {
        this._lastVaultResetStr = nextReset;
        this.vaultDailyReset.textContent = nextReset;
      }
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
    if (!this.store || this.dailyRefreshing) return Promise.resolve();
    this.dailyRefreshing = true;
    return this.store
      .getDailyCount()
      .then(function (data) { self.applyDailyPayload(data); })
      .catch(function () {})
      .then(function () { self.dailyRefreshing = false; });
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
      if (typeof data.total === 'number' && isFinite(data.total)) {
        this.applyDailyPayload({
          dayKey: data.dayKey,
          count: data.total,
          nextResetAt: data.nextResetAt,
          scope: data.scope,
        });
      }
    }
    if (!this.isOpen()) return;

    var activeProfile = this.profile ? this.profile.getProfile() : null;
    var myWarden = activeProfile ? String(activeProfile.username || '').slice(0, 18).toLowerCase() : '';

    if (this.leaderboardHarvestersEl) {
      if (!this.leaderboardState.harvesters.length) {
        this.leaderboardHarvestersEl.innerHTML =
          '<li class="leaderboard-empty">No souls claimed yet today. Be the first on the board.</li>';
      } else {
        this.leaderboardHarvestersEl.innerHTML = this.leaderboardState.harvesters
          .map(function (entry, idx) {
            var rank = idx + 1;
            var isSelf = myWarden && String(entry.name || '').toLowerCase() === myWarden;
            var countNum = Math.max(0, Math.floor(Number(entry.count) || 0));
            return (
              '<li class="leaderboard-row' + (rank <= 3 ? ' rank-' + rank : '') + (isSelf ? ' is-self' : '') + '">' +
              '  <span class="lb-rank">#' + rank + '</span>' +
              '  <span class="lb-name" title="' + ns.escapeHtml(entry.name) + '">' + ns.escapeHtml(entry.name) + '</span>' +
              '  <span class="lb-count">' + countNum + '</span>' +
              '</li>'
            );
          })
          .join('');
      }
    }

    if (this.leaderboardSinsEl) {
      if (!this.leaderboardState.sins.length) {
        this.leaderboardSinsEl.innerHTML = '<li class="leaderboard-empty">No crimes logged yet today.</li>';
      } else {
        var maxSin = Math.max(1, Number(this.leaderboardState.sins[0].count) || 1);
        this.leaderboardSinsEl.innerHTML = this.leaderboardState.sins
          .map(function (entry, idx) {
            var countNum = Math.max(0, Math.floor(Number(entry.count) || 0));
            var pct = Math.min(100, Math.max(12, Math.round((countNum / maxSin) * 100)));
            return (
              '<li class="leaderboard-row sin-row">' +
              '  <div class="sin-row-top">' +
              '    <span class="lb-rank">#' + (idx + 1) + '</span>' +
              '    <span class="lb-name" title="' + ns.escapeHtml(entry.name) + '">' + ns.escapeHtml(entry.name) + '</span>' +
              '    <span class="lb-count">&times;' + countNum + '</span>' +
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
    if (!this.store || !this.store.getDailyLeaderboard) return Promise.resolve();
    return this.store
      .getDailyLeaderboard()
      .then(function (data) { self.renderLeaderboard(data); })
      .catch(function () {});
  };

  VaultController.prototype.setTab = function (tabName) {
    var self = this;
    this.activeTab = tabName === 'ward' ? 'ward' : tabName === 'weekly' ? 'weekly' : 'leaderboard';
    var isBoard = this.activeTab === 'leaderboard';
    var isWeekly = this.activeTab === 'weekly';
    var isWard = this.activeTab === 'ward';

    if (this.tabLeaderboard) {
      this.tabLeaderboard.classList.toggle('active', isBoard);
      this.tabLeaderboard.setAttribute('aria-selected', String(isBoard));
    }
    if (this.tabWeekly) {
      this.tabWeekly.classList.toggle('active', isWeekly);
      this.tabWeekly.setAttribute('aria-selected', String(isWeekly));
    }
    if (this.tabWard) {
      this.tabWard.classList.toggle('active', isWard);
      this.tabWard.setAttribute('aria-selected', String(isWard));
    }
    if (this.panelLeaderboard) this.panelLeaderboard.classList.toggle('hidden', !isBoard);
    if (this.panelWeekly) this.panelWeekly.classList.toggle('hidden', !isWeekly);
    if (this.panelWard) this.panelWard.classList.toggle('hidden', !isWard);

    if (this.focusTimerId) {
      clearTimeout(this.focusTimerId);
      this.focusTimerId = null;
    }

    if (isBoard) {
      this.registrySearchSeq += 1;
      this.stopRegistryTick();
      this.renderLeaderboard();
      this.refreshLeaderboard();
    } else if (isWeekly) {
      this.registrySearchSeq += 1;
      this.stopRegistryTick();
    } else {
      if (this.registryLastQuery) {
        this.renderRegistryResult(this.registryLastQuery, { skipRateLimit: true });
      } else if (this.registryResultEl) {
        this.registryResultEl.innerHTML = '';
      }
      this.focusTimerId = setTimeout(function () {
        self.focusTimerId = null;
        if (self.isOpen() && self.activeTab === 'ward' && self.registryInput) self.registryInput.focus();
      }, 60);
    }
  };

  VaultController.prototype.stopRegistryTick = function () {
    if (this.registryTickId) {
      clearInterval(this.registryTickId);
      this.registryTickId = null;
    }
  };

  VaultController.prototype.renderRegistryFeedback = function (message, tone) {
    if (!this.registryResultEl) return;
    this.registryResultEl.innerHTML =
      '<p class="registry-feedback ' + ns.escapeHtml(tone || 'error') + '">' + ns.escapeHtml(message) + '</p>';
  };

  VaultController.prototype.renderRegistryResult = function (query, opts) {
    var self = this;
    this.stopRegistryTick();
    var seq = ++this.registrySearchSeq;

    if (!this.shield || !this.registryResultEl) return;

    this.shield
      .lookup(query, opts)
      .then(function (lookupRes) {
        if (seq !== self.registrySearchSeq || !self.isOpen() || self.activeTab !== 'ward') return;

        if (!lookupRes.ok) {
          self.renderRegistryFeedback(lookupRes.message, lookupRes.reason === 'rate_limited' ? 'warn' : 'error');
          ns.utils.shakeElement(self.registryInputWrap);
          if (self.registryInput) self.registryInput.focus();
          return;
        }

        var result = lookupRes.status;
        var id = result.id;
        var rec = result.record;
        var tagTip = id.hasTag
          ? ''
          : '<p class="registry-tip">Include the <code>#TAG</code> &mdash; the Sanctum matches exact Riot IDs only.</p>';

        if (result.status === 'unknown') {
          self.registryResultEl.innerHTML =
            '<div class="registry-card status-unknown">' +
            '  <div class="registry-card-top">' +
            '    <span class="registry-name">' + ns.escapeHtml(id.display) + '</span>' +
            '    <span class="status-chip vulnerable">Exposed &middot; Vulnerable</span>' +
            '  </div>' +
            '  <p class="registry-empty">The Black Mist holds no active ward for this Riot ID. Their soul walks unwarded.</p>' +
            tagTip +
            '</div>';
          return;
        }

        var shielded = result.status === 'shielded';
        var isKalistaWard = Boolean(shielded && (rec.shieldType === 'kalista' || rec.protectedBy === 'kalista'));
        var ritualMeta = rec.lastRitual ? ns.getRitualMeta(rec.lastRitual) : null;
        var recRegion = ns.getRegion ? ns.getRegion(rec.region) : null;
        var lastClaimedLabel =
          isKalistaWard && (!rec.reapCount || rec.reapCount === 0)
            ? 'Prevented'
            : ns.utils.formatRelativeTime(rec.reapedAt);
        var statusCardClass = isKalistaWard ? 'status-shielded status-kalista' : shielded ? 'status-shielded' : 'status-vulnerable';
        var statusChipHtml = isKalistaWard
          ? '<span class="status-chip kalista-ward">Reaping prevented by Kalista</span>'
          : shielded
            ? '<span class="status-chip shielded">Warded &middot; Shield Active</span>'
            : '<span class="status-chip vulnerable">Exposed &middot; Vulnerable</span>';
        var countdownPrefix = isKalistaWard ? 'Kalista\u2019s 12h Fate\u2019s Call fades in ' : 'Ward fades in ';

        self.registryResultEl.innerHTML =
          '<div class="registry-card ' + statusCardClass + '">' +
          '  <div class="registry-card-top">' +
          '    <div class="registry-name-group"><span class="registry-name">' + ns.escapeHtml(rec.riotId) + '</span></div>' +
          statusChipHtml +
          '  </div>' +
          (shielded
            ? '  <div class="registry-countdown">' + countdownPrefix + '<strong data-registry-countdown>' +
              (ns.formatCountdown ? ns.formatCountdown(result.remainingMs) : '') + '</strong></div>'
            : '') +
          '  <dl class="registry-stats">' +
          '    <div><dt>Last Warded</dt><dd>' + ns.escapeHtml(lastClaimedLabel) + '</dd></div>' +
          '    <div><dt>Last Ritual</dt><dd>' + ns.escapeHtml(ritualMeta ? ritualMeta.shortLabel : '\u2014') + '</dd></div>' +
          '    <div><dt>Realm</dt><dd>' + ns.escapeHtml(recRegion ? recRegion.label : '\u2014') + '</dd></div>' +
          '  </dl>' +
          (shielded
            ? ''
            : '  <div class="registry-actions"><button type="button" class="mini-btn accent" data-registry-load>Bind to Altar</button></div>') +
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
          var countdownEl = self.registryResultEl.querySelector('[data-registry-countdown]');
          self.registryTickId = setInterval(function () {
            if (!self.isOpen() || self.activeTab !== 'ward') {
              self.stopRegistryTick();
              return;
            }
            var rem = Math.max(0, shieldUntil - Date.now());
            if (rem <= 0) {
              self.renderRegistryResult(query, { skipRateLimit: true });
              return;
            }
            if (typeof document !== 'undefined' && document.hidden) return;
            if (countdownEl && ns.formatCountdown) countdownEl.textContent = ns.formatCountdown(rem);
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
