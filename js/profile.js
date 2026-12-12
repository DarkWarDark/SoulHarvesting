(function (ns) {
  'use strict';

  var PROFILE_STORAGE_KEY = 'soul_harvester_profile_v1';

  function formatRelativeTime(ts) {
    var diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'just now';
    var diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return diffMin + 'm ago';
    var diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return diffHr + 'h ago';
    return Math.floor(diffHr / 24) + 'd ago';
  }

  function getInitials(gameName) {
    var clean = String(gameName || '').trim();
    if (!clean) return '?';
    var parts = clean.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }

  function findRitual(ritualId) {
    return (
      (ns.RITUALS || []).find(function (r) {
        return r.id === ritualId;
      }) || ns.RITUALS[0]
    );
  }

  function computeRivalryStats(profileKey, incoming, outgoing) {
    var inByReaper = {};
    var outByTarget = {};

    incoming.forEach(function (ev) {
      if (!ev || !ev.reaperKey || ev.reaperKey === profileKey) return;
      if (!inByReaper[ev.reaperKey]) {
        inByReaper[ev.reaperKey] = {
          key: ev.reaperKey,
          riotId: ev.reaperRiotId || ev.reaperKey,
          region: ev.reaperRegion || null,
          count: 0,
          lastAt: 0,
          lastCrime: '',
        };
      }
      var bucket = inByReaper[ev.reaperKey];
      bucket.count += 1;
      if ((ev.timestamp || 0) >= bucket.lastAt) {
        bucket.lastAt = ev.timestamp || 0;
        bucket.riotId = ev.reaperRiotId || bucket.riotId;
        bucket.region = ev.reaperRegion || bucket.region;
        bucket.lastCrime = ev.crime || bucket.lastCrime;
      }
    });

    outgoing.forEach(function (ev) {
      if (!ev || !ev.targetKey || ev.targetKey === profileKey) return;
      if (!outByTarget[ev.targetKey]) {
        outByTarget[ev.targetKey] = {
          key: ev.targetKey,
          riotId: ev.targetRiotId || ev.targetKey,
          region: ev.targetRegion || null,
          count: 0,
          lastAt: 0,
        };
      }
      var bucket = outByTarget[ev.targetKey];
      bucket.count += 1;
      if ((ev.timestamp || 0) >= bucket.lastAt) {
        bucket.lastAt = ev.timestamp || 0;
        bucket.riotId = ev.targetRiotId || bucket.riotId;
        bucket.region = ev.targetRegion || bucket.region;
      }
    });

    // Blood Feuds: mutual reaps
    var feuds = [];
    var feudKeySet = {};
    Object.keys(inByReaper).forEach(function (otherKey) {
      if (outByTarget[otherKey]) {
        feudKeySet[otherKey] = true;
        var inc = inByReaper[otherKey];
        var out = outByTarget[otherKey];
        feuds.push({
          key: otherKey,
          riotId: inc.riotId || out.riotId,
          region: inc.region || out.region || null,
          myCount: out.count,
          theirCount: inc.count,
          totalClash: out.count + inc.count,
          lastAt: Math.max(inc.lastAt, out.lastAt),
        });
      }
    });

    feuds.sort(function (a, b) {
      if (b.totalClash !== a.totalClash) return b.totalClash - a.totalClash;
      return b.lastAt - a.lastAt;
    });

    // Top Nemesis (reaped me the most)
    var topNemesis = null;
    Object.keys(inByReaper).forEach(function (k) {
      var cand = inByReaper[k];
      if (!topNemesis || cand.count > topNemesis.count || (cand.count === topNemesis.count && cand.lastAt > topNemesis.lastAt)) {
        topNemesis = cand;
      }
    });

    // Favorite Victim (reaped by me the most)
    var favoriteVictim = null;
    Object.keys(outByTarget).forEach(function (k) {
      var cand = outByTarget[k];
      if (!favoriteVictim || cand.count > favoriteVictim.count || (cand.count === favoriteVictim.count && cand.lastAt > favoriteVictim.lastAt)) {
        favoriteVictim = cand;
      }
    });

    return {
      feuds: feuds,
      feudKeySet: feudKeySet,
      incomingKeySet: inByReaper,
      topNemesis: topNemesis,
      favoriteVictim: favoriteVictim,
    };
  }

  function ProfileController(options) {
    this.store = options.store;
    this.callbacks = options || {};
    this.backdrop = document.getElementById('profile-backdrop');
    this.modal = document.getElementById('profile-modal');
    this.body = document.getElementById('profile-modal-body');
    this.closeBtn = document.getElementById('close-profile-btn');
    this.navBtn = document.getElementById('open-profile-btn');
    this.navLabel = document.getElementById('profile-nav-label');
    this.navBadge = document.getElementById('profile-nav-badge');

    this.profile = this.loadProfile();
    this.activeTab = 'incoming';
    this.loading = false;
    this.history = {
      incoming: [],
      outgoing: [],
      scope: 'local',
    };
    this.stats = computeRivalryStats(this.profile ? this.profile.key : '', [], []);

    var self = this;
    if (this.navBtn) {
      this.navBtn.addEventListener('click', function () {
        self.open();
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

    this.syncNavButton();
    if (this.profile) {
      this.refreshHistory();
    }
  }

  ProfileController.prototype.loadProfile = function () {
    try {
      var raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.key || !parsed.riotId) return null;
      return parsed;
    } catch (_err) {
      return null;
    }
  };

  ProfileController.prototype.saveProfile = function (profile) {
    this.profile = profile;
    try {
      if (profile) {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      } else {
        localStorage.removeItem(PROFILE_STORAGE_KEY);
      }
    } catch (_err) {
      // ignore
    }
    this.syncNavButton();
    if (this.callbacks.onProfileChange) {
      this.callbacks.onProfileChange(profile);
    }
  };

  ProfileController.prototype.getProfile = function () {
    return this.profile;
  };

  ProfileController.prototype.isOpen = function () {
    return this.backdrop && !this.backdrop.classList.contains('hidden');
  };

  ProfileController.prototype.isBloodFeudWith = function (otherKey) {
    if (!this.profile || !otherKey) return false;
    var k = String(otherKey).trim().toLowerCase();
    return Boolean(this.stats.feudKeySet && this.stats.feudKeySet[k]);
  };

  ProfileController.prototype.hasBeenReapedBy = function (otherKey) {
    if (!this.profile || !otherKey) return false;
    var k = String(otherKey).trim().toLowerCase();
    return Boolean(this.stats.incomingKeySet && this.stats.incomingKeySet[k]);
  };

  ProfileController.prototype.syncNavButton = function () {
    if (!this.navBtn || !this.navLabel) return;
    if (!this.profile) {
      this.navBtn.classList.remove('signed-in');
      this.navLabel.textContent = 'Sign In';
      this.navBtn.title = 'Sign in with your Riot ID to track who reaped whom';
      if (this.navBadge) {
        this.navBadge.classList.add('hidden');
        this.navBadge.textContent = '';
      }
      return;
    }

    this.navBtn.classList.add('signed-in');
    this.navLabel.textContent = this.profile.riotId;
    this.navBtn.title = 'Signed in as ' + this.profile.riotId + ' — open Sanctum Profile';

    if (this.navBadge) {
      var incomingCount = this.history.incoming.length;
      if (incomingCount > 0) {
        this.navBadge.textContent = String(incomingCount > 99 ? '99+' : incomingCount);
        this.navBadge.classList.remove('hidden');
        this.navBadge.title = incomingCount + (incomingCount === 1 ? ' reaper has' : ' reapers have') + ' claimed your soul';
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
      this.stats = computeRivalryStats('', [], []);
      this.syncNavButton();
      return Promise.resolve(this.history);
    }

    var activeKey = this.profile.key;
    this.loading = true;
    if (this.isOpen()) this.render();

    return this.store.getReapHistory(activeKey).then(function (data) {
      if (!self.profile || self.profile.key !== activeKey) return data;
      self.loading = false;
      self.history = {
        incoming: Array.isArray(data.incoming) ? data.incoming : [],
        outgoing: Array.isArray(data.outgoing) ? data.outgoing : [],
        scope: data.scope || 'local',
      };
      self.stats = computeRivalryStats(activeKey, self.history.incoming, self.history.outgoing);
      self.syncNavButton();
      if (self.isOpen()) self.render();
      return self.history;
    });
  };

  ProfileController.prototype.recordHarvest = function (payload) {
    var self = this;
    if (!this.store) return Promise.resolve();
    var p = this.profile;
    return this.store
      .recordReapEvent({
        reaperKey: p ? p.key : null,
        reaperRiotId: p ? p.riotId : null,
        reaperRegion: p ? p.region : null,
        targetKey: payload.targetKey,
        targetRiotId: payload.targetRiotId,
        targetRegion: payload.targetRegion || null,
        ritualId: payload.ritualId || 'lantern',
        crime: payload.crime || '',
        timestamp: payload.timestamp || Date.now(),
      })
      .then(function () {
        if (self.profile) {
          return self.refreshHistory();
        }
      });
  };

  ProfileController.prototype.signIn = function (rawRiotId, regionId) {
    var validation = ns.validateRiotId(rawRiotId);
    if (!validation.ok) {
      return { ok: false, message: validation.message };
    }
    if (!validation.id.hasTag) {
      return {
        ok: false,
        message: 'Include your #TAG (e.g. YourName#EUW) so other reapers can match your exact Riot ID.',
      };
    }

    var safeRegion = ns.getRegion(regionId) ? ns.getRegion(regionId).id : ns.DEFAULT_REGION;
    var profile = {
      key: validation.id.key,
      riotId: validation.id.display,
      gameName: validation.id.gameName,
      tag: validation.id.tag,
      region: safeRegion,
      signedInAt: Date.now(),
    };

    this.saveProfile(profile);
    this.activeTab = 'incoming';
    this.refreshHistory();
    this.render();
    return { ok: true, profile: profile };
  };

  ProfileController.prototype.signOut = function () {
    this.saveProfile(null);
    this.history = { incoming: [], outgoing: [], scope: 'local' };
    this.stats = computeRivalryStats('', [], []);
    this.render();
  };

  ProfileController.prototype.open = function () {
    if (!this.backdrop) return;
    this.lastFocusedEl = document.activeElement;
    this.backdrop.classList.remove('hidden');
    if (this.profile) {
      this.render();
      this.refreshHistory();
      if (this.closeBtn && typeof this.closeBtn.focus === 'function') {
        this.closeBtn.focus();
      }
    } else {
      this.render();
      setTimeout(function () {
        var input = document.getElementById('profile-riotid-input');
        if (input) input.focus();
      }, 60);
    }
  };

  ProfileController.prototype.close = function () {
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

  ProfileController.prototype.triggerReapBack = function (riotId, region, isRevenge) {
    this.close();
    if (this.callbacks.onReapTarget) {
      this.callbacks.onReapTarget({
        riotId: riotId,
        region: region || null,
        offense: isRevenge ? 'Revenge for reaping my soul' : '',
      });
    }
  };

  ProfileController.prototype.renderSignInView = function () {
    var self = this;
    var defaultRegion = (this.callbacks.getCurrentRegion && this.callbacks.getCurrentRegion()) || ns.DEFAULT_REGION;
    var regionOptions = ns.REGIONS.map(function (r) {
      return (
        '<option value="' + r.id + '"' + (r.id === defaultRegion ? ' selected' : '') + '>' +
        ns.escapeHtml(r.label) +
        '</option>'
      );
    }).join('');

    this.body.innerHTML =
      '<div class="profile-signin-card">' +
      '  <div class="profile-signin-hero">' +
      '    <div class="profile-sigil-orb" aria-hidden="true">' +
      '      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>' +
      '    </div>' +
      '    <h4>Bind Your Riot ID to the Sanctum</h4>' +
      '    <p>No password or Riot OAuth required. Claim your Riot ID so the lantern memorizes who reaped whom, alerts you when someone claims your soul, and signs your harvest receipts.</p>' +
      '  </div>' +
      '  <form id="profile-signin-form" class="profile-signin-form" novalidate>' +
      '    <label for="profile-riotid-input">Your Riot ID &amp; Server</label>' +
      '    <div class="riot-id-row">' +
      '      <div class="input-wrap" id="profile-input-wrap">' +
      '        <input id="profile-riotid-input" type="text" maxlength="42" placeholder="e.g. YourName#EUW" autocomplete="off" spellcheck="false" />' +
      '      </div>' +
      '      <select id="profile-region-select" class="region-select" aria-label="Your server region">' +
      regionOptions +
      '      </select>' +
      '    </div>' +
      '    <p id="profile-signin-error" class="form-feedback hidden" role="alert"></p>' +
      '    <button type="submit" class="btn-primary profile-submit-btn">' +
      '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/></svg>' +
      '      <span>Enter the Sanctum</span>' +
      '    </button>' +
      '  </form>' +
      '  <ul class="profile-perks">' +
      '    <li><strong>Who Reaped Me:</strong> See every summoner who dragged your soul into the mist &amp; strike back in 1 click.</li>' +
      '    <li><strong>Blood Feuds:</strong> Mutual reaps unlock rivalry scorecards &amp; crimson feud badges.</li>' +
      '    <li><strong>Signed Receipts:</strong> Your Riot ID appears on Vault lookups, wards, and Discord receipts.</li>' +
      '  </ul>' +
      '</div>';

    var form = document.getElementById('profile-signin-form');
    var input = document.getElementById('profile-riotid-input');
    var inputWrap = document.getElementById('profile-input-wrap');
    var regionSel = document.getElementById('profile-region-select');
    var errEl = document.getElementById('profile-signin-error');

    if (input && regionSel) {
      input.addEventListener('input', function () {
        if (errEl) errEl.classList.add('hidden');
        var parsed = ns.normalizeRiotId(input.value);
        if (parsed && parsed.tag) {
          var guessed = ns.guessRegionFromTag(parsed.tag);
          if (guessed) regionSel.value = guessed;
        }
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var res = self.signIn(input.value, regionSel.value);
        if (!res.ok) {
          if (errEl) {
            errEl.textContent = res.message;
            errEl.className = 'form-feedback error';
          }
          if (inputWrap) {
            inputWrap.classList.remove('shake');
            void inputWrap.offsetWidth;
            inputWrap.classList.add('shake');
            setTimeout(function () {
              inputWrap.classList.remove('shake');
            }, 420);
          }
          if (input) input.focus();
        }
      });
    }
  };

  ProfileController.prototype.renderTabContent = function () {
    var p = this.profile;
    var incoming = this.history.incoming;
    var outgoing = this.history.outgoing;
    var feuds = this.stats.feuds;

    if (this.loading && incoming.length === 0 && outgoing.length === 0) {
      return '<div class="profile-empty"><p>Consulting the Black Mist&hellip;</p></div>';
    }

    if (this.activeTab === 'incoming') {
      if (incoming.length === 0) {
        return (
          '<div class="profile-empty">' +
          '  <p>Your soul walks untouched.</p>' +
          '  <span>No summoner has harvested <strong>' + ns.escapeHtml(p.riotId) + '</strong> yet. Play a few ranked games and check back.</span>' +
          '</div>'
        );
      }

      return (
        '<div class="profile-event-list">' +
        incoming
          .map(function (ev) {
            var ritual = findRitual(ev.ritualId);
            var isAnon = !ev.reaperRiotId;
            var reaperName = isAnon ? 'Anonymous Reaper' : ev.reaperRiotId;
            var regionMeta = ns.getRegion(ev.reaperRegion);
            var isFeud = !isAnon && this.isBloodFeudWith(ev.reaperKey);
            var opggHtml = !isAnon && regionMeta ? ns.opggButtonHtml(regionMeta.id, ev.reaperRiotId) : '';
            var reapBackBtn = !isAnon
              ? '<button type="button" class="mini-btn revenge-btn" data-reap-back="' +
                ns.escapeHtml(ev.reaperRiotId) +
                '" data-region="' +
                ns.escapeHtml(ev.reaperRegion || '') +
                '">' +
                '  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/></svg>' +
                '  <span>Reap Back</span>' +
                '</button>'
              : '';

            return (
              '<div class="profile-event-item' + (isFeud ? ' is-feud' : '') + '" style="--item-accent:' + ritual.accent + '">' +
              '  <div class="profile-event-top">' +
              '    <div class="profile-event-who">' +
              '      <span class="ledger-name">' + ns.escapeHtml(reaperName) + '</span>' +
              (regionMeta ? '<span class="region-tag">' + ns.escapeHtml(regionMeta.label) + '</span>' : '') +
              (isFeud ? '<span class="feud-badge">Blood Feud</span>' : '') +
              '    </div>' +
              '    <span class="time-ago">' + formatRelativeTime(ev.timestamp) + '</span>' +
              '  </div>' +
              '  <div class="ledger-meta">' +
              '    <span class="ritual-pill">' + ns.escapeHtml(ritual.shortLabel) + '</span>' +
              (ev.crime ? '<span class="offense-note">&ldquo;' + ns.escapeHtml(ev.crime) + '&rdquo;</span>' : '<span class="muted">No crime logged</span>') +
              '  </div>' +
              (reapBackBtn || opggHtml
                ? '  <div class="ledger-actions">' + reapBackBtn + opggHtml + '</div>'
                : '') +
              '</div>'
            );
          }, this)
          .join('') +
        '</div>'
      );
    }

    if (this.activeTab === 'outgoing') {
      if (outgoing.length === 0) {
        return (
          '<div class="profile-empty">' +
          '  <p>No souls claimed under this Riot ID yet.</p>' +
          '  <span>Harvest a teammate on the altar while signed in and your victims will be recorded here.</span>' +
          '</div>'
        );
      }

      return (
        '<div class="profile-event-list">' +
        outgoing
          .map(function (ev) {
            var ritual = findRitual(ev.ritualId);
            var regionMeta = ns.getRegion(ev.targetRegion);
            var isFeud = this.isBloodFeudWith(ev.targetKey);
            var opggHtml = regionMeta ? ns.opggButtonHtml(regionMeta.id, ev.targetRiotId) : '';

            return (
              '<div class="profile-event-item' + (isFeud ? ' is-feud' : '') + '" style="--item-accent:' + ritual.accent + '">' +
              '  <div class="profile-event-top">' +
              '    <div class="profile-event-who">' +
              '      <span class="ledger-name">' + ns.escapeHtml(ev.targetRiotId) + '</span>' +
              (regionMeta ? '<span class="region-tag">' + ns.escapeHtml(regionMeta.label) + '</span>' : '') +
              (isFeud ? '<span class="feud-badge">Blood Feud</span>' : '') +
              '    </div>' +
              '    <span class="time-ago">' + formatRelativeTime(ev.timestamp) + '</span>' +
              '  </div>' +
              '  <div class="ledger-meta">' +
              '    <span class="ritual-pill">' + ns.escapeHtml(ritual.shortLabel) + '</span>' +
              (ev.crime ? '<span class="offense-note">&ldquo;' + ns.escapeHtml(ev.crime) + '&rdquo;</span>' : '<span class="muted">No crime logged</span>') +
              '  </div>' +
              '  <div class="ledger-actions">' +
              '    <button type="button" class="mini-btn accent" data-reap-again="' +
              ns.escapeHtml(ev.targetRiotId) +
              '" data-region="' +
              ns.escapeHtml(ev.targetRegion || '') +
              '">' +
              '      <span>Bind to Altar</span>' +
              '    </button>' +
              opggHtml +
              '  </div>' +
              '</div>'
            );
          }, this)
          .join('') +
        '</div>'
      );
    }

    // Feuds tab
    if (feuds.length === 0) {
      return (
        '<div class="profile-empty">' +
        '  <p>No Blood Feuds yet.</p>' +
        '  <span>When you and another summoner reap each other&rsquo;s souls, your mutual rivalry scorecard appears here.</span>' +
        '</div>'
      );
    }

    return (
      '<div class="profile-event-list">' +
      feuds
        .map(function (feud) {
          var regionMeta = ns.getRegion(feud.region);
          var opggHtml = regionMeta ? ns.opggButtonHtml(regionMeta.id, feud.riotId) : '';
          var verdict =
            feud.myCount > feud.theirCount
              ? 'You lead'
              : feud.myCount < feud.theirCount
                ? 'They lead'
                : 'Dead even';

          return (
            '<div class="profile-event-item is-feud">' +
            '  <div class="profile-event-top">' +
            '    <div class="profile-event-who">' +
            '      <span class="ledger-name">' + ns.escapeHtml(feud.riotId) + '</span>' +
            (regionMeta ? '<span class="region-tag">' + ns.escapeHtml(regionMeta.label) + '</span>' : '') +
            '      <span class="feud-badge">Blood Feud</span>' +
            '    </div>' +
            '    <span class="time-ago">' + formatRelativeTime(feud.lastAt) + '</span>' +
            '  </div>' +
            '  <div class="feud-score-row">' +
            '    <span class="feud-score">You <strong>' + feud.myCount + '</strong> &mdash; <strong>' + feud.theirCount + '</strong> Them</span>' +
            '    <span class="feud-verdict">' + verdict + '</span>' +
            '  </div>' +
            '  <div class="ledger-actions">' +
            '    <button type="button" class="mini-btn revenge-btn" data-reap-back="' +
            ns.escapeHtml(feud.riotId) +
            '" data-region="' +
            ns.escapeHtml(feud.region || '') +
            '">' +
            '      <span>Strike Back</span>' +
            '    </button>' +
            opggHtml +
            '  </div>' +
            '</div>'
          );
        })
        .join('') +
      '</div>'
    );
  };

  ProfileController.prototype.renderSignedInView = function () {
    var self = this;
    var p = this.profile;
    var regionMeta = ns.getRegion(p.region);
    var rank = ns.getReaperRank ? ns.getReaperRank(this.history.outgoing.length) : { title: 'Soul Reaper', tier: 'warden' };
    var isGlobal = this.history.scope === 'global';
    var opggHtml = regionMeta ? ns.opggButtonHtml(regionMeta.id, p.riotId, 'mini-btn opgg-btn') : '';
    var nemesis = this.stats.topNemesis;
    var nemesisHtml = nemesis
      ? '<span class="stat-nemesis-name" title="' + ns.escapeHtml(nemesis.riotId) + '">' + ns.escapeHtml(nemesis.riotId) + '</span>'
      : '<span class="muted">None yet</span>';

    this.body.innerHTML =
      '<div class="profile-identity-banner">' +
      '  <div class="profile-id-left">' +
      '    <div class="profile-avatar" aria-hidden="true">' + ns.escapeHtml(getInitials(p.gameName)) + '</div>' +
      '    <div>' +
      '      <div class="profile-id-row">' +
      '        <strong class="profile-riot-id">' + ns.escapeHtml(p.riotId) + '</strong>' +
      (regionMeta ? '<span class="region-tag">' + ns.escapeHtml(regionMeta.label) + '</span>' : '') +
      '      </div>' +
      '      <div class="profile-badges-row">' +
      '        <span class="reaper-rank-badge tier-' + ns.escapeHtml(rank.tier) + '">' + ns.escapeHtml(rank.title) + '</span>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="profile-id-actions">' +
      '    <button type="button" id="profile-challenge-link-btn" class="mini-btn accent" title="Copy a pre-filled Reap Link challenging friends to harvest your soul">' +
      '      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>' +
      '      <span data-challenge-label>Copy Challenge Link</span>' +
      '    </button>' +
      opggHtml +
      '    <button type="button" id="profile-signout-btn" class="mini-btn" title="Sign out or switch Riot ID">Switch ID</button>' +
      '  </div>' +
      '</div>' +
      '<div class="profile-stats-grid">' +
      '  <div class="profile-stat-card">' +
      '    <span class="stat-label">Souls Reaped</span>' +
      '    <strong class="stat-val">' + this.history.outgoing.length + '</strong>' +
      '  </div>' +
      '  <div class="profile-stat-card">' +
      '    <span class="stat-label">Reaped By Others</span>' +
      '    <strong class="stat-val' + (this.history.incoming.length > 0 ? ' danger' : '') + '">' + this.history.incoming.length + '</strong>' +
      '  </div>' +
      '  <div class="profile-stat-card">' +
      '    <span class="stat-label">Blood Feuds</span>' +
      '    <strong class="stat-val' + (this.stats.feuds.length > 0 ? ' feud' : '') + '">' + this.stats.feuds.length + '</strong>' +
      '  </div>' +
      '  <div class="profile-stat-card">' +
      '    <span class="stat-label">Top Nemesis</span>' +
      '    <strong class="stat-val stat-small">' + nemesisHtml + '</strong>' +
      '  </div>' +
      '</div>' +
      '<div class="profile-tabs" role="tablist">' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'incoming' ? ' active' : '') + '" data-tab="incoming" aria-selected="' + (this.activeTab === 'incoming') + '">' +
      '    <span>Who Reaped Me</span><span class="tab-count">' + this.history.incoming.length + '</span>' +
      '  </button>' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'outgoing' ? ' active' : '') + '" data-tab="outgoing" aria-selected="' + (this.activeTab === 'outgoing') + '">' +
      '    <span>Souls I Reaped</span><span class="tab-count">' + this.history.outgoing.length + '</span>' +
      '  </button>' +
      '  <button type="button" role="tab" class="profile-tab' + (this.activeTab === 'feuds' ? ' active' : '') + '" data-tab="feuds" aria-selected="' + (this.activeTab === 'feuds') + '">' +
      '    <span>Blood Feuds</span><span class="tab-count">' + this.stats.feuds.length + '</span>' +
      '  </button>' +
      '</div>' +
      '<div class="profile-tab-panel">' +
      this.renderTabContent() +
      '</div>';

    var challengeBtn = document.getElementById('profile-challenge-link-btn');
    if (challengeBtn && ns.buildReapLink && ns.copyText) {
      var challengeLabel = challengeBtn.querySelector('[data-challenge-label]');
      var challengeResetId = null;
      challengeBtn.addEventListener('click', function () {
        var url = ns.buildReapLink({ target: p.riotId, region: p.region });
        ns.copyText(url).then(function (ok) {
          challengeBtn.classList.toggle('copied', ok);
          if (challengeLabel) {
            challengeLabel.textContent = ok ? 'Challenge Link Copied!' : 'Copy Failed';
          }
          if (challengeResetId) clearTimeout(challengeResetId);
          challengeResetId = setTimeout(function () {
            challengeBtn.classList.remove('copied');
            if (challengeLabel) challengeLabel.textContent = 'Copy Challenge Link';
          }, 2200);
        });
      });
    }

    var signOutBtn = document.getElementById('profile-signout-btn');
    if (signOutBtn) {
      signOutBtn.addEventListener('click', function () {
        self.signOut();
      });
    }

    this.body.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.activeTab = btn.getAttribute('data-tab');
        self.renderSignedInView();
      });
    });

    this.body.querySelectorAll('[data-reap-back]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.triggerReapBack(
          btn.getAttribute('data-reap-back'),
          btn.getAttribute('data-region'),
          true
        );
      });
    });

    this.body.querySelectorAll('[data-reap-again]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        self.triggerReapBack(
          btn.getAttribute('data-reap-again'),
          btn.getAttribute('data-region'),
          false
        );
      });
    });
  };

  ProfileController.prototype.render = function () {
    if (!this.body) return;
    if (!this.profile) {
      this.renderSignInView();
    } else {
      this.renderSignedInView();
    }
  };

  ns.ProfileController = ProfileController;
})((window.SoulHarvester = window.SoulHarvester || {}));
