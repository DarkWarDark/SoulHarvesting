(function (ns) {
  'use strict';

  var SESSION_STORAGE_KEY = 'soul_harvester_account_session_v2';
  var LOCAL_ACCOUNTS_KEY = 'soul_harvester_local_accounts_v1';
  var USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,18}$/;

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
      if (bonus >= 1 && bonus <= 3) return sum + Math.floor(bonus);
      return sum + (ev.ritualId === 'karthus_requiem' ? 3 : 1);
    }, 0);
  }

  function validateUsername(raw) {
    var clean = String(raw || '').trim();
    if (!clean) return { ok: false, message: 'Enter a username (3\u201318 characters).' };
    if (clean.indexOf('#') >= 0) {
      return { ok: false, message: 'Use a Sanctum username (letters, numbers, _ or -), not a Riot ID.' };
    }
    if (!USERNAME_PATTERN.test(clean)) {
      return { ok: false, message: 'Username must be 3\u201318 characters (letters, numbers, underscores, or hyphens).' };
    }
    return { ok: true, username: clean, usernameKey: clean.toLowerCase() };
  }

  function validatePassword(raw) {
    var val = String(raw || '');
    if (val.length < 6) return { ok: false, message: 'Password must be at least 6 characters.' };
    if (val.length > 72) return { ok: false, message: 'Password must be 72 characters or fewer.' };
    return { ok: true, password: val };
  }

  function simpleLocalHash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  function normalizeUser(raw) {
    if (!raw || !raw.username) return null;
    var username = String(raw.username).trim();
    var usernameKey = String(raw.usernameKey || username).trim().toLowerCase();
    return {
      username: username,
      usernameKey: usernameKey,
      createdAt: raw.createdAt || Date.now(),
      boundRiotId: raw.boundRiotId || null,
      boundKey: raw.boundKey || null,
      boundRegion: raw.boundRegion || null,
      riotVerified: Boolean(raw.riotVerified),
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
    this.backdrop = document.getElementById('profile-backdrop');
    this.body = document.getElementById('profile-modal-body');
    this.closeBtn = document.getElementById('close-profile-btn');
    this.navBtn = document.getElementById('open-profile-btn');
    this.navLabel = document.getElementById('profile-nav-label');
    this.navBadge = document.getElementById('profile-nav-badge');

    this.profile = normalizeUser(ns.utils.storage.getJson(SESSION_STORAGE_KEY, null));
    this.authMode = 'login';
    this.activeTab = 'alerts';
    this.loading = false;
    this.submitting = false;
    this.historySeq = 0;
    this.authScope = 'local';
    this.history = { incoming: [], outgoing: [], scope: 'local' };

    var self = this;
    this.modal = ns.utils.bindModal({
      backdrop: this.backdrop,
      closeBtn: this.closeBtn,
    });

    if (this.navBtn) this.navBtn.addEventListener('click', function () { self.open(); });

    // Single delegated listener on modal body prevents listener rebinding on every re-render
    if (this.body) {
      this.body.addEventListener('click', function (e) {
        var authModeBtn = e.target.closest ? e.target.closest('[data-auth-mode]') : null;
        if (authModeBtn && !self.submitting) {
          var nextMode = authModeBtn.getAttribute('data-auth-mode');
          if (nextMode && nextMode !== self.authMode) {
            self.authMode = nextMode;
            self.renderSignInView();
            setTimeout(function () {
              var input = document.getElementById('profile-username-input');
              if (self.isOpen() && input) input.focus();
            }, 40);
          }
          return;
        }
        var signOutBtn = e.target.closest ? e.target.closest('#profile-signout-btn') : null;
        if (signOutBtn) { self.signOut(); return; }

        var tabBtn = e.target.closest ? e.target.closest('[data-tab]') : null;
        if (tabBtn) {
          self.activeTab = tabBtn.getAttribute('data-tab');
          self.renderSignedInView();
          return;
        }
        var reapBtn = e.target.closest ? e.target.closest('[data-reap-again]') : null;
        if (reapBtn) {
          self.triggerBindTarget(reapBtn.getAttribute('data-reap-again'), reapBtn.getAttribute('data-region'));
        }
      });

      this.body.addEventListener('input', function (e) {
        if (e.target && e.target.closest && e.target.closest('#profile-auth-form')) {
          var errEl = document.getElementById('profile-auth-error');
          if (errEl) errEl.classList.add('hidden');
        }
      });

      this.body.addEventListener('submit', function (e) {
        if (e.target && e.target.id === 'profile-auth-form') {
          e.preventDefault();
          self.handleAuthFormSubmit();
        }
      });
    }

    this.syncNavButton();
    this.restoreSession();
  }

  ProfileController.prototype.saveProfile = function (user) {
    this.profile = normalizeUser(user);
    if (this.profile) ns.utils.storage.setJson(SESSION_STORAGE_KEY, this.profile);
    else ns.utils.storage.remove(SESSION_STORAGE_KEY);
    this.syncNavButton();
    if (this.callbacks.onProfileChange) this.callbacks.onProfileChange(this.profile);
  };

  ProfileController.prototype.completeAuth = function (user, scope) {
    this.authScope = scope;
    this.saveProfile(user);
    this.activeTab = 'alerts';
    this.refreshHistory();
    this.render();
    return { ok: true, user: this.profile };
  };

  ProfileController.prototype.restoreSession = function () {
    var self = this;
    if (!ns.utils.canUseRemoteHttp()) {
      this.authScope = 'local';
      if (this.profile) this.refreshHistory();
      return Promise.resolve(this.profile);
    }

    return ns.utils
      .fetchJsonWithTimeout(this.authEndpoint, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' }, 5000)
      .then(function (res) {
        if (!res.ok) throw new Error('Auth unavailable');
        var data = res.data;
        self.authScope = data && data.scope === 'global' ? 'global' : 'local';
        if (data && data.authenticated && data.user) {
          self.saveProfile(data.user);
          self.refreshHistory();
        } else if (self.authScope === 'global') {
          self.saveProfile(null);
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
  ProfileController.prototype.isOpen = function () { return this.modal.isOpen(); };

  ProfileController.prototype.syncNavButton = function () {
    if (!this.navBtn || !this.navLabel) return;
    if (!this.profile) {
      this.navBtn.classList.remove('signed-in');
      this.navLabel.textContent = 'Sign In';
      this.navBtn.title = 'Sign in or register a Sanctum account';
      if (this.navBadge) {
        this.navBadge.classList.add('hidden');
        this.navBadge.textContent = '';
      }
      return;
    }

    this.navBtn.classList.add('signed-in');
    this.navLabel.textContent = this.profile.username;
    this.navBtn.title = 'Signed in as ' + this.profile.username + ' \u2014 open Sanctum Account';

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

  ProfileController.prototype.localAuth = function (action, username, password) {
    var accounts = ns.utils.storage.getJson(LOCAL_ACCOUNTS_KEY, {});
    if (!accounts || typeof accounts !== 'object') accounts = {};
    var uKey = username.toLowerCase();
    var pwHash = simpleLocalHash(uKey + '::' + password);

    if (action === 'register') {
      if (accounts[uKey]) return { ok: false, message: 'That username is already claimed locally.' };
      var newUser = {
        username: username,
        usernameKey: uKey,
        pwHash: pwHash,
        createdAt: Date.now(),
        boundRiotId: null,
        boundKey: null,
        boundRegion: null,
        riotVerified: false,
      };
      accounts[uKey] = newUser;
      ns.utils.storage.setJson(LOCAL_ACCOUNTS_KEY, accounts);
      return this.completeAuth(newUser, 'local');
    }

    var existing = accounts[uKey];
    if (!existing || existing.pwHash !== pwHash) return { ok: false, message: 'Invalid username or password.' };
    return this.completeAuth(existing, 'local');
  };

  ProfileController.prototype.submitAuth = function (action, rawUsername, rawPassword, rawConfirm) {
    var self = this;
    var uCheck = validateUsername(rawUsername);
    if (!uCheck.ok) return Promise.resolve({ ok: false, message: uCheck.message });
    var pCheck = validatePassword(rawPassword);
    if (!pCheck.ok) return Promise.resolve({ ok: false, message: pCheck.message });
    if (action === 'register' && rawConfirm !== undefined && rawConfirm !== rawPassword) {
      return Promise.resolve({ ok: false, message: 'Passwords do not match.' });
    }

    if (!ns.utils.canUseRemoteHttp()) {
      return Promise.resolve(this.localAuth(action, uCheck.username, pCheck.password));
    }

    return ns.utils
      .fetchJsonWithTimeout(
        this.authEndpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ action: action, username: uCheck.username, password: pCheck.password }),
          cache: 'no-store',
        },
        6000
      )
      .then(function (res) {
        // Only fall back to local offline auth when KV/Functions aren't bound (503/404)
        if (res.status === 503 || res.status === 404) {
          return self.localAuth(action, uCheck.username, pCheck.password);
        }
        if (!res.ok || !res.data || !res.data.user) {
          return {
            ok: false,
            message:
              (res.data && res.data.message) ||
              (action === 'register' ? 'Could not create account.' : 'Invalid username or password.'),
          };
        }
        return self.completeAuth(res.data.user, 'global');
      })
      .catch(function (err) {
        if (err && err.nonJson && (err.status === 404 || err.status === 503)) {
          return self.localAuth(action, uCheck.username, pCheck.password);
        }
        return { ok: false, message: 'Could not reach the Sanctum right now. Try again in a moment.' };
      });
  };

  ProfileController.prototype.handleAuthFormSubmit = function () {
    if (this.submitting) return;
    var self = this;
    var userInput = document.getElementById('profile-username-input');
    var userWrap = document.getElementById('profile-username-wrap');
    var passInput = document.getElementById('profile-password-input');
    var confirmInput = document.getElementById('profile-confirm-input');
    var submitBtn = document.getElementById('profile-auth-submit');
    var errEl = document.getElementById('profile-auth-error');

    this.submitting = true;
    if (submitBtn) submitBtn.disabled = true;

    this.submitAuth(
      this.authMode === 'register' ? 'register' : 'login',
      userInput ? userInput.value : '',
      passInput ? passInput.value : '',
      confirmInput ? confirmInput.value : undefined
    )
      .then(function (res) {
        self.submitting = false;
        if (submitBtn) submitBtn.disabled = false;
        if (!res || !res.ok) {
          if (errEl) {
            errEl.textContent = (res && res.message) || 'Authentication failed.';
            errEl.className = 'form-feedback error';
          }
          ns.utils.shakeElement(userWrap);
          if (userInput) userInput.focus();
        }
      })
      .catch(function () {
        self.submitting = false;
        if (submitBtn) submitBtn.disabled = false;
      });
  };

  ProfileController.prototype.signOut = function () {
    var self = this;
    var finish = function () {
      self.saveProfile(null);
      self.history = { incoming: [], outgoing: [], scope: 'local' };
      self.authMode = 'login';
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

  ProfileController.prototype.open = function () {
    var self = this;
    this.render();
    if (this.profile) this.refreshHistory();
    this.modal.open(function () {
      if (self.profile) {
        if (self.closeBtn && typeof self.closeBtn.focus === 'function') self.closeBtn.focus();
      } else {
        var input = document.getElementById('profile-username-input');
        if (input) input.focus();
      }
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

    if (this.activeTab === 'alerts') {
      if (!p.boundRiotId) {
        return (
          '<div class="profile-empty">' +
          '  <p>No League account bound yet.</p>' +
          '  <span>Once Riot API verification is enabled, bind your Riot ID above to receive private, anonymous alerts whenever your soul is sealed in the lantern.</span>' +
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

  ProfileController.prototype.renderSignInView = function () {
    var isRegister = this.authMode === 'register';
    this.body.innerHTML =
      '<div class="profile-signin-card">' +
      '  <div class="profile-signin-hero">' +
      '    <div class="profile-sigil-orb" aria-hidden="true">' +
      '      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>' +
      '    </div>' +
      '    <h4>' + (isRegister ? 'Create a Sanctum Account' : 'Sign In to the Sanctum') + '</h4>' +
      '    <p>' +
      (isRegister
        ? 'Claim a Sanctum username to climb the Daily Top Reapers board and prepare your account for Riot ID binding.'
        : 'Sign in with your Sanctum username to track your harvests on the Daily Leaderboard and check Soul Alerts.') +
      '    </p>' +
      '  </div>' +
      '  <div class="profile-tabs auth-mode-tabs" role="tablist">' +
      '    <button type="button" role="tab" class="profile-tab' + (!isRegister ? ' active' : '') + '" data-auth-mode="login" aria-selected="' + !isRegister + '"><span>Sign In</span></button>' +
      '    <button type="button" role="tab" class="profile-tab' + (isRegister ? ' active' : '') + '" data-auth-mode="register" aria-selected="' + isRegister + '"><span>Register</span></button>' +
      '  </div>' +
      '  <form id="profile-auth-form" class="profile-signin-form" novalidate>' +
      '    <div class="auth-field"><label for="profile-username-input">Sanctum Username</label><div class="input-wrap" id="profile-username-wrap"><input id="profile-username-input" type="text" maxlength="18" placeholder="e.g. MistWarden" autocomplete="username" spellcheck="false" /></div></div>' +
      '    <div class="auth-field"><label for="profile-password-input">Password</label><div class="input-wrap" id="profile-password-wrap"><input id="profile-password-input" type="password" maxlength="72" placeholder="At least 6 characters" autocomplete="' + (isRegister ? 'new-password' : 'current-password') + '" /></div></div>' +
      (isRegister
        ? '<div class="auth-field"><label for="profile-confirm-input">Confirm Password</label><div class="input-wrap" id="profile-confirm-wrap"><input id="profile-confirm-input" type="password" maxlength="72" placeholder="Repeat your password" autocomplete="new-password" /></div></div>'
        : '') +
      '    <p id="profile-auth-error" class="form-feedback hidden" role="alert"></p>' +
      '    <button type="submit" id="profile-auth-submit" class="btn-primary profile-submit-btn">' +
      '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/></svg>' +
      '      <span>' + (isRegister ? 'Create Account' : 'Enter the Sanctum') + '</span>' +
      '    </button>' +
      '  </form>' +
      '  <ul class="profile-perks">' +
      '    <li><strong>Daily Leaderboard:</strong> Your Sanctum username climbs the Top 10 Harvesters board &mdash; never your Riot ID.</li>' +
      '    <li><strong>Anonymous Soul Alerts:</strong> Once Riot API binding goes live, link your summoner to get private alerts if your soul is sealed (reapers always stay anonymous).</li>' +
      '    <li><strong>Personal Harvest Log:</strong> Track your Reaper Rank and past rituals across sessions.</li>' +
      '  </ul>' +
      '</div>';
  };

  ProfileController.prototype.renderSignedInView = function () {
    var p = this.profile;
    var totalHarvestedSouls = countHarvestedSouls(this.history.outgoing);
    var rank = ns.getReaperRank ? ns.getReaperRank(totalHarvestedSouls) : { title: 'Soul Reaper', tier: 'warden' };
    var incomingCount = p.boundKey ? this.history.incoming.length : 0;

    var riotBindCard = p.boundRiotId
      ? '<div class="riot-bind-card is-bound"><div class="riot-bind-info"><span class="riot-bind-eyebrow">VERIFIED RIOT ID</span><strong>' + ns.escapeHtml(p.boundRiotId) + '</strong><span class="riot-bind-note">Private anonymous Soul Alerts are active for this account.</span></div><span class="status-chip shielded">Bound</span></div>'
      : '<div class="riot-bind-card"><div class="riot-bind-info"><span class="riot-bind-eyebrow">LEAGUE ACCOUNT BINDING</span><strong>Bind Riot ID via Riot API</strong><span class="riot-bind-note">Coming soon &mdash; verify your summoner once our Riot API key is live to receive private alerts if your soul is sealed (reapers stay anonymous).</span></div><span class="status-chip soon">Coming Soon</span></div>';

    this.body.innerHTML =
      '<div class="profile-identity-banner">' +
      '  <div class="profile-id-left">' +
      '    <div class="profile-avatar" aria-hidden="true">' + ns.escapeHtml(getInitials(p.username)) + '</div>' +
      '    <div><div class="profile-id-row"><strong class="profile-riot-id">' + ns.escapeHtml(p.username) + '</strong></div><div class="profile-badges-row"><span class="reaper-rank-badge tier-' + ns.escapeHtml(rank.tier) + '">' + ns.escapeHtml(rank.title) + '</span></div></div>' +
      '  </div>' +
      '  <div class="profile-id-actions"><button type="button" id="profile-signout-btn" class="mini-btn" title="Sign out of your Sanctum account">Sign Out</button></div>' +
      '</div>' +
      riotBindCard +
      '<div class="profile-stats-grid profile-stats-two">' +
      '  <div class="profile-stat-card"><span class="stat-label">Souls Harvested</span><strong class="stat-val">' + totalHarvestedSouls + '</strong></div>' +
      '  <div class="profile-stat-card"><span class="stat-label">Soul Alerts</span><strong class="stat-val' + (incomingCount > 0 ? ' danger' : '') + '">' + (p.boundRiotId ? incomingCount : '&mdash;') + '</strong></div>' +
      '</div>' +
      '<div class="profile-tabs" role="tablist">' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'alerts' ? ' active' : '') + '" data-tab="alerts" aria-selected="' + (this.activeTab === 'alerts') + '"><span>Soul Alerts</span><span class="tab-count">' + incomingCount + '</span></button>' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'outgoing' ? ' active' : '') + '" data-tab="outgoing" aria-selected="' + (this.activeTab === 'outgoing') + '"><span>My Harvests</span><span class="tab-count">' + totalHarvestedSouls + '</span></button>' +
      '</div>' +
      '<div class="profile-tab-panel">' + this.renderTabContent() + '</div>';
  };

  ProfileController.prototype.render = function () {
    if (!this.body) return;
    if (!this.profile) this.renderSignInView();
    else this.renderSignedInView();
  };

  ns.ProfileController = ProfileController;
})((window.SoulHarvester = window.SoulHarvester || {}));
