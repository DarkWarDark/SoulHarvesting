(function (ns) {
  'use strict';

  var SESSION_STORAGE_KEY = 'soul_harvester_account_session_v2';
  var LEGACY_LOCAL_ACCOUNTS_KEY = 'soul_harvester_local_accounts_v1';

  var DISCORD_ICON_SVG =
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
    '<path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>' +
    '</svg>';

  var AUTH_NOTICE_MESSAGES = {
    discord_signed_in: 'Signed in with Discord.',
    discord_created: 'Welcome to the Sanctum! Your Discord account is ready.',
  };

  var AUTH_ERROR_MESSAGES = {
    discord_unconfigured: 'Discord login is not configured on this deployment yet.',
    discord_cancelled: 'Discord sign-in was cancelled.',
    discord_invalid_state: 'Discord sign-in expired or failed verification. Please try again.',
    discord_expired_state: 'Discord sign-in timed out. Please try again.',
    discord_token_failed: 'Could not complete Discord sign-in right now. Please try again.',
    discord_profile_failed: 'Could not read your Discord profile. Please try again.',
  };

  function consumeAuthRedirectBanner() {
    if (typeof window === 'undefined' || !window.location || !window.location.search) return null;
    try {
      var params = new URLSearchParams(window.location.search);
      var notice = params.get('auth_notice');
      var error = params.get('auth_error');
      if (!notice && !error) return null;
      params.delete('auth_notice');
      params.delete('auth_error');
      if (window.history && typeof window.history.replaceState === 'function') {
        var qs = params.toString();
        var nextUrl = window.location.pathname + (qs ? '?' + qs : '') + (window.location.hash || '');
        window.history.replaceState(null, '', nextUrl);
      }
      if (error) {
        return { tone: 'error', text: AUTH_ERROR_MESSAGES[error] || 'Discord authentication failed.' };
      }
      return { tone: 'success', text: AUTH_NOTICE_MESSAGES[notice] || 'Discord authentication complete.' };
    } catch (_err) {
      return null;
    }
  }

  function getInitials(name) {
    var clean = String(name || '').trim();
    if (!clean) return '?';
    var parts = clean.split(/[\s_-]+/).filter(Boolean);
    return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : clean.slice(0, 2).toUpperCase();
  }

  function countHarvestedSouls(events) {
    if (!Array.isArray(events)) return 0;
    return events.reduce(function (sum, ev) {
      if (!ev) return sum;
      var bonus = Number(ev.bonusSouls);
      if (bonus >= 1 && bonus <= 6) return sum + Math.floor(bonus);
      return sum + (ev.ritualId === 'karthus_requiem' ? 3 : 1);
    }, 0);
  }

  function normalizeUser(raw) {
    if (!raw || !raw.username || !raw.discordId) return null;
    var username = String(raw.username).trim();
    var usernameKey = String(raw.usernameKey || username).trim().toLowerCase();
    var achievements = raw.achievements && typeof raw.achievements === 'object' ? Object.assign({}, raw.achievements) : {};
    var stats = raw.stats && typeof raw.stats === 'object' ? Object.assign({}, raw.stats) : {};
    var bonuses = ns.computeAchievementBonuses
      ? ns.computeAchievementBonuses(achievements, stats)
      : raw.bonuses && typeof raw.bonuses === 'object'
        ? Object.assign({}, raw.bonuses)
        : { rareChanceBonus: 0, shieldReductionMs: 0, hourlyLimitBonus: 0, viegoEchoBonus: 0, twinHarvestChance: 0, ironCladReceipt: false, compendium: {} };
    return {
      username: username,
      usernameKey: usernameKey,
      createdAt: raw.createdAt || Date.now(),
      boundRiotId: raw.boundRiotId || null,
      boundKey: raw.boundKey || null,
      boundRegion: raw.boundRegion || null,
      riotVerified: Boolean(raw.riotVerified),
      discordId: String(raw.discordId),
      discordUsername: raw.discordUsername || null,
      discordAvatar: raw.discordAvatar || null,
      achievements: achievements,
      rewardedAchievements: Array.isArray(raw.rewardedAchievements) ? raw.rewardedAchievements.slice() : [],
      stats: raw.stats && typeof raw.stats === 'object' ? Object.assign({}, raw.stats) : {},
      discoveredChampions: Array.isArray(raw.discoveredChampions)
        ? raw.discoveredChampions.slice()
        : raw.discoveredChampions && typeof raw.discoveredChampions === 'object'
          ? Object.assign({}, raw.discoveredChampions)
          : {},
      bonuses: bonuses,
      shop: ns.normalizeShopState ? ns.normalizeShopState(raw.shop) : raw.shop || null,
      dailyContract: raw.dailyContract || null,
      key: raw.boundKey || null,
      riotId: raw.boundRiotId || null,
      region: raw.boundRegion || null,
    };
  }

  function ProfileController(options) {
    var opts = options || {};
    this.store = opts.store;
    this.callbacks = opts;
    this.authEndpoint = '/api/auth';
    this.riotVerifyEndpoint = '/api/riot/verify';
    this.backdrop = document.getElementById('profile-backdrop');
    this.body = document.getElementById('profile-modal-body');
    this.closeBtn = document.getElementById('close-profile-btn');
    this.navBtn = document.getElementById('open-profile-btn');
    this.navLabel = document.getElementById('profile-nav-label');
    this.navBadge = document.getElementById('profile-nav-badge');
    this.signInBonusHint = document.getElementById('profile-signin-bonus');
    this.compendiumBackdrop = document.getElementById('compendium-backdrop');
    this.compendiumBody = document.getElementById('compendium-modal-body');
    this.compendiumSubtitle = document.getElementById('compendium-modal-subtitle');
    this.compendiumCloseBtn = document.getElementById('close-compendium-btn');
    this.compendiumNavBtn = document.getElementById('open-compendium-btn');
    this.compendiumNavLabel = document.getElementById('compendium-nav-label');

    // Clean up any legacy local password accounts from previous builds
    ns.utils.storage.remove(LEGACY_LOCAL_ACCOUNTS_KEY);
    this.profile = normalizeUser(ns.utils.storage.getJson(SESSION_STORAGE_KEY, null));
    if (!this.profile) ns.utils.storage.remove(SESSION_STORAGE_KEY);

    this.activeTab = 'alerts';
    this.loading = false;
    this.submitting = false;
    this.historySeq = 0;
    this.authScope = 'local';
    this.discordEnabled = false;
    this.riotEnabled = false;
    this.riotPending = null;
    this.riotBusy = false;
    this.riotNotice = null;
    this.authBanner = consumeAuthRedirectBanner();
    this.history = { incoming: [], outgoing: [], scope: 'local' };

    var self = this;
    this.modal = ns.utils.bindModal({
      backdrop: this.backdrop,
      closeBtn: this.closeBtn,
    });

    this.compendiumModal = ns.utils.bindModal({
      backdrop: this.compendiumBackdrop,
      closeBtn: this.compendiumCloseBtn,
    });

    if (this.navBtn) this.navBtn.addEventListener('click', function () { self.open(); });
    if (this.compendiumNavBtn) this.compendiumNavBtn.addEventListener('click', function () { self.openCompendium(); });

    if (this.compendiumBody) {
      this.compendiumBody.addEventListener('click', function (e) {
        var signInBtn = e.target.closest ? e.target.closest('#compendium-signin-btn') : null;
        if (signInBtn) {
          self.closeCompendium();
          self.open();
        }
      });
    }

    // Single delegated listener on modal body prevents listener rebinding on every re-render
    if (this.body) {
      this.body.addEventListener('click', function (e) {
        var signOutBtn = e.target.closest ? e.target.closest('#profile-signout-btn') : null;
        if (signOutBtn) { self.signOut(); return; }

        var revokeBtn = e.target.closest ? e.target.closest('#profile-revoke-sessions-btn') : null;
        if (revokeBtn) { self.revokeAllSessions(revokeBtn); return; }

        var tributeBtn = e.target.closest ? e.target.closest('#profile-tribute-btn') : null;
        if (tributeBtn) {
          self.close();
          if (typeof ns.openTributeModal === 'function') ns.openTributeModal();
          return;
        }

        var riotConfirmBtn = e.target.closest ? e.target.closest('#riot-verify-confirm-btn') : null;
        if (riotConfirmBtn) { self.confirmRiotBind(); return; }

        var riotCancelBtn = e.target.closest ? e.target.closest('#riot-verify-cancel-btn') : null;
        if (riotCancelBtn) { self.cancelRiotBind(); return; }

        var riotUnbindBtn = e.target.closest ? e.target.closest('#riot-unbind-btn') : null;
        if (riotUnbindBtn) { self.unbindRiotId(); return; }

        var tabBtn = e.target.closest ? e.target.closest('[data-tab]') : null;
        if (tabBtn) {
          var nextTab = tabBtn.getAttribute('data-tab');
          if (!nextTab || nextTab === self.activeTab) return;
          self.activeTab = nextTab;
          var panel = self.body ? self.body.querySelector('.profile-tab-panel') : null;
          if (panel) {
            var tabs = self.body.querySelectorAll('.profile-tab[data-tab]');
            for (var t = 0; t < tabs.length; t++) {
              var isAct = tabs[t].getAttribute('data-tab') === nextTab;
              if (tabs[t].classList) tabs[t].classList.toggle('active', isAct);
              tabs[t].setAttribute('aria-selected', String(isAct));
            }
            panel.innerHTML = self.renderTabContent();
          } else {
            self.renderSignedInView();
          }
          return;
        }
        var shopLink = e.target.closest ? e.target.closest('[data-open-shop]') : null;
        if (shopLink) {
          self.close();
          if (ns.shop && typeof ns.shop.open === 'function') ns.shop.open();
          return;
        }
        var reapBtn = e.target.closest ? e.target.closest('[data-reap-again]') : null;
        if (reapBtn) {
          self.triggerBindTarget(reapBtn.getAttribute('data-reap-again'), reapBtn.getAttribute('data-region'));
        }
      });
      this.body.addEventListener('submit', function (e) {
        var form = e.target;
        if (form && form.id === 'riot-bind-form') {
          e.preventDefault();
          var idInput = form.querySelector('#riot-bind-id-input');
          var regSelect = form.querySelector('#riot-bind-region-select');
          self.startRiotBind(idInput ? idInput.value : '', regSelect ? regSelect.value : 'euw');
        }
      });
    }

    this.syncNavButton();
    var pendingBanner = this.authBanner;
    this.restoreSession().then(function () {
      if (pendingBanner && !self.isOpen()) self.open();
    });
  }

  ProfileController.prototype.saveProfile = function (user, meta) {
    this.profile = normalizeUser(user);
    if (this.profile) ns.utils.storage.setJson(SESSION_STORAGE_KEY, this.profile);
    else ns.utils.storage.remove(SESSION_STORAGE_KEY);
    this.syncNavButton();
    if (this.callbacks.onProfileChange) this.callbacks.onProfileChange(this.profile, meta || null);
  };

  ProfileController.prototype.restoreSession = function () {
    var self = this;
    if (!ns.utils.canUseRemoteHttp()) {
      this.authScope = 'local';
      if (this.profile) {
        this.backfillLocalAchievementEssence();
        this.refreshHistory();
      }
      return Promise.resolve(this.profile);
    }

    return ns.utils
      .fetchJsonWithTimeout(this.authEndpoint, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' }, 5000)
      .then(function (res) {
        if (!res.ok) throw new Error('Auth unavailable');
        var data = res.data;
        self.authScope = data && data.scope === 'global' ? 'global' : 'local';
        self.discordEnabled = Boolean(data && data.discordEnabled);
        self.riotEnabled = Boolean(data && data.riotEnabled);
        if (data && data.authenticated && data.user) {
          self.saveProfile(data.user, {
            retroactiveEssenceGained: Number(data.retroactiveEssenceGained) || 0,
            fromRestoreSession: true,
          });
          self.refreshHistory();
        } else if (self.authScope === 'global') {
          self.saveProfile(null, { fromRestoreSession: true });
        }
        if (self.isOpen()) self.render();
        return self.profile;
      })
      .catch(function () {
        if (self.profile) self.refreshHistory();
        return self.profile;
      });
  };

  ProfileController.prototype.getProfile = function () { return this.profile; };
  ProfileController.prototype.isSignedIn = function () { return Boolean(this.profile); };
  ProfileController.prototype.isRemoteSession = function () {
    return Boolean(
      this.profile &&
      this.authScope === 'global' &&
      ns.utils &&
      typeof ns.utils.canUseRemoteHttp === 'function' &&
      ns.utils.canUseRemoteHttp()
    );
  };
  ProfileController.prototype.getTotalHarvestedSouls = function () {
    if (!this.profile) return null;
    var historySouls = countHarvestedSouls(this.history && this.history.outgoing);
    var statLifetimeSouls =
      this.profile.stats &&
      typeof this.profile.stats.lifetimeSouls === 'number' &&
      Number.isFinite(this.profile.stats.lifetimeSouls)
        ? Math.max(0, Math.floor(this.profile.stats.lifetimeSouls))
        : 0;
    return Math.max(statLifetimeSouls, historySouls);
  };
  ProfileController.prototype.isOpen = function () { return this.modal.isOpen(); };
  ProfileController.prototype.isCompendiumOpen = function () { return this.compendiumModal.isOpen(); };

  ProfileController.prototype.openCompendium = function () {
    this.renderCompendiumModal();
    this.compendiumModal.open();
  };

  ProfileController.prototype.closeCompendium = function () {
    this.compendiumModal.close();
  };

  ProfileController.prototype.isCompendiumChampionUnlocked = function (ch) {
    if (!ch) return false;
    if (ns.isChampionDiscovered && ns.isChampionDiscovered(ch.id, this.profile)) {
      return true;
    }
    if (ch.id === 'fiddlesticks' && ns.isFiddlesticksLocalUnlocked && ns.isFiddlesticksLocalUnlocked()) {
      return true;
    }
    if (ch.id === 'senna' && ns.shop && typeof ns.shop.isSennaUnlocked === 'function' && ns.shop.isSennaUnlocked()) {
      return true;
    }
    var p = this.profile;
    if (!p) return false;
    if (ch.id === 'senna' && (p.unlockedSenna || (p.shop && p.shop.unlockedSenna))) {
      return true;
    }
    return Boolean(
      (ch.achievementId && p.achievements && p.achievements[ch.achievementId]) ||
      (ch.statFlag && p.stats && p.stats[ch.statFlag]) ||
      (p.bonuses && p.bonuses.compendium && p.bonuses.compendium[ch.id])
    );
  };

  ProfileController.prototype.getCompendiumProgress = function () {
    var champs = Array.isArray(ns.COMPENDIUM_CHAMPIONS) ? ns.COMPENDIUM_CHAMPIONS : [];
    var unlocked = 0;
    for (var i = 0; i < champs.length; i++) {
      if (this.isCompendiumChampionUnlocked(champs[i])) unlocked++;
    }
    return { unlocked: unlocked, total: champs.length };
  };

  ProfileController.prototype.getMergedAchievements = function () {
    var map = Object.assign({}, (this.profile && this.profile.achievements) || {});
    if (ns.isHarbingerLocalUnlocked && ns.isHarbingerLocalUnlocked() && !map.harbinger_0333) {
      map.harbinger_0333 = Date.now();
    }
    if (
      this.profile &&
      (this.profile.unlockedSenna || (this.profile.shop && this.profile.shop.unlockedSenna)) &&
      !map.sentinel_redeemer
    ) {
      map.sentinel_redeemer = Date.now();
    }
    return map;
  };

  ProfileController.prototype.handleFiddlesticksLocalUnlock = function (showToast) {
    if (this.profile && !(this.profile.achievements && this.profile.achievements.harbinger_0333)) {
      this.unlockAchievement('harbinger_0333');
      return;
    }
    this.syncNavButton();
    if (this.isOpen()) this.render();
    if (showToast) this.showAchievementToast('harbinger_0333');
  };

  ProfileController.prototype.syncNavButton = function () {
    var comp = this.getCompendiumProgress();
    if (this.compendiumNavLabel) {
      this.compendiumNavLabel.textContent = 'Compendium (' + comp.unlocked + '/' + comp.total + ')';
    }
    if (this.isCompendiumOpen()) this.renderCompendiumModal();

    if (!this.navBtn || !this.navLabel) return;
    if (!this.profile) {
      this.navBtn.classList.remove('signed-in');
      this.navLabel.textContent = 'Sign In';
      this.navBtn.title = 'Sign in with Discord';
      if (this.signInBonusHint) this.signInBonusHint.classList.remove('hidden');
      if (this.navBadge) {
        this.navBadge.classList.add('hidden');
        this.navBadge.textContent = '';
      }
      return;
    }

    this.navBtn.classList.add('signed-in');
    this.navLabel.textContent = this.profile.username;
    this.navBtn.title = 'Signed in as ' + this.profile.username + ' \u2014 open Sanctum Account';
    if (this.signInBonusHint) this.signInBonusHint.classList.add('hidden');

    if (this.navBadge) {
      var incomingCount = this.profile.boundKey ? this.history.incoming.length : 0;
      if (incomingCount > 0) {
        this.navBadge.textContent = String(incomingCount > 99 ? '99+' : incomingCount);
        this.navBadge.classList.remove('hidden');
        this.navBadge.title = 'Your bound soul has been claimed ' + incomingCount + (incomingCount === 1 ? ' time' : ' times');
      } else {
        this.navBadge.classList.add('hidden');
        this.navBadge.textContent = '';
      }
    }
  };

  ProfileController.prototype.refreshHistory = function () {
    var self = this;
    if (!this.profile || !this.store) {
      this.history = { incoming: [], outgoing: [], scope: 'local' };
      this.loading = false;
      this.syncNavButton();
      return Promise.resolve(this.history);
    }

    var seq = ++this.historySeq;
    var accountKey = this.profile.usernameKey;
    var boundKey = this.profile.boundKey || '';
    this.loading = true;
    if (this.isOpen()) this.render();

    return this.store
      .getReapHistory({ accountKey: accountKey, boundKey: boundKey })
      .then(function (data) {
        if (seq !== self.historySeq || !self.profile || self.profile.usernameKey !== accountKey) return data;
        self.loading = false;
        self.history = {
          incoming: boundKey && Array.isArray(data.incoming) ? data.incoming : [],
          outgoing: Array.isArray(data.outgoing) ? data.outgoing : [],
          scope: data.scope || 'local',
        };
        self.syncNavButton();
        if (self.callbacks.onSoulsChange) self.callbacks.onSoulsChange(self.getTotalHarvestedSouls());
        if (self.isOpen()) self.render();
        return self.history;
      })
      .catch(function () {
        if (seq === self.historySeq) {
          self.loading = false;
          if (self.isOpen()) self.render();
        }
        return self.history;
      });
  };

  ProfileController.prototype.recordLocalHarvest = function (eventPayload) {
    if (!this.store || !eventPayload) return;
    var p = this.profile;
    var event = this.store.recordLocalReapEvent
      ? this.store.recordLocalReapEvent(
          Object.assign({}, eventPayload, { accountKey: p ? p.usernameKey : null })
        )
      : eventPayload;
    if (p && event) {
      var list = Array.isArray(this.history.outgoing) ? this.history.outgoing.slice() : [];
      list.unshift(event);
      this.history = {
        incoming: this.history.incoming || [],
        outgoing: list,
        scope: 'global',
      };
      this.syncNavButton();
      if (this.callbacks.onSoulsChange) this.callbacks.onSoulsChange(this.getTotalHarvestedSouls());
      if (this.isOpen()) this.render();
    }
  };

  ProfileController.prototype.recordHarvest = function (payload) {
    var self = this;
    if (!this.store || !payload) return Promise.resolve();
    var p = this.profile;
    return this.store
      .recordReapEvent({
        accountKey: p ? p.usernameKey : null,
        targetKey: payload.targetKey,
        targetRiotId: payload.targetRiotId,
        targetRegion: payload.targetRegion || null,
        ritualId: payload.ritualId || 'lantern',
        crime: payload.crime || '',
        bonusSouls: payload.bonusSouls || (payload.ritualId === 'karthus_requiem' ? 3 : 1),
        timestamp: payload.timestamp || Date.now(),
      })
      .then(function () {
        if (self.profile) return self.refreshHistory();
      });
  };

  ProfileController.prototype.showAchievementToast = function (achievementId) {
    if (typeof document === 'undefined' || !document.body) return;
    var meta = ns.getAchievementMeta ? ns.getAchievementMeta(achievementId) : null;
    if (!meta) return;

    var host = document.getElementById('achievement-toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'achievement-toast-host';
      host.className = 'achievement-toast-host';
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }

    if (ns.audio && typeof ns.audio.playAchievementUnlock === 'function') {
      ns.audio.playAchievementUnlock(meta.tier);
    }

    var essenceReward =
      ns.getAchievementEssenceReward ? ns.getAchievementEssenceReward(meta.id) : 0;
    var baseReward = meta.bonusLabel || meta.reward || '';
    var rewardText = essenceReward > 0
      ? (baseReward ? baseReward + ' \u00B7 +' + essenceReward + ' Mist Essence' : '+' + essenceReward + ' Mist Essence')
      : baseReward;

    var toast = document.createElement('div');
    toast.className = 'achievement-toast tier-' + meta.tier;
    toast.innerHTML =
      '<div class="achievement-toast-head">' +
      '  <span class="achievement-tier-badge tier-' + ns.escapeHtml(meta.tier) + '">' + ns.escapeHtml(meta.tierLabel) + '</span>' +
      '  <span class="achievement-toast-eyebrow">ACHIEVEMENT UNLOCKED</span>' +
      '</div>' +
      '<strong class="achievement-toast-title">' + ns.escapeHtml(meta.name) + '</strong>' +
      '<span class="achievement-toast-reward">' + ns.escapeHtml(rewardText) + '</span>';
    host.appendChild(toast);

    setTimeout(function () {
      toast.classList.add('toast-out');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 320);
    }, 5200);
  };

  ProfileController.prototype.backfillLocalAchievementEssence = function () {
    if (ns.utils && typeof ns.utils.canUseRemoteHttp === 'function' && ns.utils.canUseRemoteHttp()) return 0;
    if (!this.profile || !ns.getAchievementEssenceReward || !ns.shop || typeof ns.shop.giveEssence !== 'function') return 0;
    var achMap = this.profile.achievements && typeof this.profile.achievements === 'object' ? this.profile.achievements : {};
    var rewarded = Array.isArray(this.profile.rewardedAchievements) ? this.profile.rewardedAchievements.slice() : [];
    var seen = {};
    for (var i = 0; i < rewarded.length; i++) seen[rewarded[i]] = true;
    var gained = 0;
    var ids = Object.keys(achMap);
    for (var j = 0; j < ids.length; j++) {
      var id = ids[j];
      if (!seen[id] && achMap[id]) {
        seen[id] = true;
        rewarded.push(id);
        gained += ns.getAchievementEssenceReward(id) || 0;
      }
    }
    if (gained > 0 || rewarded.length !== (Array.isArray(this.profile.rewardedAchievements) ? this.profile.rewardedAchievements.length : 0)) {
      var nextUser = Object.assign({}, this.profile, { rewardedAchievements: rewarded });
      this.saveProfile(nextUser);
      if (gained > 0) ns.shop.giveEssence(gained);
    }
    return gained;
  };

  ProfileController.prototype.handleUnlockedAchievements = function (ids, updatedBonuses, updatedStats) {
    if (!this.profile) return;
    var list = Array.isArray(ids) ? ids : [];
    var nextAchievements = Object.assign({}, this.profile.achievements || {});
    var added = [];
    var now = Date.now();
    for (var i = 0; i < list.length; i++) {
      var id = list[i];
      if (!id || nextAchievements[id]) continue;
      nextAchievements[id] = now;
      added.push(id);
    }
    if (!added.length && !updatedStats && !updatedBonuses) return;

    var nextStats =
      updatedStats && typeof updatedStats === 'object'
        ? Object.assign({}, this.profile.stats || {}, updatedStats)
        : this.profile.stats || {};
    var nextRewarded = Array.isArray(this.profile.rewardedAchievements) ? this.profile.rewardedAchievements.slice() : [];
    var rewardedSeen = {};
    for (var r = 0; r < nextRewarded.length; r++) rewardedSeen[nextRewarded[r]] = true;
    var localAchEssence = 0;
    if (this.authScope !== 'global' && added.length && typeof ns.getAchievementEssenceReward === 'function') {
      for (var k = 0; k < added.length; k++) {
        if (!rewardedSeen[added[k]]) {
          rewardedSeen[added[k]] = true;
          nextRewarded.push(added[k]);
          localAchEssence += ns.getAchievementEssenceReward(added[k]) || 0;
        }
      }
    }

    var nextUser = Object.assign({}, this.profile, {
      achievements: nextAchievements,
      rewardedAchievements: nextRewarded,
      stats: nextStats,
      bonuses:
        updatedBonuses && typeof updatedBonuses === 'object'
          ? updatedBonuses
          : ns.computeAchievementBonuses
            ? ns.computeAchievementBonuses(nextAchievements, nextStats)
            : this.profile.bonuses,
    });
    this.saveProfile(nextUser);
    if (localAchEssence > 0 && ns.shop && typeof ns.shop.giveEssence === 'function') {
      ns.shop.giveEssence(localAchEssence);
    }
    if (this.isOpen()) this.render();
    for (var j = 0; j < added.length; j++) this.showAchievementToast(added[j]);
  };

  ProfileController.prototype.unlockAchievement = function (achievementId) {
    if (!this.profile || !achievementId) return Promise.resolve(false);
    if (this.profile.achievements && this.profile.achievements[achievementId]) return Promise.resolve(false);
    var self = this;

    if (!ns.utils.canUseRemoteHttp() || this.authScope !== 'global') {
      this.handleUnlockedAchievements([achievementId]);
      return Promise.resolve(true);
    }

    return ns.utils
      .fetchJsonWithTimeout(
        '/api/achievements',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ id: achievementId }),
          cache: 'no-store',
        },
        5000
      )
      .then(function (res) {
        if (!res.ok || !res.data || !res.data.user) return false;
        self.saveProfile(res.data.user);
        if (res.data.shop && ns.shop && typeof ns.shop.syncFromServer === 'function') {
          ns.shop.syncFromServer(res.data.shop);
        }
        if (self.isOpen()) self.render();
        var newly = Array.isArray(res.data.newlyUnlocked) ? res.data.newlyUnlocked : [];
        for (var i = 0; i < newly.length; i++) self.showAchievementToast(newly[i]);
        return newly.length > 0;
      })
      .catch(function () {
        return false;
      });
  };

  ProfileController.prototype.revokeAllSessions = function (btn) {
    if (this.submitting || !this.profile) return;
    if (!ns.utils.canUseRemoteHttp() || this.authScope !== 'global') {
      this.authBanner = { tone: 'error', text: 'Session management requires a live Sanctum connection.' };
      this.render();
      return;
    }
    var self = this;
    this.submitting = true;
    if (btn) btn.disabled = true;

    ns.utils
      .fetchJsonWithTimeout(
        this.authEndpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ action: 'revoke_sessions' }),
          cache: 'no-store',
        },
        6000
      )
      .then(function (res) {
        self.submitting = false;
        if (res.ok && res.data && res.data.user) {
          self.authBanner = { tone: 'success', text: 'Signed out all other devices. Only this session remains active.' };
          self.saveProfile(res.data.user);
          self.render();
          return;
        }
        self.authBanner = { tone: 'error', text: (res.data && res.data.message) || 'Could not revoke sessions.' };
        self.render();
      })
      .catch(function () {
        self.submitting = false;
        self.authBanner = { tone: 'error', text: 'Could not reach the Sanctum right now.' };
        self.render();
      });
  };

  ProfileController.prototype.signOut = function () {
    var self = this;
    this.authBanner = null;
    var finish = function () {
      self.saveProfile(null);
      self.history = { incoming: [], outgoing: [], scope: 'local' };
      self.render();
    };
    if (!ns.utils.canUseRemoteHttp()) {
      finish();
      return;
    }
    ns.utils
      .fetchJsonWithTimeout(
        this.authEndpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ action: 'logout' }),
          cache: 'no-store',
        },
        4000
      )
      .catch(function () {})
      .then(finish);
  };

  ProfileController.prototype.fetchRiotPendingState = function () {
    var self = this;
    if (!this.profile || this.profile.boundRiotId || this.authScope !== 'global' || !ns.utils.canUseRemoteHttp()) {
      return Promise.resolve(null);
    }
    return ns.utils
      .fetchJsonWithTimeout(this.riotVerifyEndpoint, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' }, 5000)
      .then(function (res) {
        if (!res.ok || !res.data) return null;
        if (typeof res.data.riotEnabled === 'boolean') self.riotEnabled = res.data.riotEnabled;
        self.riotPending = res.data.pending || null;
        if (self.isOpen()) self.render();
        return self.riotPending;
      })
      .catch(function () { return null; });
  };

  ProfileController.prototype.startRiotBind = function (rawRiotId, rawRegion) {
    if (this.riotBusy || !this.profile) return;
    var riotId = String(rawRiotId || '').trim();
    var region = String(rawRegion || 'euw').trim().toLowerCase();
    if (!riotId || riotId.indexOf('#') <= 0) {
      this.riotNotice = { tone: 'error', text: 'Enter your full Riot ID with #TAG (e.g. Yasuo#EUW).' };
      this.render();
      return;
    }
    if (!ns.utils.canUseRemoteHttp() || this.authScope !== 'global') {
      this.riotNotice = { tone: 'error', text: 'Riot API verification requires a live Sanctum connection.' };
      this.render();
      return;
    }

    var self = this;
    this.riotBusy = true;
    this.riotNotice = null;
    this.render();

    ns.utils
      .fetchJsonWithTimeout(
        this.riotVerifyEndpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ action: 'start', riotId: riotId, region: region }),
          cache: 'no-store',
        },
        8000
      )
      .then(function (res) {
        self.riotBusy = false;
        if (res.ok && res.data && res.data.pending) {
          self.riotPending = res.data.pending;
          self.riotNotice = { tone: 'success', text: 'Account found! Equip the starter icon below in your League client, then click Verify Icon.' };
        } else {
          self.riotNotice = { tone: 'error', text: (res.data && res.data.message) || 'Could not look up that Riot ID.' };
        }
        self.render();
      })
      .catch(function () {
        self.riotBusy = false;
        self.riotNotice = { tone: 'error', text: 'Could not reach the Sanctum Riot verifier right now.' };
        self.render();
      });
  };

  ProfileController.prototype.confirmRiotBind = function () {
    if (this.riotBusy || !this.profile || !this.riotPending) return;
    var self = this;
    this.riotBusy = true;
    this.riotNotice = null;
    this.render();

    ns.utils
      .fetchJsonWithTimeout(
        this.riotVerifyEndpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ action: 'confirm' }),
          cache: 'no-store',
        },
        8000
      )
      .then(function (res) {
        self.riotBusy = false;
        if (res.ok && res.data && res.data.user) {
          self.riotPending = null;
          var bonusText = res.data.essenceGained > 0 ? ' (+' + res.data.essenceGained + ' Mist Essence)' : '';
          self.riotNotice = { tone: 'success', text: 'Riot ID verified! Private anonymous Soul Alerts are now active.' + bonusText };
          self.saveProfile(res.data.user);
          if (res.data.shop && ns.shop && typeof ns.shop.syncFromServer === 'function') {
            ns.shop.syncFromServer(res.data.shop);
          }
          self.refreshHistory();
          self.render();
          return;
        }
        if (res.status === 410) self.riotPending = null;
        self.riotNotice = { tone: 'error', text: (res.data && res.data.message) || 'Profile icon did not match yet.' };
        self.render();
      })
      .catch(function () {
        self.riotBusy = false;
        self.riotNotice = { tone: 'error', text: 'Could not verify your icon right now. Try again.' };
        self.render();
      });
  };

  ProfileController.prototype.cancelRiotBind = function () {
    if (this.riotBusy) return;
    var self = this;
    this.riotPending = null;
    this.riotNotice = null;
    this.render();
    if (ns.utils.canUseRemoteHttp() && this.authScope === 'global') {
      ns.utils
        .fetchJsonWithTimeout(
          this.riotVerifyEndpoint,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ action: 'cancel' }),
            cache: 'no-store',
          },
          4000
        )
        .catch(function () {});
    }
  };

  ProfileController.prototype.unbindRiotId = function () {
    if (this.riotBusy || !this.profile || !this.profile.boundRiotId) return;
    if (!ns.utils.canUseRemoteHttp() || this.authScope !== 'global') {
      this.riotNotice = { tone: 'error', text: 'Unbinding requires a live Sanctum connection.' };
      this.render();
      return;
    }
    var self = this;
    this.riotBusy = true;
    this.riotNotice = null;
    this.render();

    ns.utils
      .fetchJsonWithTimeout(
        this.riotVerifyEndpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ action: 'unbind' }),
          cache: 'no-store',
        },
        6000
      )
      .then(function (res) {
        self.riotBusy = false;
        if (res.ok && res.data && res.data.user) {
          self.riotPending = null;
          self.riotNotice = { tone: 'success', text: 'Riot ID unbound from your Sanctum account.' };
          self.saveProfile(res.data.user);
          self.refreshHistory();
          self.render();
          return;
        }
        self.riotNotice = { tone: 'error', text: (res.data && res.data.message) || 'Could not unbind Riot ID.' };
        self.render();
      })
      .catch(function () {
        self.riotBusy = false;
        self.riotNotice = { tone: 'error', text: 'Could not reach the Sanctum right now.' };
        self.render();
      });
  };

  ProfileController.prototype.open = function () {
    var self = this;
    this.render();
    if (this.profile) {
      this.refreshHistory();
      if (!this.profile.boundRiotId) this.fetchRiotPendingState();
    }
    this.modal.open(function () {
      if (self.closeBtn && typeof self.closeBtn.focus === 'function') self.closeBtn.focus();
    });
  };

  ProfileController.prototype.close = function () {
    this.modal.close();
  };

  ProfileController.prototype.triggerBindTarget = function (riotId, region) {
    this.close();
    if (this.callbacks.onReapTarget) {
      this.callbacks.onReapTarget({ riotId: riotId, region: region || null, offense: '' });
    }
  };

  ProfileController.prototype.renderEventItem = function (ev, isOutgoing) {
    var ritual = ns.getRitualMeta(ev.ritualId);
    var regionMeta = ns.getRegion ? ns.getRegion(ev.targetRegion) : null;
    var soulsAdded = isOutgoing ? Number(ev.bonusSouls) || (ev.ritualId === 'karthus_requiem' ? 3 : 1) : 1;
    return (
      '<div class="profile-event-item" style="--item-accent:' + ns.escapeHtml(ritual.accent) + '">' +
      '  <div class="profile-event-top">' +
      '    <div class="profile-event-who">' +
      '      <span class="ledger-name">' + (isOutgoing ? ns.escapeHtml(ev.targetRiotId) : 'Your soul was sealed') + '</span>' +
      (regionMeta ? '<span class="region-tag">' + ns.escapeHtml(regionMeta.label) + '</span>' : '') +
      (isOutgoing && soulsAdded > 1 ? '<span class="region-tag">+' + soulsAdded + ' Souls</span>' : '') +
      '    </div>' +
      '    <span class="time-ago">' + ns.utils.formatRelativeTime(ev.timestamp) + '</span>' +
      '  </div>' +
      '  <div class="ledger-meta">' +
      '    <span class="ritual-pill">' + ns.escapeHtml(ritual.shortLabel) + '</span>' +
      (ev.crime
        ? '<span class="offense-note">&ldquo;' + ns.escapeHtml(ev.crime) + '&rdquo;</span>'
        : '<span class="muted">' + (isOutgoing ? 'No message logged' : 'An anonymous warden claimed your soul') + '</span>') +
      '  </div>' +
      (isOutgoing
        ? '<div class="ledger-actions"><button type="button" class="mini-btn accent" data-reap-again="' +
          ns.escapeHtml(ev.targetRiotId) + '" data-region="' + ns.escapeHtml(ev.targetRegion || '') + '"><span>Bind to Altar</span></button></div>'
        : '') +
      '</div>'
    );
  };

  ProfileController.prototype.renderTabContent = function () {
    var self = this;
    var p = this.profile;
    var incoming = this.history.incoming;
    var outgoing = this.history.outgoing;

    if (this.loading && incoming.length === 0 && outgoing.length === 0) {
      return '<div class="profile-empty"><p>Consulting the Black Mist&hellip;</p></div>';
    }

    if (this.activeTab === 'achievements') {
      var TIER_ORDER = { bronze: 0, silver: 1, gold: 2, mythic: 3 };
      var list = (Array.isArray(ns.ACHIEVEMENTS) ? ns.ACHIEVEMENTS.slice() : []).sort(function (a, b) {
        var ta = TIER_ORDER[a.tier] !== undefined ? TIER_ORDER[a.tier] : 99;
        var tb = TIER_ORDER[b.tier] !== undefined ? TIER_ORDER[b.tier] : 99;
        return ta - tb;
      });
      var unlockedMap = this.getMergedAchievements();
      var stats = p.stats || {};
      var bonuses = ns.computeAchievementBonuses
        ? ns.computeAchievementBonuses(unlockedMap, stats)
        : p.bonuses || {};
      var activePerks = [];
      if (bonuses.rareChanceBonus > 0) {
        activePerks.push('+' + (bonuses.rareChanceBonus * 100).toFixed(1) + '% Rare Chance');
      }
      if (bonuses.shieldReductionMs > 0) {
        var shieldMins = Math.round(60 - bonuses.shieldReductionMs / 60000);
        activePerks.push(shieldMins + 'm Soul Shield');
      }
      if (bonuses.hourlyLimitBonus > 0) {
        activePerks.push((14 + bonuses.hourlyLimitBonus) + '/hr Reap Cap');
      }
      if (bonuses.viegoEchoBonus > 0) {
        activePerks.push(Math.round((0.1 + bonuses.viegoEchoBonus) * 100) + '% Ruined Echo');
      }
      if (bonuses.twinHarvestChance > 0) {
        activePerks.push(Math.round(bonuses.twinHarvestChance * 100) + '% Crit (Twin Harvest)');
      }
      if (bonuses.ironCladReceipt) {
        activePerks.push('Iron-Clad Receipt');
      }

      var perksHtml = activePerks.length
        ? '<div class="active-bonuses-bar"><span class="bonuses-label">Active Bonuses</span><div class="bonuses-chips">' +
          activePerks.map(function (b) { return '<span class="bonus-chip">' + ns.escapeHtml(b) + '</span>'; }).join('') +
          '</div></div>'
        : '<div class="active-bonuses-bar is-empty"><span class="bonuses-label">Active Bonuses</span><span class="muted">Unlock achievements below to earn permanent Sanctum perks.</span></div>';

      var cardsHtml = list.map(function (ach) {
        var isUnlocked = Boolean(unlockedMap[ach.id]);
        var isHiddenSecret = Boolean(ach.secret && !isUnlocked);
        var secretTag = ach.secret ? '<span class="achievement-secret-pill">SECRET</span>' : '';
        var displayName = isHiddenSecret ? '?????' : ach.name;
        var displayReq = isHiddenSecret ? '?????' : ach.requirement;
        var displayReward = isHiddenSecret ? '?????' : ach.reward;
        var progressNote = '';
        if (!isUnlocked && ach.id === 'iron_revenant' && typeof stats.mordeWindowSouls === 'number') {
          progressNote = ' <span class="achievement-progress-pill">' + Math.min(10, stats.mordeWindowSouls) + '/10</span>';
        } else if (!isUnlocked && ach.id === 'relentless_harvester' && typeof stats.dailySouls === 'number') {
          progressNote = ' <span class="achievement-progress-pill">' + Math.min(100, stats.dailySouls) + '/100 today</span>';
        } else if (!isUnlocked && ach.id === 'twin_harvest' && typeof stats.lifetimeSouls === 'number') {
          progressNote = ' <span class="achievement-progress-pill">' + Math.min(500, stats.lifetimeSouls) + '/500</span>';
        } else if (!isUnlocked && ach.id === 'streak_7_days' && typeof stats.dailyStreak === 'number') {
          progressNote = ' <span class="achievement-progress-pill">' + Math.min(7, stats.dailyStreak) + '/7 days</span>';
        } else if (!isUnlocked && ach.id === 'streak_30_days' && typeof stats.dailyStreak === 'number') {
          progressNote = ' <span class="achievement-progress-pill">' + Math.min(30, stats.dailyStreak) + '/30 days</span>';
        } else if (!isUnlocked && ach.id === 'chain_apprentice') {
          var rc = stats.ritualCounts && typeof stats.ritualCounts === 'object' ? stats.ritualCounts : {};
          var doneRituals = ['lantern', 'shatter', 'iron_curse', 'perma_mute'].filter(function (k) {
            return (Number(rc[k]) || 0) >= 3;
          }).length;
          progressNote = ' <span class="achievement-progress-pill">' + doneRituals + '/4 rituals</span>';
        } else if (!isUnlocked && ach.id === 'world_reaper') {
          var regCount = Array.isArray(stats.regionsHarvested) ? stats.regionsHarvested.length : 0;
          var totalRegs = Array.isArray(ns.REGIONS) ? ns.REGIONS.length : 11;
          progressNote = ' <span class="achievement-progress-pill">' + Math.min(totalRegs, regCount) + '/' + totalRegs + ' regions</span>';
        } else if (!isUnlocked && ach.id === 'thrice_arsenal' && ns.shop && typeof ns.shop.getState === 'function') {
          var shopState = ns.shop.getState();
          var eqLen = shopState && Array.isArray(shopState.equippedItems) ? shopState.equippedItems.length : 0;
          progressNote = ' <span class="achievement-progress-pill">' + Math.min(3, eqLen) + '/3 slots</span>';
        }
        var reqHtml = ns.escapeHtml(displayReq);
        if (!isHiddenSecret) {
          reqHtml = reqHtml.replace(
            /\bthe shop\b/i,
            '<button type="button" class="achievement-shop-link" data-open-shop="1">$&</button>'
          );
        }
        return (
          '<div class="achievement-card tier-' + ns.escapeHtml(ach.tier) + (isUnlocked ? ' is-unlocked' : ' is-locked') + '">' +
          '  <div class="achievement-card-top">' +
          '    <div class="achievement-title-row">' +
          '      <span class="achievement-tier-badge tier-' + ns.escapeHtml(ach.tier) + '">' + ns.escapeHtml(ach.tierLabel) + '</span>' +
          secretTag +
          '      <strong class="achievement-name">' + ns.escapeHtml(displayName) + '</strong>' +
          '    </div>' +
          '    <span class="status-chip ' + (isUnlocked ? 'vulnerable' : 'soon') + '">' + (isUnlocked ? 'Unlocked' : 'Locked') + '</span>' +
          '  </div>' +
          '  <p class="achievement-req">' + reqHtml + progressNote + '</p>' +
          (displayReward
            ? '  <div class="achievement-reward"><strong>Reward:</strong> ' + ns.escapeHtml(displayReward) + '</div>'
            : '') +
          '</div>'
        );
      }).join('');

      var allBadges = Array.isArray(ns.PROFILE_BADGES) ? ns.PROFILE_BADGES : [];
      var compProgress = this.getCompendiumProgress();
      var badgesShowcaseHtml = allBadges.length
        ? '<div class="profile-badges-showcase">' +
          '  <span class="bonuses-label">Profile Badges</span>' +
          '  <div class="profile-badges-grid">' +
          allBadges
            .map(function (b) {
              var hasBadge = typeof b.check === 'function' && b.check(p, unlockedMap, compProgress);
              var hideSecret = Boolean(b.secret && !hasBadge);
              var label = hideSecret ? '?????' : b.label;
              var desc = hideSecret ? 'Secret badge \u2014 discover how to unlock.' : b.description;
              return (
                '<span class="profile-badge-pill badge-' +
                ns.escapeHtml(b.style || 'riot') +
                (hasBadge ? ' is-earned' : ' is-locked') +
                '" title="' +
                ns.escapeHtml(desc) +
                '">' +
                (hasBadge ? b.iconSvg : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>') +
                '<span>' +
                ns.escapeHtml(label) +
                '</span></span>'
              );
            })
            .join('') +
          '  </div>' +
          '</div>'
        : '';

      return perksHtml + badgesShowcaseHtml + '<div class="achievement-list">' + cardsHtml + '</div>';
    }

    if (this.activeTab === 'stats') {
      return this.renderStatsTab();
    }

    if (this.activeTab === 'security') {
      return (
        '<div class="security-panel">' +
        '  <div class="riot-bind-card discord-bind-card is-bound security-revoke-card">' +
        '    <div class="riot-bind-info">' +
        '      <span class="riot-bind-eyebrow discord-eyebrow">DISCORD IDENTITY</span>' +
        '      <strong>@' + ns.escapeHtml(p.discordUsername || p.username) + '</strong>' +
        '      <span class="riot-bind-note">Authenticated via Discord OAuth2 (identify scope only). No passwords are stored by the Sanctum.</span>' +
        '    </div>' +
        '    <span class="status-chip discord-chip">Verified</span>' +
        '  </div>' +
        '  <div class="riot-bind-card security-revoke-card">' +
        '    <div class="riot-bind-info">' +
        '      <span class="riot-bind-eyebrow">ACTIVE SESSIONS</span>' +
        '      <strong>Sign Out All Other Devices</strong>' +
        '      <span class="riot-bind-note">Invalidates every other browser session while keeping this device signed in.</span>' +
        '    </div>' +
        '    <button type="button" id="profile-revoke-sessions-btn" class="mini-btn">Revoke Others</button>' +
        '  </div>' +
        '  <div class="riot-bind-card security-revoke-card">' +
        '    <div class="riot-bind-info">' +
        '      <span class="riot-bind-eyebrow">SUPPORT THE SANCTUM</span>' +
        '      <strong>Feed the Lantern</strong>' +
        '      <span class="riot-bind-note">Optional Ko-fi tip to help cover hosting, rituals, and future updates.</span>' +
        '    </div>' +
        '    <button type="button" id="profile-tribute-btn" class="mini-btn">Feed the Lantern</button>' +
        '  </div>' +
        '</div>'
      );
    }

    if (this.activeTab === 'alerts') {
      if (!p.boundRiotId) {
        return (
          '<div class="profile-empty">' +
          '  <p>No League account bound yet.</p>' +
          '  <span>Verify your Riot ID above to receive private, anonymous Soul Alerts whenever someone seals your soul in the lantern.</span>' +
          '</div>'
        );
      }
      if (incoming.length === 0) {
        return (
          '<div class="profile-empty">' +
          '  <p>Your soul walks untouched.</p>' +
          '  <span>No one has sealed <strong>' + ns.escapeHtml(p.boundRiotId) + '</strong> yet. Alerts here stay strictly anonymous &mdash; reapers are never named.</span>' +
          '</div>'
        );
      }
      return '<div class="profile-event-list">' + incoming.map(function (ev) { return self.renderEventItem(ev, false); }).join('') + '</div>';
    }

    if (outgoing.length === 0) {
      return (
        '<div class="profile-empty">' +
        '  <p>No souls claimed under this account yet.</p>' +
        '  <span>Harvest a soul on the altar while signed in and your rituals will appear here and count toward the Daily Leaderboard.</span>' +
        '</div>'
      );
    }
    return '<div class="profile-event-list">' + outgoing.map(function (ev) { return self.renderEventItem(ev, true); }).join('') + '</div>';
  };

  ProfileController.prototype.renderAuthBanner = function () {
    if (!this.authBanner || !this.authBanner.text) return '';
    var cls = this.authBanner.tone === 'error' ? 'form-feedback error auth-banner' : 'form-feedback success auth-banner';
    return '<p class="' + cls + '" role="status">' + ns.escapeHtml(this.authBanner.text) + '</p>';
  };

  ProfileController.prototype.renderSignInView = function () {
    var ctaHtml = this.discordEnabled
      ? '<a href="/api/auth/discord" class="discord-auth-btn">' + DISCORD_ICON_SVG + '<span>Continue with Discord</span></a>'
      : '<p class="form-feedback warn auth-banner" role="status">Discord sign-in is unavailable in offline preview or until Discord OAuth secrets are configured on Cloudflare Pages.</p>';

    this.body.innerHTML =
      '<div class="profile-signin-card">' +
      '  <div class="profile-signin-hero">' +
      '    <div class="profile-sigil-orb" aria-hidden="true">' +
      '      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>' +
      '    </div>' +
      '    <h4>Sign In with Discord</h4>' +
      '    <p>One-click passwordless sign-in to unlock permanent Sanctum achievements, bonuses, Compendium entries, and Daily Leaderboard tracking.</p>' +
      '  </div>' +
      this.renderAuthBanner() +
      '  <div class="discord-oauth-block">' + ctaHtml + '</div>' +
      '  <ul class="profile-perks">' +
      '    <li><strong>Bonus Mist Essence:</strong> Get <strong>+5 Mist Essence</strong> on Discord sign-in, <strong>+5 Mist Essence</strong> when you verify your Riot ID, plus <strong>+1 / +2 / +3 / +5</strong> for every Bronze, Silver, Gold, or Mythic achievement unlocked.</li>' +
      '    <li><strong>Achievements &amp; Bonuses:</strong> Increase your hourly reap count, more champion encounter chances and other hidden bonuses.</li>'  +
      '    <li><strong>Shadow Isles Compendium:</strong> Unlock champion dossiers as you witness rare Kalista and Karthus encounters.</li>' +
      '    <li><strong>Zero Passwords:</strong> Uses Discord <code>identify</code> scope only &mdash; no email, no servers, and no passwords to forget.</li>' +
      '  </ul>' +
      '</div>';
  };

  ProfileController.prototype.renderRiotBindCard = function (p) {
    var noticeHtml =
      this.riotNotice && this.riotNotice.text
        ? '<p class="form-feedback ' +
          (this.riotNotice.tone === 'error' ? 'error' : 'success') +
          ' riot-bind-feedback" role="status">' +
          ns.escapeHtml(this.riotNotice.text) +
          '</p>'
        : '';

    if (p.boundRiotId) {
      var regionMeta = p.boundRegion && ns.getRegion ? ns.getRegion(p.boundRegion) : null;
      return (
        '<div class="riot-bind-card is-bound">' +
        '  <div class="riot-bind-info">' +
        '    <span class="riot-bind-eyebrow">VERIFIED RIOT ID</span>' +
        '    <strong>' +
        ns.escapeHtml(p.boundRiotId) +
        (regionMeta ? ' <span class="region-tag">' + ns.escapeHtml(regionMeta.label) + '</span>' : '') +
        '    </strong>' +
        '    <span class="riot-bind-note">Private anonymous Soul Alerts are active for this account.</span>' +
        noticeHtml +
        '  </div>' +
        '  <div class="riot-bind-actions">' +
        '    <span class="status-chip shielded">Verified</span>' +
        '    <button type="button" id="riot-unbind-btn" class="mini-btn"' + (this.riotBusy ? ' disabled' : '') + '>Unbind</button>' +
        '  </div>' +
        '</div>'
      );
    }

    if (this.riotPending) {
      var pend = this.riotPending;
      var pendRegion = pend.region ? String(pend.region).toUpperCase() : '';
      return (
        '<div class="riot-bind-card riot-bind-card-column is-pending">' +
        '  <div class="riot-bind-info">' +
        '    <span class="riot-bind-eyebrow">VERIFY RIOT ID OWNERSHIP</span>' +
        '    <strong>' + ns.escapeHtml(pend.riotId) + (pendRegion ? ' [' + ns.escapeHtml(pendRegion) + ']' : '') + '</strong>' +
        '    <div class="riot-challenge-row">' +
        '      <img src="' + ns.escapeHtml(pend.iconUrl) + '" alt="Starter icon #' + ns.escapeHtml(pend.targetIconId) + '" class="riot-challenge-icon" width="44" height="44" />' +
        '      <span class="riot-bind-note">Equip starter Profile Icon <strong>#' + ns.escapeHtml(pend.targetIconId) + '</strong> in your League client, wait a few seconds, then click <strong>Verify Icon</strong>. You can switch back right after.</span>' +
        '    </div>' +
        noticeHtml +
        '  </div>' +
        '  <div class="riot-bind-actions">' +
        '    <button type="button" id="riot-verify-confirm-btn" class="mini-btn accent"' + (this.riotBusy ? ' disabled' : '') + '>' + (this.riotBusy ? 'Checking\u2026' : 'Verify Icon') + '</button>' +
        '    <button type="button" id="riot-verify-cancel-btn" class="mini-btn"' + (this.riotBusy ? ' disabled' : '') + '>Cancel</button>' +
        '  </div>' +
        '</div>'
      );
    }

    if (!this.riotEnabled && this.authScope === 'global') {
      return (
        '<div class="riot-bind-card">' +
        '  <div class="riot-bind-info">' +
        '    <span class="riot-bind-eyebrow">LEAGUE ACCOUNT BINDING</span>' +
        '    <strong>Bind Riot ID via Riot API</strong>' +
        '    <span class="riot-bind-note">Add your <code>RIOT_API_KEY</code> secret on Cloudflare Pages to enable Riot ID verification for private anonymous Soul Alerts.</span>' +
        '  </div>' +
        '  <span class="status-chip soon">Awaiting Key</span>' +
        '</div>'
      );
    }

    var regions = Array.isArray(ns.REGIONS) ? ns.REGIONS : [{ id: 'euw', label: 'EUW' }];
    var defaultReg = p.boundRegion || ns.DEFAULT_REGION || 'euw';
    var optionsHtml = regions
      .map(function (r) {
        return '<option value="' + ns.escapeHtml(r.id) + '"' + (r.id === defaultReg ? ' selected' : '') + '>' + ns.escapeHtml(r.label) + '</option>';
      })
      .join('');

    return (
      '<div class="riot-bind-card riot-bind-card-column">' +
      '  <div class="riot-bind-info">' +
      '    <div class="riot-bind-eyebrow-row">' +
      '      <span class="riot-bind-eyebrow">LEAGUE ACCOUNT BINDING</span>' +
      '      <span class="riot-bind-bonus-pill">+5 Mist Essence</span>' +
      '    </div>' +
      '    <strong>Verify Riot ID for Anonymous Soul Alerts</strong>' +
      '    <span class="riot-bind-note">Prove ownership with a quick League profile icon check so you receive private alerts whenever someone seals your soul (reapers stay anonymous).</span>' +
      '  </div>' +
      '  <form id="riot-bind-form" class="riot-bind-form" novalidate>' +
      '    <input type="text" id="riot-bind-id-input" class="riot-bind-input" placeholder="GameName#TAG" maxlength="44" autocomplete="off" spellcheck="false" required />' +
      '    <select id="riot-bind-region-select" class="riot-bind-select" aria-label="League region">' + optionsHtml + '</select>' +
      '    <button type="submit" class="mini-btn accent"' + (this.riotBusy ? ' disabled' : '') + '>' + (this.riotBusy ? 'Checking\u2026' : 'Verify') + '</button>' +
      '  </form>' +
      noticeHtml +
      '</div>'
    );
  };

  ProfileController.prototype.renderSignedInView = function () {
    var p = this.profile;
    var totalHarvestedSouls = this.getTotalHarvestedSouls() || 0;
    var rank = ns.getReaperRank ? ns.getReaperRank(totalHarvestedSouls) : { title: 'Soul Reaper', tier: 'warden' };
    var incomingCount = p.boundKey ? this.history.incoming.length : 0;

    var riotBindCard = this.renderRiotBindCard(p);

    var avatarHtml = p.discordAvatar
      ? '<img src="' + ns.escapeHtml(p.discordAvatar) + '" alt="" class="profile-avatar-img" loading="lazy" />'
      : ns.escapeHtml(getInitials(p.username));

    var unlockedMap = this.getMergedAchievements();
    var unlockedCount = Object.keys(unlockedMap).length;
    var totalAch = Array.isArray(ns.ACHIEVEMENTS) ? ns.ACHIEVEMENTS.length : 3;
    var earnedBadges =
      typeof ns.getEarnedProfileBadges === 'function'
        ? ns.getEarnedProfileBadges(p, unlockedMap, this.getCompendiumProgress())
        : [];
    var earnedBadgesHtml = earnedBadges
      .map(function (b) {
        return (
          '<span class="profile-badge-pill badge-' +
          ns.escapeHtml(b.style || 'riot') +
          ' is-earned" title="' +
          ns.escapeHtml(b.description || b.label) +
          '">' +
          b.iconSvg +
          '<span>' +
          ns.escapeHtml(b.label) +
          '</span></span>'
        );
      })
      .join('');

    this.body.innerHTML =
      this.renderAuthBanner() +
      '<div class="profile-identity-banner">' +
      '  <div class="profile-id-left">' +
      '    <div class="profile-avatar" aria-hidden="true">' + avatarHtml + '</div>' +
      '    <div><div class="profile-id-row"><strong class="profile-riot-id">' + ns.escapeHtml(p.username) + '</strong></div><div class="profile-badges-row"><span class="reaper-rank-badge tier-' + ns.escapeHtml(rank.tier) + '">' + ns.escapeHtml(rank.title) + '</span><span class="reaper-rank-badge tier-discord">Discord</span>' + earnedBadgesHtml + '</div></div>' +
      '  </div>' +
      '  <div class="profile-id-actions"><button type="button" id="profile-signout-btn" class="mini-btn" title="Sign out of your Sanctum account">Sign Out</button></div>' +
      '</div>' +
      riotBindCard +
      '<div class="profile-stats-grid profile-stats-two">' +
      '  <div class="profile-stat-card"><span class="stat-label">Souls Harvested</span><strong class="stat-val">' + totalHarvestedSouls + '</strong></div>' +
      '  <div class="profile-stat-card"><span class="stat-label">Achievements</span><strong class="stat-val">' + unlockedCount + '/' + totalAch + '</strong></div>' +
      '</div>' +
      '<div class="profile-tabs" role="tablist">' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'alerts' ? ' active' : '') + '" data-tab="alerts" aria-selected="' + (this.activeTab === 'alerts') + '"><span>Alerts</span><span class="tab-count">' + incomingCount + '</span></button>' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'outgoing' ? ' active' : '') + '" data-tab="outgoing" aria-selected="' + (this.activeTab === 'outgoing') + '"><span>Harvests</span><span class="tab-count">' + totalHarvestedSouls + '</span></button>' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'stats' ? ' active' : '') + '" data-tab="stats" aria-selected="' + (this.activeTab === 'stats') + '"><span>Stats</span></button>' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'achievements' ? ' active' : '') + '" data-tab="achievements" aria-selected="' + (this.activeTab === 'achievements') + '"><span>Achievements</span><span class="tab-count">' + unlockedCount + '/' + totalAch + '</span></button>' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'security' ? ' active' : '') + '" data-tab="security" aria-selected="' + (this.activeTab === 'security') + '"><span>Options</span></button>' +
      '</div>' +
      '<div class="profile-tab-panel">' + this.renderTabContent() + '</div>';
  };

  ProfileController.prototype.refreshStatsTab = function () {
    if (!this.isOpen() || this.activeTab !== 'stats' || !this.body) return;
    var panel = this.body.querySelector('.profile-tab-panel');
    if (panel) panel.innerHTML = this.renderStatsTab();
  };

  ProfileController.prototype.renderStatsTab = function () {
    var p = this.profile;
    var unlockedMap = this.getMergedAchievements();
    var stats = p && p.stats ? p.stats : {};
    var shopState = (ns.shop && typeof ns.shop.getState === 'function') ? ns.shop.getState() : (p && p.shop);
    var combined = ns.computeCombinedPlayerStats
      ? ns.computeCombinedPlayerStats(unlockedMap, stats, shopState, Date.now())
      : null;
    if (!combined) {
      return '<div class="profile-empty"><p>Unable to compute Sanctum stats right now.</p></div>';
    }

    var SOURCE_LABELS = {
      base: 'Base',
      achievement: 'Achievement',
      upgrade: 'Upgrade',
      item: 'Item',
      relic: 'Relic',
      secret: 'Secret',
    };

    function renderRows(rows) {
      return rows.map(function (r) {
        var src = r.source || 'base';
        return (
          '<div class="profile-stat-row">' +
          '  <span class="stat-row-left">' +
          '    <span class="stat-source-tag src-' + ns.escapeHtml(src) + '">' + ns.escapeHtml(SOURCE_LABELS[src] || src) + '</span>' +
          '    <span class="stat-row-label">' + ns.escapeHtml(r.label) + '</span>' +
          '  </span>' +
          '  <strong class="profile-stat-val">' + ns.escapeHtml(r.value !== undefined ? r.value : r.detail) + '</strong>' +
          '</div>'
        );
      }).join('');
    }

    var rareSub = combined.rareChance.sunderedOpenerReady
      ? 'Next reap: ' + (combined.rareChance.nextReapTotal * 100).toFixed(1) + '% (2\u00D7 Opener)'
      : (combined.rareChance.isSurge ? 'Surge active' : 'Base 2.0%') + ' (+' + (combined.rareChance.bonus * 100).toFixed(1) + '%)';

    var critSub = combined.critChance.sunderedOpenerReady
      ? '1st hourly reap: Guaranteed Crit'
      : 'Twin Harvest \u00B7 2\u00D7 cap';

    var wispBaseRows = [
      { label: 'Spawn Interval', value: combined.wisps.respawnRangeLabel, source: 'base' },
      { label: 'Flight Time', value: combined.wisps.lifetimeRangeLabel, source: 'base' },
      { label: 'Wisps per Spawn', value: String(combined.wisps.wispsPerSpawn || 1), source: 'base' },
      { label: 'Catches per Trial', value: String(combined.wisps.requiredCatches), source: 'base' },
    ];

    var html =
      '<div class="profile-stats-panel">' +
      '  <div class="profile-buffs-summary">' +
      '    <div class="profile-buff-tile">' +
      '      <span class="buff-tile-label">Hourly Reap Cap</span>' +
      '      <strong class="buff-tile-value">' + combined.hourlyLimit.total + '/hr</strong>' +
      '      <span class="buff-tile-sub">Base ' + combined.hourlyLimit.base + ' (+' + combined.hourlyLimit.bonus + ')</span>' +
      '    </div>' +
      '    <div class="profile-buff-tile">' +
      '      <span class="buff-tile-label">Rare Chance</span>' +
      '      <strong class="buff-tile-value">' + (combined.rareChance.total * 100).toFixed(1) + '%</strong>' +
      '      <span class="buff-tile-sub">' + ns.escapeHtml(rareSub) + '</span>' +
      '    </div>' +
      '    <div class="profile-buff-tile">' +
      '      <span class="buff-tile-label">Crit Chance</span>' +
      '      <strong class="buff-tile-value">' + (combined.critChance.total * 100).toFixed(1) + '%</strong>' +
      '      <span class="buff-tile-sub">' + ns.escapeHtml(critSub) + '</span>' +
      '    </div>' +
      '    <div class="profile-buff-tile">' +
      '      <span class="buff-tile-label">Soul Shield</span>' +
      '      <strong class="buff-tile-value">' + combined.soulShield.totalMin + 'm</strong>' +
      '      <span class="buff-tile-sub">' + (combined.soulShield.reductionMin > 0 ? 'Base 60m (-' + combined.soulShield.reductionMin + 'm)' : 'Base duration') + '</span>' +
      '    </div>' +
      '  </div>' +
      '  <section class="profile-stats-section">' +
      '    <div class="profile-stats-section-head"><span>Rare Encounter Chance</span><strong>' + (combined.rareChance.total * 100).toFixed(1) + '%</strong></div>' +
      '    <p class="profile-stats-section-sub">Odds of triggering a rare Shadow Isles champion encounter on each valid harvest.</p>' +
      '    <div class="profile-stat-rows">' + renderRows(combined.rareChance.sources) + '</div>' +
      '  </section>' +
      '  <section class="profile-stats-section">' +
      '    <div class="profile-stats-section-head"><span>Crit (Twin Harvest)</span><strong>' + (combined.critChance.total * 100).toFixed(1) + '%</strong></div>' +
      '    <p class="profile-stats-section-sub">Chance to double both souls and Mist Essence earned on a harvest (strictly capped at 2\u00D7).</p>' +
      '    <div class="profile-stat-rows">' +
      (combined.critChance.sources.length
        ? renderRows(combined.critChance.sources)
        : '<div class="profile-stat-row is-muted"><span class="stat-row-label">No Crit bonuses active yet.</span></div>') +
      '    </div>' +
      '  </section>' +
      '  <section class="profile-stats-section">' +
      '    <div class="profile-stats-section-head"><span>Hourly Quota &amp; Soul Shield</span><strong>' + combined.hourlyLimit.total + '/hr \u00B7 ' + combined.soulShield.totalMin + 'm</strong></div>' +
      '    <p class="profile-stats-section-sub">How many souls you can harvest per clock hour, and how long a target stays shielded.</p>' +
      '    <div class="profile-stat-rows">' + renderRows(combined.hourlyLimit.sources.concat(combined.soulShield.sources)) + '</div>' +
      '  </section>' +
      '  <section class="profile-stats-section">' +
      '    <div class="profile-stats-section-head"><span>Wisp Trials</span><strong>' + ns.escapeHtml(combined.wisps.respawnRangeLabel) + ' \u00B7 ' + (combined.wisps.wispsPerSpawn || 1) + ' Wisp' + ((combined.wisps.wispsPerSpawn || 1) > 1 ? 's' : '') + '</strong></div>' +
      '    <p class="profile-stats-section-sub">Drifting Wisps appear periodically. Catch them to earn bonus souls, Mist Essence, and buffs.</p>' +
      '    <div class="profile-stat-rows">' + renderRows(wispBaseRows.concat(combined.wisps.sources)) + '</div>' +
      '  </section>' +
      '  <section class="profile-stats-section">' +
      '    <div class="profile-stats-section-head"><span>Active Item &amp; Account Passives</span><strong>' + combined.activePassives.length + '</strong></div>' +
      '    <p class="profile-stats-section-sub">Stack counters, timers, and special perks currently active on your build.</p>' +
      '    <div class="profile-stat-rows">' +
      (combined.activePassives.length
        ? renderRows(combined.activePassives)
        : '<div class="profile-stat-row is-muted"><span class="stat-row-label">No equipped passives yet.</span> <button type="button" class="achievement-shop-link" data-open-shop="1">Open Shop</button></div>') +
      '    </div>' +
      '  </section>' +
      '</div>';

    return html;
  };

  ProfileController.prototype.setShopState = function (shopState) {
    if (!this.profile) return;
    this.profile.shop = ns.normalizeShopState ? ns.normalizeShopState(shopState) : shopState;
    if (ns.utils && ns.utils.storage && typeof ns.utils.storage.setJson === 'function') {
      ns.utils.storage.setJson(SESSION_STORAGE_KEY, this.profile);
    }
    this.refreshStatsTab();
  };

  ProfileController.prototype.renderCompendiumModal = function () {
    if (!this.compendiumBody) return;
    var p = this.profile;
    var champs = Array.isArray(ns.COMPENDIUM_CHAMPIONS) ? ns.COMPENDIUM_CHAMPIONS : [];
    var progress = this.getCompendiumProgress();

      if (this.compendiumSubtitle) {
          this.compendiumSubtitle.textContent = p
              ? progress.unlocked + ' of ' + progress.total + ' Shadow Isles champions discovered'
              : '';
          this.compendiumSubtitle.classList.toggle('hidden', !p);
      }

    var guestBanner = p
      ? ''
      : '<div class="compendium-guest-banner">' +
        '  <span>Sign in with Discord to permanently save your discovered champions.</span>' +
        '  <button type="button" id="compendium-signin-btn" class="mini-btn">Sign In</button>' +
        '</div>';

    var self = this;
    var champCards = champs.map(function (ch) {
      var isUnlocked = self.isCompendiumChampionUnlocked(ch);
      var reqMeta = ns.getAchievementMeta ? ns.getAchievementMeta(ch.achievementId) : null;
      var unlockText = ch.unlockHint || (reqMeta ? 'Unlock ' + reqMeta.name : 'Unlock the corresponding achievement');
      var sennaEncountered = ch.id === 'senna' && isUnlocked && Boolean((p && p.stats && p.stats.sennaWitnessed) || (ns.isChampionDiscovered && ns.isChampionDiscovered('senna', null)));
      return (
        '<article class="compendium-card' + (isUnlocked ? ' is-unlocked' : ' is-locked') + '" data-champ-id="' + ns.escapeHtml(ch.id) + '" style="--champ-accent:' + ns.escapeHtml(ch.accent) + '">' +
        '  <div class="compendium-art-wrap" aria-hidden="true">' +
        '    <img src="' + ns.escapeHtml(ch.image) + '" alt="" class="compendium-art" loading="lazy" />' +
        '  </div>' +
        '  <div class="compendium-info">' +
        '    <div class="compendium-head">' +
        '      <div><strong>' + (isUnlocked ? ns.escapeHtml(ch.name) : '???') + '</strong><span class="compendium-title">' + (isUnlocked ? ns.escapeHtml(ch.title) : 'Unseen Shadow Isles Entity') + '</span></div>' +
        '      <div class="compendium-badges">' +
        (sennaEncountered ? '<span class="compendium-absolution-badge">Absolution</span>' : '') +
        '        <span class="status-chip ' + (isUnlocked ? 'vulnerable' : 'soon') + '">' + (isUnlocked ? 'Discovered' : 'Locked') + '</span>' +
        '      </div>' +
        '    </div>' +
        (isUnlocked
          ? '<p class="compendium-lore">' + ns.escapeHtml(ch.lore) + '</p><p class="compendium-mechanic"><strong>' + ns.escapeHtml(ch.encounterName) + ':</strong> ' + ns.escapeHtml(ch.mechanic) + '</p>'
          : '<p class="compendium-lore"><strong>' + ns.escapeHtml(unlockText) + '</strong> to reveal this champion\u2019s Sanctum dossier.</p>') +
        '  </div>' +
        '</article>'
      );
    }).join('');

    var soonCard =
      '<article class="compendium-card is-locked is-coming-soon">' +
      '  <div class="compendium-art-wrap compendium-soon-art" aria-hidden="true">' +
      '    <span>?</span>' +
      '  </div>' +
      '  <div class="compendium-info">' +
      '    <div class="compendium-head">' +
      '      <div><strong>More Entities Emerging</strong><span class="compendium-title">Upcoming Shadow Isles Encounters</span></div>' +
      '      <div class="compendium-badges"><span class="status-chip soon">Coming Soon</span></div>' +
      '    </div>' +
      '    <p class="compendium-mechanic">New rare champion encounters, bosses, and secret Shop unlocks are being forged in the Black Mist.</p>' +
      '  </div>' +
      '</article>';

    this.compendiumBody.innerHTML = guestBanner + '<div class="compendium-grid">' + champCards + soonCard + '</div>';
  };

  ProfileController.prototype.render = function () {
    if (!this.body) return;
    if (!this.profile) this.renderSignInView();
    else this.renderSignedInView();
  };

  ns.ProfileController = ProfileController;
})((window.SoulHarvester = window.SoulHarvester || {}));
