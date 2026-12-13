(function (ns) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var REGION_KEY = 'soul_harvester_region_v1';

    function loadRegion() {
      try {
        var stored = localStorage.getItem(REGION_KEY);
        if (ns.getRegion(stored)) return stored;
      } catch (_err) {
        // ignore
      }
      return ns.DEFAULT_REGION;
    }

    var state = {
      selectedRitualId: ns.RITUALS[0].id,
      tiltValue: 5,
      muted: false,
      isReaping: false,
      region: loadRegion(),
    };

    var summonerInput = document.getElementById('summoner-input');
    var summonerInputWrap = document.getElementById('summoner-input-wrap');
    var offenseInput = document.getElementById('offense-input');
    var offensePillsEl = document.getElementById('offense-pills');
    var ritualGridEl = document.getElementById('ritual-grid');
    var reapForm = document.getElementById('reap-form');
    var reapCtaBtn = document.getElementById('reap-submit-btn');
    var sampleNameBtn = document.getElementById('sample-name-btn');
    var copyBountyLinkBtn = document.getElementById('copy-bounty-link-btn');
    var copyBountyLinkLabel = document.getElementById('copy-bounty-link-label');
    var regionSelect = document.getElementById('region-select');
    var reapFeedbackEl = document.getElementById('reap-feedback');
    var reapFeedbackTimerId = null;
    var hourlyQuotaCard = document.getElementById('hourly-quota-card');
    var hourlyQuotaCount = document.getElementById('hourly-quota-count');
    var hourlyQuotaReset = document.getElementById('hourly-quota-reset');
    var hourlyQuotaFill = document.getElementById('hourly-quota-fill');
    var viegoModeBanner = document.getElementById('viego-mode-banner');
    var viegoModeMeta = document.getElementById('viego-mode-meta');
    var viegoPresenceEl = document.getElementById('viego-sanctum-presence');
    var viegoPresenceImg = document.getElementById('viego-presence-img');
    var viegoPresenceSigil = document.getElementById('viego-presence-sigil');
    var blackMistSurgeBanner = document.getElementById('black-mist-surge-banner');

    if (viegoPresenceImg) {
      viegoPresenceImg.addEventListener('load', function () {
        if (viegoPresenceImg.naturalWidth > 0) {
          viegoPresenceImg.classList.remove('hidden');
          if (viegoPresenceSigil) viegoPresenceSigil.classList.add('hidden');
        }
      });
      viegoPresenceImg.addEventListener('error', function () {
        viegoPresenceImg.classList.add('hidden');
        if (viegoPresenceSigil) viegoPresenceSigil.classList.remove('hidden');
      });
      if (viegoPresenceImg.complete && viegoPresenceImg.naturalWidth > 0) {
        viegoPresenceImg.classList.remove('hidden');
        if (viegoPresenceSigil) viegoPresenceSigil.classList.add('hidden');
      }
    }

    var tiltSlider = document.getElementById('tilt-slider');
    var tiltReadout = document.getElementById('tilt-readout');
    var tiltBadge = document.getElementById('tilt-badge');
    var tiltHint = document.getElementById('tilt-hint');

    var muteBtn = document.getElementById('mute-btn');
    var muteIconOn = document.getElementById('mute-icon-on');
    var muteIconOff = document.getElementById('mute-icon-off');
    var volumeSlider = document.getElementById('volume-slider');

    var openLedgerBtn = document.getElementById('open-ledger-btn');
    var openVaultBtn = document.getElementById('open-vault-btn');

    var openTributeBtn = document.getElementById('open-tribute-btn');
    var tributeFabLabel = document.getElementById('tribute-fab-label');
    var tributeBackdrop = document.getElementById('tribute-backdrop');
    var closeTributeBtn = document.getElementById('close-tribute-btn');
    var tributeKofiLink = document.getElementById('tribute-kofi-link');

    var mistFeedSection = document.getElementById('mist-feed-section');
    var mistFeedList = document.getElementById('mist-feed-list');
    var mistFeedScope = document.getElementById('mist-feed-scope');
    var mistFeedToggle = document.getElementById('mist-feed-toggle');
    var mistFeedToggleLabel = document.getElementById('mist-feed-toggle-label');
    var FEED_COLLAPSED_KEY = 'soul_harvester_feed_collapsed_v1';
    var feedCollapsed = false;
    try {
      feedCollapsed = localStorage.getItem(FEED_COLLAPSED_KEY) === '1';
    } catch (_err) {
      feedCollapsed = false;
    }
    var feedPollId = null;
    var dailyTickId = null;

    var soulStore = new ns.SoulStoreService();
    var shield = new ns.SoulShieldRegistry(ns.SOUL_SHIELD, soulStore);

    var mistCanvas = new ns.MistCanvasController(document.getElementById('mist-canvas'));
    var lantern = new ns.LanternController();

    var profile = new ns.ProfileController({
      store: soulStore,
      getCurrentRegion: function () {
        return state.region;
      },
      onProfileChange: function (activeProfile) {
        if (activeProfile && activeProfile.region) {
          setRegion(activeProfile.region);
        }
      },
      onReapTarget: function (target) {
        if (!target || !target.riotId) return;
        summonerInput.value = target.riotId;
        syncMirrorForInput(summonerInput);
        if (target.region) setRegion(target.region);
        if (target.offense) {
          offenseInput.value = target.offense;
          syncMirrorForInput(offenseInput);
          renderOffensePills();
        }
        showReapFeedback('');
        summonerInput.focus();
      },
    });

    var vault = new ns.VaultController({
      store: soulStore,
      shield: shield,
      profile: profile,
      getCurrentRegion: function () {
        return state.region;
      },
      onLoadTarget: function (riotId, regionId) {
        summonerInput.value = riotId;
        syncMirrorForInput(summonerInput);
        if (regionId) setRegion(regionId);
        summonerInput.focus();
      },
    });

    function isRitualUnlocked(ritual) {
      if (!ritual || !ritual.utcWindow || !ns.getRitualWindowState) return true;
      return ns.getRitualWindowState(ritual).unlocked;
    }

    function getSelectedRitual() {
      var found =
        ns.RITUALS.find(function (r) {
          return r.id === state.selectedRitualId;
        }) || ns.RITUALS[0];
      if (!isRitualUnlocked(found)) {
        state.selectedRitualId = ns.RITUALS[0].id;
        return ns.RITUALS[0];
      }
      return found;
    }

    var ledger;

    var reapStage = new ns.ReapStageController({
      onClose: function () {
        state.isReaping = false;
        syncViegoPresence();
        syncLantern();
      },
      onReapAnother: function () {
        state.isReaping = false;
        summonerInput.value = '';
        offenseInput.value = '';
        syncMirrorForInput(summonerInput);
        syncMirrorForInput(offenseInput);
        renderOffensePills();
        syncLantern();
        setTimeout(function () {
          summonerInput.focus();
        }, 60);
      },
      onShieldExpired: function (shieldData) {
        if (!shieldData) return;
        var rec = shieldData.status.record;
        if (rec.region) setRegion(rec.region);
        executeReap(rec.riotId, offenseInput.value, shieldData.ritual);
      },
      onViegoExplosion: function () {
        mistCanvas.triggerBurst('viego_explosion');
        syncViegoPresence();
        syncLantern();
      },
    });

    ledger = new ns.LedgerController({
      onChange: function () {
        syncLantern();
      },
      getReaperRiotId: function () {
        var activeProfile = profile && profile.getProfile ? profile.getProfile() : null;
        return activeProfile ? activeProfile.username : null;
      },
      onReReap: function (entry) {
        var ritualObj =
          ns.RITUALS.find(function (r) {
            return r.id === entry.ritualId;
          }) || getSelectedRitual();
        if (!isRitualUnlocked(ritualObj)) {
          ritualObj = getSelectedRitual();
        }

        ledger.close();
        summonerInput.value = entry.name;
        offenseInput.value = entry.offense || '';
        syncMirrorForInput(summonerInput);
        syncMirrorForInput(offenseInput);
        state.selectedRitualId = ritualObj.id;
        if (entry.region) setRegion(entry.region);
        renderOffensePills();
        renderRitualCards();
        executeReap(entry.name, entry.offense || '', ritualObj);
      },
    });

    function isViegoModeActive() {
      return Boolean(shield && typeof shield.getViegoState === 'function' && shield.getViegoState().active);
    }

    var viegoIdleTimerId = null;
    var viegoSpeakGlowTimerId = null;

    function clearViegoIdleVoiceTimer() {
      if (viegoIdleTimerId) {
        clearTimeout(viegoIdleTimerId);
        viegoIdleTimerId = null;
      }
    }

    function isSanctumIdleForViego() {
      if (!isViegoModeActive()) return false;
      if (!document.body || !document.body.classList.contains('viego-active')) return false;
      if (document.body.classList.contains('viego-intervening')) return false;
      if (document.hidden || state.isReaping) return false;
      if (document.querySelector('.reap-overlay:not(.hidden), .drawer-backdrop:not(.hidden), .modal-backdrop:not(.hidden)')) {
        return false;
      }
      return true;
    }

    function scheduleViegoIdleVoice(isSubsequent) {
      clearViegoIdleVoiceTimer();
      if (!isViegoModeActive() || document.hidden) return;
      // First idle line after 40-70s of stillness; subsequent lines after 60-110s of stillness
      var minMs = isSubsequent ? 60000 : 40000;
      var spreadMs = isSubsequent ? 50000 : 30000;
      var waitMs = Math.round(minMs + Math.random() * spreadMs);
      viegoIdleTimerId = setTimeout(function () {
        viegoIdleTimerId = null;
        if (!isViegoModeActive() || document.hidden) return;
        if (!isSanctumIdleForViego()) {
          scheduleViegoIdleVoice(false);
          return;
        }
        var spoke = Boolean(ns.audio && ns.audio.playViegoIdleVoice && ns.audio.playViegoIdleVoice());
        if (spoke && viegoPresenceEl) {
          viegoPresenceEl.classList.add('viego-speaking');
          if (viegoSpeakGlowTimerId) clearTimeout(viegoSpeakGlowTimerId);
          viegoSpeakGlowTimerId = setTimeout(function () {
            viegoSpeakGlowTimerId = null;
            if (viegoPresenceEl) viegoPresenceEl.classList.remove('viego-speaking');
          }, 4200);
        }
        scheduleViegoIdleVoice(spoke);
      }, waitMs);
    }

    function onUserActivityForViegoIdle() {
      if (!isViegoModeActive()) return;
      scheduleViegoIdleVoice(false);
    }

    ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'].forEach(function (evtName) {
      window.addEventListener(evtName, onUserActivityForViegoIdle, { passive: true });
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        clearViegoIdleVoiceTimer();
      } else if (isViegoModeActive()) {
        scheduleViegoIdleVoice(false);
      }
    });

    function syncViegoPresence() {
      var vState = shield && typeof shield.getViegoState === 'function' ? shield.getViegoState() : { active: false };
      var active = Boolean(vState && vState.active);
      // Wait until the Sovereign's Domination explosion completes before activating the persistent Sanctum presence
      if (reapStage && reapStage.phase === 'viego_domination') {
        return;
      }
      var prevActive = document.body.classList.contains('viego-active');
      document.body.classList.toggle('viego-active', active);

      if (viegoModeBanner) {
        viegoModeBanner.classList.toggle('hidden', !active);
      }
      if (active && viegoModeMeta) {
        var remMs = Math.max(0, (vState.resetAt || Date.now()) - Date.now());
        var remStr = ns.formatCountdown ? ns.formatCountdown(remMs) : '';
        var reapsLeft = typeof vState.remainingReaps === 'number' ? vState.remainingReaps : 0;
        viegoModeMeta.textContent =
          '10% Double Souls (+2) \u00B7 ' +
          reapsLeft +
          (reapsLeft === 1 ? ' reap left' : ' reaps left') +
          (remStr ? ' \u00B7 ' + remStr : '');
      }
      if (prevActive !== active) {
        if (active) {
          scheduleViegoIdleVoice(false);
        } else {
          clearViegoIdleVoiceTimer();
          if (viegoPresenceEl) viegoPresenceEl.classList.remove('viego-speaking');
        }
        syncLantern();
      } else if (active && !viegoIdleTimerId && !document.hidden) {
        scheduleViegoIdleVoice(false);
      }
    }

    function syncLantern() {
      var ritual = getSelectedRitual();
      var viegoActive = isViegoModeActive();
      var effectiveAccent = viegoActive
        ? ((ns.VIEGO_EVENT && ns.VIEGO_EVENT.accent) || '#138a6b')
        : ritual.accent;
      document.documentElement.style.setProperty('--ritual-accent', effectiveAccent);
      mistCanvas.setAccent(effectiveAccent);
      lantern.update({
        soulCount: ledger.getTotalReaps(),
        tiltLevel: state.tiltValue,
        accent: effectiveAccent,
        viegoActive: viegoActive,
        isReaping: state.isReaping,
      });
    }

    function syncTiltUI() {
      var meta = ns.getTiltMeta(state.tiltValue);
      var pct = ((state.tiltValue - 1) / 9) * 100;

      tiltSlider.value = String(state.tiltValue);
      tiltSlider.style.setProperty('--tilt-pct', pct.toFixed(2) + '%');
      tiltSlider.className = 'tilt-slider tier-' + meta.tier;

      tiltReadout.textContent = state.tiltValue + '/10';
      tiltBadge.textContent = meta.label;
      tiltBadge.className = 'tilt-badge tier-' + meta.tier;
      tiltHint.textContent = meta.hint;

      mistCanvas.setTiltLevel(state.tiltValue);
      syncLantern();
    }

    function renderOffensePills() {
      var currentOffense = offenseInput.value;
      offensePillsEl.innerHTML = ns.OFFENSE_TAGS.map(function (tag) {
        var selected = currentOffense === tag ? ' selected' : '';
        return (
          '<button type="button" class="offense-pill' +
          selected +
          '" data-tag="' +
          ns.escapeHtml(tag) +
          '">' +
          ns.escapeHtml(tag) +
          '</button>'
        );
      }).join('');

      offensePillsEl.querySelectorAll('.offense-pill').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var tag = btn.getAttribute('data-tag');
          if (offenseInput.value === tag) {
            cancelTypewriter(offenseInput);
            offenseInput.value = '';
            syncMirrorForInput(offenseInput);
            renderOffensePills();
          } else {
            typewriterFill(offenseInput, tag, 18, renderOffensePills);
          }
        });
      });
    }

    var timedRitualLockCache = {};

    function buildTimedRitualCountdownText(ritual, winState) {
      var fmt = ns.formatCountdown || function (ms) { return Math.ceil(ms / 1000) + 's'; };
      if (winState.unlocked) {
        return 'Active until 03:00 UTC · ' + fmt(winState.remainingMs) + ' left';
      }
      return 'Mordekaiser is coming in ' + fmt(winState.untilUnlockMs);
    }

    function renderRitualCards() {
      var selected = getSelectedRitual();
      reapCtaBtn.style.setProperty('--cta-accent', selected.accent);

      ritualGridEl.innerHTML = ns.RITUALS.map(function (ritual) {
        var winState = ns.getRitualWindowState ? ns.getRitualWindowState(ritual) : { unlocked: true, remainingMs: 0, untilUnlockMs: 0 };
        var locked = Boolean(ritual.utcWindow && !winState.unlocked);
        if (ritual.utcWindow) {
          timedRitualLockCache[ritual.id] = locked;
        }
        var active = !locked && ritual.id === state.selectedRitualId ? ' active' : '';
        var specialClass = ritual.special ? ' ritual-card-special' : '';
        var lockClass = locked ? ' ritual-locked' : ritual.utcWindow ? ' ritual-unlocked' : '';

        var specialBadge = '';
        if (ritual.utcWindow) {
          if (locked) {
            specialBadge = '<span class="ritual-window-pill locked-pill">00:00–03:00 UTC</span>';
          } else {
            specialBadge =
              '<span class="ritual-window-pill live-pill" data-ritual-countdown="' +
              ritual.id +
              '">' +
              ns.escapeHtml(buildTimedRitualCountdownText(ritual, winState)) +
              '</span>';
          }
        }

        var chainsOverlay = locked
          ? '<div class="ritual-chains-overlay" aria-hidden="true">' +
            '  <svg class="ritual-chains-svg" viewBox="0 0 400 120" preserveAspectRatio="none">' +
            '    <line x1="-10" y1="14" x2="410" y2="106" class="ritual-chain-core"/>' +
            '    <line x1="-10" y1="14" x2="410" y2="106" class="ritual-chain-links"/>' +
            '    <line x1="410" y1="14" x2="-10" y2="106" class="ritual-chain-core"/>' +
            '    <line x1="410" y1="14" x2="-10" y2="106" class="ritual-chain-links"/>' +
            '  </svg>' +
            '  <div class="ritual-lock-banner">' +
            '    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>' +
            '    <span data-ritual-countdown="' +
            ritual.id +
            '">' +
            ns.escapeHtml(buildTimedRitualCountdownText(ritual, winState)) +
            '</span>' +
            '  </div>' +
            '</div>'
          : '';

        return (
          '<button type="button" class="ritual-card' +
          active +
          specialClass +
          lockClass +
          '" data-ritual="' +
          ritual.id +
          '" style="--card-accent:' +
          ritual.accent +
          '"' +
          (locked ? ' aria-disabled="true" title="' + ns.escapeHtml(buildTimedRitualCountdownText(ritual, winState)) + '"' : '') +
          '>' +
          '  <div class="ritual-card-head">' +
          '    <span class="ritual-icon">' +
          ns.getRitualIconSvg(ritual.id, 18) +
          '</span>' +
          '    <span class="ritual-name">' +
          ns.escapeHtml(ritual.name) +
          '</span>' +
          specialBadge +
          '  </div>' +
          '  <p class="ritual-desc">' +
          ns.escapeHtml(ritual.tagline) +
          '</p>' +
          chainsOverlay +
          '</button>'
        );
      }).join('');

      ritualGridEl.querySelectorAll('.ritual-card').forEach(function (card) {
        card.addEventListener('click', function () {
          var id = card.getAttribute('data-ritual');
          var ritual = ns.RITUALS.find(function (r) {
            return r.id === id;
          });
          if (!ritual) return;
          if (!isRitualUnlocked(ritual)) {
            var winState = ns.getRitualWindowState(ritual);
            showReapFeedback(buildTimedRitualCountdownText(ritual, winState) + ' (00:00–03:00 UTC).', 'warn');
            return;
          }
          state.selectedRitualId = id;
          renderRitualCards();
          syncLantern();
        });
      });
    }

    var mordePreviewActive = false;

    function syncMordeEventAura() {
      var morde = ns.RITUALS.find(function (r) {
        return r.id === 'realm_of_death';
      });
      var active = mordePreviewActive || Boolean(morde && isRitualUnlocked(morde));
      document.body.classList.toggle('morde-event-active', active);
      if (blackMistSurgeBanner) {
        blackMistSurgeBanner.classList.toggle('hidden', !active);
      }
    }

    function syncTimedRituals() {
      if (!ns.getRitualWindowState) return;
      syncMordeEventAura();
      var needsFullRender = false;
      for (var i = 0; i < ns.RITUALS.length; i++) {
        var ritual = ns.RITUALS[i];
        if (!ritual.utcWindow) continue;
        var winState = ns.getRitualWindowState(ritual);
        var locked = !winState.unlocked;
        if (timedRitualLockCache[ritual.id] !== locked) {
          needsFullRender = true;
          break;
        }
        var el = ritualGridEl.querySelector('[data-ritual-countdown="' + ritual.id + '"]');
        if (el) {
          el.textContent = buildTimedRitualCountdownText(ritual, winState);
        }
      }
      if (needsFullRender) {
        renderRitualCards();
        syncLantern();
      }
    }

    function renderHourlyQuota() {
      if (!hourlyQuotaCard || !shield || typeof shield.getHourlyQuotaStatus !== 'function') return;
      var q = shield.getHourlyQuotaStatus();
      var pct = Math.min(100, Math.max(0, (q.used / q.limit) * 100));
      var resetStr = ns.formatCountdown ? ns.formatCountdown(q.retryAfterMs) : '';
      var isFull = q.used >= q.limit;
      var isWarn = !isFull && q.used >= Math.max(1, q.limit - 3);

      if (hourlyQuotaCount) {
        hourlyQuotaCount.textContent = q.used + '/' + q.limit;
      }
      if (hourlyQuotaReset) {
        hourlyQuotaReset.textContent = isFull
          ? 'Limit reached · resets in ' + resetStr
          : 'Resets in ' + resetStr;
      }
      if (hourlyQuotaFill) {
        hourlyQuotaFill.style.width = pct.toFixed(1) + '%';
      }
      hourlyQuotaCard.classList.toggle('quota-warn', isWarn);
      hourlyQuotaCard.classList.toggle('quota-full', isFull);
      hourlyQuotaCard.title =
        q.used +
        ' of ' +
        q.limit +
        ' souls reaped this hour · resets in ' +
        resetStr;
    }

    function startDailyResetWatcher() {
      if (dailyTickId) clearInterval(dailyTickId);
      dailyTickId = setInterval(function () {
        vault.tickDaily(Date.now());
        renderHourlyQuota();
        syncTimedRituals();
        syncViegoPresence();
      }, 1000);
    }

    function shakeInput(wrapEl, inputEl) {
      wrapEl.classList.remove('shake');
      void wrapEl.offsetWidth;
      wrapEl.classList.add('shake');
      setTimeout(function () {
        wrapEl.classList.remove('shake');
      }, 420);
      inputEl.focus();
    }

    function pickShieldQuip() {
      var quips = ns.SHIELD_QUIPS || [];
      return quips[Math.floor(Math.random() * quips.length)] || 'Soul Shielded. Already sealed.';
    }

    var selfReapDeck = [];
    var lastSelfReapQuip = null;
    function pickSelfReapQuip() {
      var pool = ns.SELF_REAP_QUIPS || [];
      if (!pool.length) return 'The Black Mist stares back. You cannot seal your own soul.';
      if (!selfReapDeck.length) {
        var copy = pool.slice();
        for (var i = copy.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = copy[i];
          copy[i] = copy[j];
          copy[j] = tmp;
        }
        if (copy.length > 1 && copy[copy.length - 1] === lastSelfReapQuip) {
          var swap = copy[0];
          copy[0] = copy[copy.length - 1];
          copy[copy.length - 1] = swap;
        }
        selfReapDeck = copy;
      }
      var picked = selfReapDeck.pop();
      lastSelfReapQuip = picked;
      return picked;
    }

    function showReapFeedback(message, tone) {
      if (!reapFeedbackEl) return;
      if (reapFeedbackTimerId) {
        clearTimeout(reapFeedbackTimerId);
        reapFeedbackTimerId = null;
      }
      if (!message) {
        reapFeedbackEl.textContent = '';
        reapFeedbackEl.className = 'form-feedback hidden';
        return;
      }
      reapFeedbackEl.textContent = message;
      reapFeedbackEl.className = 'form-feedback ' + (tone || 'error');
      reapFeedbackTimerId = setTimeout(function () {
        reapFeedbackEl.classList.add('hidden');
      }, 4500);
    }

    function executeReap(rawName, rawOffense, ritualObj) {
      if (state.isReaping) return;
      showReapFeedback('');

      var cleanName = rawName.trim();
      var cleanOffense = ns.sanitizeCrime ? ns.sanitizeCrime(rawOffense) : rawOffense.trim();
      var region = state.region;
      var activeProfile = profile.getProfile();

      // Self-reap Easter egg: block signed-in users from reaping their own Riot ID
      if (activeProfile && activeProfile.key && cleanName) {
        var parsedTarget = ns.normalizeRiotId ? ns.normalizeRiotId(cleanName) : null;
        if (parsedTarget && parsedTarget.key && parsedTarget.key === activeProfile.key) {
          if (ns.audio && typeof ns.audio.playSelfReapBlock === 'function') {
            ns.audio.playSelfReapBlock();
          }
          reapStage.showSelfReap({
            riotId: activeProfile.riotId || parsedTarget.display || cleanName,
            quip: pickSelfReapQuip(),
          });
          return;
        }
      }

      // Soul Shield gate: validate input, enforce rate/hourly limit & 1h cooldown via store adapter.
      shield
        .tryReap(cleanName, ritualObj.id, cleanOffense, region, activeProfile)
        .then(function (attempt) {
          vault.syncRegistryModeBadge();
          renderHourlyQuota();
          if (!attempt.ok) {
            if (attempt.reason === 'kalista_saved') {
              var kalistaCfg = ns.KALISTA_EVENT || {};
              var kalistaQuips = kalistaCfg.quips && kalistaCfg.quips.length ? kalistaCfg.quips : [pickShieldQuip()];
              var kalistaQuip = kalistaQuips[Math.floor(Math.random() * kalistaQuips.length)];
              state.isReaping = false;
              ns.audio.playKalistaFatesCall();
              mistCanvas.triggerBurst('kalista_save');
              ledger.record(attempt.record.riotId, 'kalista_save', cleanOffense, region, state.tiltValue, 0);
              if (soulStore.pushFeedEvent) {
                soulStore
                  .pushFeedEvent({
                    region: region,
                    ritualId: 'kalista_save',
                    crime: 'Saved by Kalista (12h Ward)',
                  })
                  .then(renderMistFeed);
              }
              reapStage.startKalistaSave({
                status: attempt.status,
                ritual: ritualObj,
                offense: cleanOffense,
                quip: kalistaQuip,
                viewerKey: activeProfile ? activeProfile.key : null,
              });
              syncLantern();
            } else if (attempt.reason === 'shielded') {
              var isKalistaShield = Boolean(
                attempt.status &&
                  attempt.status.record &&
                  (attempt.status.record.shieldType === 'kalista' ||
                    attempt.status.record.protectedBy === 'kalista')
              );
              var shieldQuip = pickShieldQuip();
              if (isKalistaShield && ns.KALISTA_EVENT && ns.KALISTA_EVENT.quips && ns.KALISTA_EVENT.quips.length) {
                shieldQuip =
                  ns.KALISTA_EVENT.quips[Math.floor(Math.random() * ns.KALISTA_EVENT.quips.length)];
              }
              state.isReaping = false;
              if (isKalistaShield && ns.audio.playKalistaBlock) {
                ns.audio.playKalistaBlock();
              } else {
                ns.audio.playShieldBlock();
              }
              reapStage.showShielded({
                status: attempt.status,
                ritual: ritualObj,
                quip: shieldQuip,
                viewerKey: activeProfile ? activeProfile.key : null,
              });
              syncLantern();
            } else if (attempt.reason === 'rate_limited' || attempt.reason === 'hourly_limit') {
              showReapFeedback(attempt.message, 'warn');
              shakeInput(summonerInputWrap, summonerInput);
            } else {
              showReapFeedback(attempt.message || 'Speak a valid Riot ID for the lantern.', 'error');
              shakeInput(summonerInputWrap, summonerInput);
            }
            return;
          }

          var displayName = attempt.record.riotId;
          var isKarthus = Boolean(attempt.karthusRequiem);
          var isViegoTrigger = Boolean(attempt.viegoTriggered);
          var isViegoDouble = Boolean(attempt.viegoDouble);
          var isViegoEnded = Boolean(attempt.viegoEnded);
          var wasUnderViego = Boolean(!isViegoTrigger && (attempt.viegoActive || isViegoEnded || isViegoDouble));
          var bonusSouls = isKarthus
            ? Number(attempt.bonusSouls) || 3
            : isViegoDouble
              ? 2
              : Number(attempt.bonusSouls) || 1;
          var effectiveRitualId = isKarthus
            ? 'karthus_requiem'
            : isViegoTrigger
              ? 'viego_domination'
              : ritualObj.id;
          state.isReaping = true;

          if (isKarthus && ns.audio && typeof ns.audio.playKarthusRequiem === 'function') {
            ns.audio.playKarthusRequiem();
          } else if (isViegoTrigger && ns.audio && typeof ns.audio.playViegoDomination === 'function') {
            ns.audio.playViegoDomination();
          } else {
            ns.audio.playRitual(ritualObj.id, state.tiltValue, {
              viegoActive: wasUnderViego,
              viegoDouble: isViegoDouble,
            });
          }
          mistCanvas.triggerBurst(effectiveRitualId);
          if (isViegoDouble) {
            setTimeout(function () {
              mistCanvas.triggerBurst('viego_echo');
            }, 680);
          }
          ledger.record(displayName, effectiveRitualId, cleanOffense, region, state.tiltValue, bonusSouls);
          soulStore.incrementDailyCount(bonusSouls).then(function (data) {
            vault.applyDailyPayload(data);
          });
          var publicSin = ns.getPublicSin ? ns.getPublicSin(cleanOffense) : '';
          if (soulStore.recordLeaderboardHarvest) {
            soulStore
              .recordLeaderboardHarvest({
                wardenName: activeProfile ? activeProfile.username : '',
                crime: publicSin,
                amount: bonusSouls,
              })
              .then(function (data) {
                vault.renderLeaderboard(data);
              });
          }
          profile.recordHarvest({
            targetKey: attempt.record.key,
            targetRiotId: displayName,
            targetRegion: region,
            ritualId: effectiveRitualId,
            crime: cleanOffense,
            bonusSouls: bonusSouls,
            timestamp: attempt.record.reapedAt,
          });
          if (soulStore.pushFeedEvent) {
            var feedRitualId = isViegoDouble ? 'viego_echo' : effectiveRitualId;
            var feedCrime = isKarthus
              ? 'Marked by Requiem (+3)'
              : isViegoTrigger
                ? 'Possessed by the Ruined King'
                : isViegoDouble
                  ? 'Ruined Echo (+2)'
                  : publicSin;
            soulStore
              .pushFeedEvent({
                region: region,
                ritualId: feedRitualId,
                crime: feedCrime,
              })
              .then(renderMistFeed);
          }
          if (!isViegoTrigger) {
            syncViegoPresence();
            syncLantern();
          }

          var stagePayload = {
            targetName: displayName,
            offense: cleanOffense,
            ritual: ritualObj,
            tilt: ns.getTiltMeta(state.tiltValue),
            region: region,
            reaperRiotId: activeProfile ? activeProfile.username : null,
            isRevenge: false,
            bonusSouls: bonusSouls,
            viegoTriggered: isViegoTrigger,
            viegoDouble: isViegoDouble,
            viegoEnded: isViegoEnded,
            timestamp: attempt.record.reapedAt,
            receiptText: ns.buildHarvestReceipt({
              riotId: displayName,
              crime: cleanOffense,
              ritual: isKarthus
                ? {
                    id: 'karthus_requiem',
                    name: 'Requiem',
                    verdict: 'MARKED BY REQUIEM (+3 SOULS)',
                  }
                : isViegoTrigger
                  ? {
                      id: 'viego_domination',
                      name: 'Sovereign\u2019s Domination',
                      verdict: 'POSSESSED BY THE RUINED KING',
                    }
                  : ritualObj,
              viegoDouble: isViegoDouble,
              tiltLevel: state.tiltValue,
              region: region,
              reaperRiotId: activeProfile ? activeProfile.username : null,
              isRevenge: false,
            }),
          };

          if (isKarthus && typeof reapStage.startKarthusRequiem === 'function') {
            reapStage.startKarthusRequiem(stagePayload);
          } else if (isViegoTrigger && typeof reapStage.startViegoDomination === 'function') {
            reapStage.startViegoDomination(stagePayload);
          } else {
            reapStage.start(stagePayload);
          }
        })
        .catch(function () {
          state.isReaping = false;
          showReapFeedback('The Black Mist flickered — try claiming that soul again.', 'error');
        });
    }

    // ---- Region selector ----
    function renderRegionSelect() {
      regionSelect.innerHTML = ns.REGIONS.map(function (r) {
        return (
          '<option value="' + r.id + '"' + (r.id === state.region ? ' selected' : '') + '>' +
          ns.escapeHtml(r.label) +
          '</option>'
        );
      }).join('');
    }

    function setRegion(regionId) {
      var meta = ns.getRegion(regionId);
      if (!meta) return;
      state.region = meta.id;
      if (regionSelect) regionSelect.value = meta.id;
      try {
        localStorage.setItem(REGION_KEY, meta.id);
      } catch (_err) {
        // ignore
      }
    }

    // Event bindings
    tiltSlider.addEventListener('input', function (e) {
      state.tiltValue = Number(e.target.value);
      syncTiltUI();
    });

    offenseInput.addEventListener('input', function () {
      renderOffensePills();
    });

    sampleNameBtn.addEventListener('click', function () {
      var current = summonerInput.value;
      var candidates = ns.SAMPLE_TARGETS.filter(function (s) {
        return s !== current;
      });
      var pick = candidates[Math.floor(Math.random() * candidates.length)] || ns.SAMPLE_TARGETS[0];
      var sampleId = ns.normalizeRiotId(pick);
      var guessed = sampleId ? ns.guessRegionFromTag(sampleId.tag) : null;
      if (guessed) setRegion(guessed);
      typewriterFill(summonerInput, pick, 22);
      if (!offenseInput.value) {
        var sampleSin = ns.OFFENSE_TAGS[Math.floor(Math.random() * ns.OFFENSE_TAGS.length)];
        typewriterFill(offenseInput, sampleSin, 18, renderOffensePills);
      }
      summonerInput.focus();
    });

    reapForm.addEventListener('submit', function (e) {
      e.preventDefault();
      executeReap(summonerInput.value, offenseInput.value, getSelectedRitual());
    });

    var VOLUME_KEY = 'soul_harvester_volume_v1';
    var MUTED_KEY = 'soul_harvester_muted_v1';

    function loadSavedVolume() {
      try {
        var raw = localStorage.getItem(VOLUME_KEY);
        if (raw !== null) {
          var parsed = Number(raw);
          if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) return Math.round(parsed);
        }
      } catch (_err) {
        // ignore
      }
      return 85;
    }

    function loadSavedMuted() {
      try {
        return localStorage.getItem(MUTED_KEY) === '1';
      } catch (_err) {
        return false;
      }
    }

    var savedVol = loadSavedVolume();
    var lastNonZeroVolume = savedVol > 0 ? savedVol : 85;
    state.volume = savedVol;
    state.muted = loadSavedMuted() || savedVol === 0;

    function syncAudioControls() {
      var effectiveVol = state.muted ? 0 : state.volume;
      ns.audio.setVolume(state.volume / 100);
      ns.audio.setMuted(state.muted);

      muteBtn.classList.toggle('muted', state.muted);
      muteBtn.setAttribute('aria-label', state.muted ? 'Unmute sound effects' : 'Mute sound effects');
      muteBtn.title = state.muted ? 'Unmute SFX' : 'Mute SFX';
      muteIconOn.classList.toggle('hidden', state.muted);
      muteIconOff.classList.toggle('hidden', !state.muted);

      if (volumeSlider) {
        volumeSlider.value = String(effectiveVol);
        volumeSlider.style.setProperty('--vol-pct', effectiveVol + '%');
        volumeSlider.title = state.muted ? 'Muted (0%)' : 'Volume: ' + effectiveVol + '%';
      }

      try {
        localStorage.setItem(VOLUME_KEY, String(state.volume));
        localStorage.setItem(MUTED_KEY, state.muted ? '1' : '0');
      } catch (_err) {
        // ignore
      }
    }

    syncAudioControls();

    muteBtn.addEventListener('click', function () {
      if (state.muted) {
        state.muted = false;
        if (state.volume === 0) state.volume = lastNonZeroVolume || 85;
      } else {
        state.muted = true;
      }
      syncAudioControls();
    });

    if (volumeSlider) {
      volumeSlider.addEventListener('input', function (e) {
        var nextVol = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
        state.volume = nextVol;
        if (nextVol > 0) {
          lastNonZeroVolume = nextVol;
          state.muted = false;
        } else {
          state.muted = true;
        }
        syncAudioControls();
      });
    }

    openLedgerBtn.addEventListener('click', function () {
      ledger.open();
    });

    openVaultBtn.addEventListener('click', function () {
      vault.open('leaderboard');
    });

    var lastTributeFocusEl = null;

    function openTribute() {
      if (!tributeBackdrop) return;
      lastTributeFocusEl = document.activeElement;
      tributeBackdrop.classList.remove('hidden');
      if (closeTributeBtn && typeof closeTributeBtn.focus === 'function') {
        closeTributeBtn.focus();
      }
    }

    function closeTribute() {
      if (!tributeBackdrop) return;
      tributeBackdrop.classList.add('hidden');
      if (lastTributeFocusEl && typeof lastTributeFocusEl.focus === 'function') {
        try {
          lastTributeFocusEl.focus();
        } catch (_err) {
          // ignore
        }
        lastTributeFocusEl = null;
      }
    }

    if (ns.KOFI) {
      if (tributeFabLabel && ns.KOFI.label) {
        tributeFabLabel.textContent = ns.KOFI.label;
      }
      if (tributeKofiLink && ns.KOFI.url) {
        tributeKofiLink.href = ns.KOFI.url;
      }
    }

    if (openTributeBtn) {
      openTributeBtn.addEventListener('click', function () {
        openTribute();
      });
    }

    if (closeTributeBtn) {
      closeTributeBtn.addEventListener('click', function () {
        closeTribute();
      });
    }

    if (tributeBackdrop) {
      tributeBackdrop.addEventListener('click', function (e) {
        if (e.target === tributeBackdrop) {
          closeTribute();
        }
      });
    }

    // ---- Live "Whispers from the Mist" Feed ----
    function formatFeedAge(ts) {
      var diffSec = Math.max(1, Math.floor((Date.now() - (ts || Date.now())) / 1000));
      if (diffSec < 60) return 'just now';
      var diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return diffMin + 'm ago';
      var diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return diffHr + 'h ago';
      return Math.floor(diffHr / 24) + 'd ago';
    }

    function renderMistFeed(payload) {
      if (!mistFeedList) return;
      var items = payload && Array.isArray(payload.items) ? payload.items : [];
      var isGlobal = payload && payload.scope === 'global';

      if (mistFeedScope) {
        mistFeedScope.textContent = isGlobal ? 'Global · Live' : 'Local';
        mistFeedScope.classList.toggle('is-global', isGlobal);
      }

      if (!items.length) {
        mistFeedList.innerHTML =
          '<li class="mist-feed-empty">The Black Mist is quiet... claim a soul to send the first whisper.</li>';
        return;
      }

      mistFeedList.innerHTML = items
        .map(function (item) {
          var isKalistaItem = item.ritualId === 'kalista_save';
          var isKarthusItem = item.ritualId === 'karthus_requiem';
          var isViegoItem = item.ritualId === 'viego_domination' || item.ritualId === 'viego_echo';
          var ritual = isKalistaItem
            ? {
                id: 'kalista_save',
                shortLabel: 'Fate\u2019s Call',
                accent: (ns.KALISTA_EVENT && ns.KALISTA_EVENT.accent) || '#17c3d1',
              }
            : isKarthusItem
              ? {
                  id: 'karthus_requiem',
                  shortLabel: 'Requiem',
                  accent: (ns.KARTHUS_EVENT && ns.KARTHUS_EVENT.accent) || '#16804a',
                }
              : isViegoItem
                ? {
                    id: item.ritualId,
                    shortLabel: item.ritualId === 'viego_echo' ? 'Ruined Echo' : 'Ruination',
                    accent: (ns.VIEGO_EVENT && ns.VIEGO_EVENT.accent) || '#138a6b',
                  }
                : ns.RITUALS.find(function (r) {
                    return r.id === item.ritualId;
                  }) || ns.RITUALS[0];
          var regionMeta = ns.getRegion ? ns.getRegion(item.region) : null;
          var regionLabel = regionMeta ? regionMeta.label : String(item.region || '').toUpperCase();
          var fallbackWhispers = {
            lantern: 'Dragged behind emerald glass',
            shatter: 'Cleaved into crimson mist',
            iron_curse: 'Stamped with Iron IV runes',
            perma_mute: '? pings revoked in silence',
            realm_of_death: 'Sent on a one-way trip to Brazil',
            kalista_save: 'Saved by Kalista (12h Ward)',
            karthus_requiem: 'Marked by Requiem (+3)',
            viego_domination: 'Possessed by the Ruined King',
            viego_echo: 'Ruined Echo (+2)',
          };
          var crimeHtml = item.crime
            ? '<span class="mist-feed-crime">&ldquo;' + ns.escapeHtml(item.crime) + '&rdquo;</span>'
            : '<span class="mist-feed-crime mist-feed-silent">' +
              ns.escapeHtml(fallbackWhispers[item.ritualId] || 'Sealed in the lantern') +
              '</span>';

          return (
            '<li class="mist-feed-item' +
            (isKalistaItem ? ' is-kalista' : '') +
            (isKarthusItem ? ' is-karthus' : '') +
            (isViegoItem ? ' is-viego' : '') +
            '" style="--feed-accent:' +
            ritual.accent +
            '">' +
            '  <span class="mist-feed-ritual">' +
            ns.escapeHtml(ritual.shortLabel) +
            '</span>' +
            (regionLabel ? '  <span class="mist-feed-region">' + ns.escapeHtml(regionLabel) + '</span>' : '') +
            '  ' + crimeHtml +
            '  <span class="mist-feed-age">' +
            ns.escapeHtml(formatFeedAge(item.timestamp)) +
            '</span>' +
            '</li>'
          );
        })
        .join('');
    }

    function refreshMistFeed() {
      if (!soulStore.getRecentFeed) return Promise.resolve();
      return soulStore.getRecentFeed().then(renderMistFeed);
    }

    function syncMistFeedCollapsed() {
      if (mistFeedSection) {
        mistFeedSection.classList.toggle('is-collapsed', feedCollapsed);
      }
      if (mistFeedList) {
        mistFeedList.classList.toggle('hidden', feedCollapsed);
      }
      if (mistFeedToggle) {
        mistFeedToggle.setAttribute('aria-expanded', String(!feedCollapsed));
      }
      if (mistFeedToggleLabel) {
        mistFeedToggleLabel.textContent = feedCollapsed ? 'Show' : 'Hide';
      }
    }

    if (mistFeedToggle) {
      mistFeedToggle.addEventListener('click', function () {
        feedCollapsed = !feedCollapsed;
        try {
          localStorage.setItem(FEED_COLLAPSED_KEY, feedCollapsed ? '1' : '0');
        } catch (_err) {
          // ignore
        }
        syncMistFeedCollapsed();
        if (!feedCollapsed) {
          refreshMistFeed();
        }
      });
    }

    function startMistFeedPoller() {
      if (feedPollId) clearInterval(feedPollId);
      feedPollId = setInterval(function () {
        if (!feedCollapsed && !document.hidden) {
          refreshMistFeed();
        }
      }, 50000);
    }

    var regionFlashTimerId = null;

    function autoDetectRegionFromInput(rawVal) {
      if (!rawVal || !ns.normalizeRiotId || !ns.guessRegionFromTag) return;
      var parsed = ns.normalizeRiotId(rawVal);
      if (!parsed || !parsed.hasTag || !parsed.tag) return;
      var guessed = ns.guessRegionFromTag(parsed.tag);
      if (guessed && guessed !== state.region) {
        setRegion(guessed);
        if (regionSelect) {
          regionSelect.classList.remove('region-auto-flash');
          void regionSelect.offsetWidth;
          regionSelect.classList.add('region-auto-flash');
          if (regionFlashTimerId) clearTimeout(regionFlashTimerId);
          regionFlashTimerId = setTimeout(function () {
            regionSelect.classList.remove('region-auto-flash');
          }, 900);
        }
      }
    }

    summonerInput.addEventListener('input', function () {
      showReapFeedback('');
      autoDetectRegionFromInput(summonerInput.value);
    });

    summonerInput.addEventListener('paste', function (e) {
      if (!ns.cleanLeagueChatPaste || !e.clipboardData) return;
      var rawText = e.clipboardData.getData('text');
      if (!rawText) return;
      var cleaned = ns.cleanLeagueChatPaste(rawText);
      if (!cleaned) return;
      if (cleaned !== rawText.trim()) {
        e.preventDefault();
        summonerInput.value = cleaned.slice(0, 42);
        syncMirrorForInput(summonerInput);
        showReapFeedback('');
        autoDetectRegionFromInput(summonerInput.value);
      } else {
        setTimeout(function () {
          autoDetectRegionFromInput(summonerInput.value);
        }, 0);
      }
    });

    if (copyBountyLinkBtn) {
      var bountyResetId = null;
      copyBountyLinkBtn.addEventListener('click', function () {
        var validation = ns.validateRiotId ? ns.validateRiotId(summonerInput.value) : { ok: Boolean(summonerInput.value.trim()), id: { display: summonerInput.value.trim() } };
        if (!validation.ok || !validation.id) {
          showReapFeedback(validation.message || 'Enter a Riot ID first to copy a bounty link.', 'error');
          shakeInput(summonerInputWrap, summonerInput);
          return;
        }
        var cleanCrime = ns.sanitizeCrime ? ns.sanitizeCrime(offenseInput.value) : offenseInput.value.trim();
        var ritualObj = getSelectedRitual();
        var link = ns.buildReapLink({
          target: validation.id.display,
          region: state.region,
          crime: cleanCrime,
          ritual: ritualObj ? ritualObj.id : undefined,
        });
        ns.copyText(link).then(function (ok) {
          copyBountyLinkBtn.classList.toggle('copied', ok);
          if (copyBountyLinkLabel) {
            copyBountyLinkLabel.textContent = ok ? 'Bounty Copied!' : 'Copy Failed';
          }
          if (bountyResetId) clearTimeout(bountyResetId);
          bountyResetId = setTimeout(function () {
            copyBountyLinkBtn.classList.remove('copied');
            if (copyBountyLinkLabel) copyBountyLinkLabel.textContent = 'Copy Bounty Link';
          }, 2200);
        });
      });
    }

    regionSelect.addEventListener('change', function () {
      setRegion(regionSelect.value);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (tributeBackdrop && !tributeBackdrop.classList.contains('hidden')) {
        closeTribute();
      } else if (profile.isOpen()) {
        profile.close();
      } else if (vault.isOpen()) {
        vault.close();
      } else if (ledger.isOpen()) {
        ledger.close();
      } else if (reapStage.isOpen() && reapStage.isDismissable()) {
        reapStage.close();
      }
    });

    function applyUrlParams() {
      if (typeof URLSearchParams === 'undefined' || !window.location || !window.location.search) {
        return;
      }
      var params = new URLSearchParams(window.location.search);
      var checkParam = String(params.get('check') || '').trim().toLowerCase();
      var rawTarget = params.get('target');
      var rawRegion = params.get('region');
      var rawCrime = params.get('crime');
      var rawRitual = params.get('ritual');

      var didPrefillTarget = false;

      if (rawRegion && ns.getRegion && ns.getRegion(rawRegion)) {
        setRegion(rawRegion);
      }

      if (rawTarget && ns.validateRiotId) {
        var validated = ns.validateRiotId(rawTarget);
        if (validated.ok && validated.id) {
          summonerInput.value = validated.id.display;
          syncMirrorForInput(summonerInput);
          didPrefillTarget = true;
          if (!rawRegion && validated.id.tag && ns.guessRegionFromTag) {
            var guessed = ns.guessRegionFromTag(validated.id.tag);
            if (guessed) setRegion(guessed);
          }
        }
      }

      if (rawCrime !== null) {
        var safeCrime = ns.sanitizeCrime ? ns.sanitizeCrime(rawCrime) : String(rawCrime).trim().slice(0, 60);
        if (safeCrime) {
          offenseInput.value = safeCrime;
          syncMirrorForInput(offenseInput);
          renderOffensePills();
        }
      }

      if (rawRitual && ns.RITUALS) {
        var matchedRitual = ns.RITUALS.find(function (r) {
          return r.id === String(rawRitual).trim().toLowerCase();
        });
        if (matchedRitual && isRitualUnlocked(matchedRitual)) {
          state.selectedRitualId = matchedRitual.id;
          renderRitualCards();
          syncLantern();
        }
      }

      if (didPrefillTarget && summonerInputWrap) {
        summonerInputWrap.classList.remove('prefill-highlight');
        void summonerInputWrap.offsetWidth;
        summonerInputWrap.classList.add('prefill-highlight');
        setTimeout(function () {
          summonerInputWrap.classList.remove('prefill-highlight');
        }, 2800);
      }

      if (checkParam === 'profile') {
        profile.open();
      } else if (didPrefillTarget) {
        setTimeout(function () {
          summonerInput.focus();
          if (typeof summonerInput.select === 'function') {
            summonerInput.select();
          }
        }, 80);
      }
    }

    // Dev/preview helper so the owner can test Kalista's Fate's Call animation anytime in console
    ns.previewKalista = function (sampleName) {
      var target = String(sampleName || summonerInput.value || 'Yasuo010Spike#EUW').trim();
      var id = ns.normalizeRiotId ? ns.normalizeRiotId(target) : { key: target.toLowerCase(), display: target };
      var now = Date.now();
      var kalistaCfg = ns.KALISTA_EVENT || { protectionHours: 12, quips: ['Kalista intervened!'] };
      var mockRecord = {
        key: id.key,
        riotId: id.display,
        region: state.region,
        reapedAt: now,
        protectedAt: now,
        shieldUntil: now + (kalistaCfg.protectionHours || 12) * 60 * 60 * 1000,
        shieldType: 'kalista',
        protectedBy: 'kalista',
        reapCount: 0,
        lastCrime: offenseInput.value || '0/10 Powerspike',
        lastRitual: getSelectedRitual().id,
      };
      ns.audio.playKalistaFatesCall();
      mistCanvas.triggerBurst('kalista_save');
      reapStage.startKalistaSave({
        status: { id: id, status: 'shielded', record: mockRecord, remainingMs: mockRecord.shieldUntil - now },
        ritual: getSelectedRitual(),
        offense: mockRecord.lastCrime,
        quip: kalistaCfg.quips[Math.floor(Math.random() * kalistaCfg.quips.length)],
        viewerKey: null,
      });
    };

    // Dev/preview helper so the owner can test Karthus's Requiem (+3 Souls) animation anytime in console
    ns.previewKarthus = function (sampleName) {
      var target = String(sampleName || summonerInput.value || 'Yasuo010Spike#EUW').trim();
      var id = ns.normalizeRiotId ? ns.normalizeRiotId(target) : { key: target.toLowerCase(), display: target };
      var cleanOff = offenseInput.value || '0/10 Powerspike';
      var activeProfile = profile && profile.getProfile ? profile.getProfile() : null;
      if (ns.audio && typeof ns.audio.playKarthusRequiem === 'function') {
        ns.audio.playKarthusRequiem();
      }
      mistCanvas.triggerBurst('karthus_requiem');
      reapStage.startKarthusRequiem({
        targetName: id.display,
        offense: cleanOff,
        ritual: getSelectedRitual(),
        tilt: ns.getTiltMeta(state.tiltValue),
        region: state.region,
        reaperRiotId: activeProfile ? activeProfile.username : null,
        isRevenge: false,
        bonusSouls: 3,
        timestamp: Date.now(),
        receiptText: ns.buildHarvestReceipt({
          riotId: id.display,
          crime: cleanOff,
          ritual: { id: 'karthus_requiem', name: 'Requiem', verdict: 'MARKED BY REQUIEM (+3 SOULS)' },
          tiltLevel: state.tiltValue,
          region: state.region,
          reaperRiotId: activeProfile ? activeProfile.username : null,
          isRevenge: false,
        }),
      });
    };

    // Dev/preview helper so the owner can test Viego's Sovereign's Domination + persistent Ruined King Mode anytime
    ns.previewViego = function (sampleName) {
      var target = String(sampleName || summonerInput.value || 'Yasuo010Spike#EUW').trim();
      var id = ns.normalizeRiotId ? ns.normalizeRiotId(target) : { key: target.toLowerCase(), display: target };
      var cleanOff = offenseInput.value || '0/10 Powerspike';
      var activeProfile = profile && profile.getProfile ? profile.getProfile() : null;
      var q = shield.getHourlyQuotaStatus();
      // Reset visual state first so Viego doesn't appear before the 10-line convergence & explosion
      document.body.classList.remove('viego-active');
      var nextState = {
        active: true,
        hourBucket: q.hourBucket,
        resetAt: q.resetAt,
        triggeredAt: Date.now(),
        triggeredTarget: id.display,
        doubleProcs: 0,
        reapsUnderViego: 0,
        remainingReaps: Math.max(1, q.remaining),
      };
      shield.saveViegoState(nextState);
      if (ns.audio && typeof ns.audio.playViegoDomination === 'function') {
        ns.audio.playViegoDomination();
      }
      mistCanvas.triggerBurst('viego_domination');
      reapStage.startViegoDomination({
        targetName: id.display,
        offense: cleanOff,
        ritual: getSelectedRitual(),
        tilt: ns.getTiltMeta(state.tiltValue),
        region: state.region,
        reaperRiotId: activeProfile ? activeProfile.username : null,
        isRevenge: false,
        bonusSouls: 1,
        viegoTriggered: true,
        timestamp: Date.now(),
        receiptText: ns.buildHarvestReceipt({
          riotId: id.display,
          crime: cleanOff,
          ritual: {
            id: 'viego_domination',
            name: 'Sovereign\u2019s Domination',
            verdict: 'POSSESSED BY THE RUINED KING',
          },
          tiltLevel: state.tiltValue,
          region: state.region,
          reaperRiotId: activeProfile ? activeProfile.username : null,
          isRevenge: false,
        }),
      });
    };

    ns.clearViego = function () {
      if (shield && typeof shield.clearViegoState === 'function') {
        shield.clearViegoState();
      }
      syncViegoPresence();
      syncLantern();
    };

    if (ns.isLocalDevHost && ns.isLocalDevHost()) {
      ns.resetLocalLimits = function () {
        try {
          localStorage.removeItem('soul_harvester_hourly_limit_v1');
          localStorage.removeItem('soul_harvester_shield_v1');
        } catch (_err) {
          // ignore
        }
        if (shield && shield.reapLimiter) {
          shield.reapLimiter.timestamps = [];
        }
        renderHourlyQuota();
        syncViegoPresence();
      };
    }

    // Dev/preview helper: immediately previews a Viego Ruined Echo (+2 Souls) double reap with Viego's signature
    ns.previewViegoDouble = function (sampleName) {
      var target = String(sampleName || summonerInput.value || 'Yasuo010Spike#EUW').trim();
      var id = ns.normalizeRiotId ? ns.normalizeRiotId(target) : { key: target.toLowerCase(), display: target };
      var cleanOff = offenseInput.value || '0/10 Powerspike';
      var activeProfile = profile && profile.getProfile ? profile.getProfile() : null;
      var ritualObj = getSelectedRitual();

      // Ensure Ruined King Mode is active on the Sanctum during the preview
      if (!isViegoModeActive()) {
        var q = shield.getHourlyQuotaStatus();
        shield.saveViegoState({
          active: true,
          hourBucket: q.hourBucket,
          resetAt: q.resetAt,
          triggeredAt: Date.now(),
          triggeredTarget: id.display,
          doubleProcs: 1,
          reapsUnderViego: 1,
          remainingReaps: Math.max(1, q.remaining),
        });
        syncViegoPresence();
        syncLantern();
      }

      ns.audio.playRitual(ritualObj.id, state.tiltValue, {
        viegoActive: true,
        viegoDouble: true,
      });
      mistCanvas.triggerBurst(ritualObj.id);
      setTimeout(function () {
        mistCanvas.triggerBurst('viego_echo');
      }, 680);

      reapStage.start({
        targetName: id.display,
        offense: cleanOff,
        ritual: ritualObj,
        tilt: ns.getTiltMeta(state.tiltValue),
        region: state.region,
        reaperRiotId: activeProfile ? activeProfile.username : null,
        isRevenge: false,
        bonusSouls: 2,
        viegoTriggered: false,
        viegoDouble: true,
        viegoEnded: false,
        timestamp: Date.now(),
        receiptText: ns.buildHarvestReceipt({
          riotId: id.display,
          crime: cleanOff,
          ritual: ritualObj,
          viegoDouble: true,
          tiltLevel: state.tiltValue,
          region: state.region,
          reaperRiotId: activeProfile ? activeProfile.username : null,
          isRevenge: false,
        }),
      });
    };

    // Dev/preview helpers to inspect Mordekaiser's event presence anytime outside 00:00-03:00 UTC
    ns.previewMorde = function () {
      mordePreviewActive = true;
      syncMordeEventAura();
      syncLantern();
    };

    ns.clearMorde = function () {
      mordePreviewActive = false;
      syncMordeEventAura();
      syncLantern();
    };

    // ---- Letter-by-Letter Spectral Typing Animation across all site inputs ----
    var typewriterTimers = new WeakMap();
    var mirrorRecords = new WeakMap();
    var prefersReducedTyping =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function cancelTypewriter(input) {
      if (!input) return;
      var t = typewriterTimers.get(input);
      if (t) {
        clearTimeout(t);
        typewriterTimers.delete(input);
      }
    }

    function ensureMirror(input) {
      if (!input) return null;
      var existing = mirrorRecords.get(input);
      if (existing && existing.mirror && existing.mirror.parentNode) {
        return existing;
      }

      var host = input.parentNode;
      if (!host) return null;
      if (!host.classList.contains('input-wrap') && !host.classList.contains('typing-mirror-host')) {
        var wrapper = document.createElement('div');
        wrapper.className = 'typing-mirror-host';
        host.insertBefore(wrapper, input);
        wrapper.appendChild(input);
        host = wrapper;
      } else {
        host.classList.add('typing-mirror-host');
      }

      var mirror = document.createElement('div');
      mirror.className = 'typing-mirror';
      mirror.setAttribute('aria-hidden', 'true');
      var inner = document.createElement('span');
      inner.className = 'typing-mirror-inner';
      mirror.appendChild(inner);

      if (input.nextSibling) {
        host.insertBefore(mirror, input.nextSibling);
      } else {
        host.appendChild(mirror);
      }

      var cs = typeof window.getComputedStyle === 'function' ? window.getComputedStyle(input) : null;
      if (cs) {
        mirror.style.fontFamily = cs.fontFamily;
        mirror.style.fontSize = cs.fontSize;
        mirror.style.fontWeight = cs.fontWeight;
        mirror.style.letterSpacing = cs.letterSpacing;
        mirror.style.paddingLeft = cs.paddingLeft;
        mirror.style.paddingRight = cs.paddingRight;
        mirror.style.paddingTop = cs.paddingTop;
        mirror.style.paddingBottom = cs.paddingBottom;
      }

      input.classList.add('typing-mirror-active');
      var rec = { mirror: mirror, inner: inner, prevValue: '' };
      mirrorRecords.set(input, rec);

      input.addEventListener('scroll', function () {
        inner.style.transform = 'translateX(' + (-input.scrollLeft) + 'px)';
      });

      var syncSelectionPause = function () {
        var hasSel =
          typeof input.selectionStart === 'number' &&
          typeof input.selectionEnd === 'number' &&
          input.selectionStart !== input.selectionEnd;
        input.classList.toggle('typing-mirror-paused', hasSel);
      };
      input.addEventListener('select', syncSelectionPause);
      input.addEventListener('keyup', syncSelectionPause);
      input.addEventListener('mouseup', syncSelectionPause);
      input.addEventListener('blur', function () {
        input.classList.remove('typing-mirror-paused');
      });

      return rec;
    }

    function syncMirrorForInput(input) {
      if (!input) return;
      var rec = ensureMirror(input);
      if (!rec) return;

      var val = String(input.value || '');
      var displayVal = input.type === 'password' ? new Array(val.length + 1).join('\u2022') : val;
      var prev = rec.prevValue;

      // Fast incremental path: appending to the end keeps every previous letter's animation alive
      if (displayVal.length > prev.length && displayVal.indexOf(prev) === 0) {
        var appendFrag = document.createDocumentFragment();
        for (var a = prev.length; a < displayVal.length; a++) {
          var newCh = displayVal[a];
          var newSpan = document.createElement('span');
          newSpan.className = 'typed-char char-enter';
          newSpan.textContent = newCh === ' ' ? '\u00A0' : newCh;
          appendFrag.appendChild(newSpan);
        }
        rec.inner.appendChild(appendFrag);
      } else if (displayVal.length < prev.length && prev.indexOf(displayVal) === 0) {
        // Fast backspace path: remove trailing spans without re-triggering earlier letters
        while (rec.inner.childNodes.length > displayVal.length) {
          rec.inner.removeChild(rec.inner.lastChild);
        }
      } else {
        // General edit / paste / mid-string insert
        var prefixLen = 0;
        var minLen = Math.min(prev.length, displayVal.length);
        while (prefixLen < minLen && prev[prefixLen] === displayVal[prefixLen]) {
          prefixLen += 1;
        }
        var suffixLen = 0;
        while (
          suffixLen < minLen - prefixLen &&
          prev[prev.length - 1 - suffixLen] === displayVal[displayVal.length - 1 - suffixLen]
        ) {
          suffixLen += 1;
        }
        var insertStart = prefixLen;
        var insertEnd = displayVal.length - suffixLen;

        var frag = document.createDocumentFragment();
        for (var i = 0; i < displayVal.length; i++) {
          var ch = displayVal[i];
          var span = document.createElement('span');
          var isNew = displayVal.length > prev.length && i >= insertStart && i < insertEnd;
          span.className = isNew ? 'typed-char char-enter' : 'typed-char';
          span.textContent = ch === ' ' ? '\u00A0' : ch;
          frag.appendChild(span);
        }
        rec.inner.innerHTML = '';
        rec.inner.appendChild(frag);
      }

      rec.inner.style.transform = 'translateX(' + (-input.scrollLeft) + 'px)';
      rec.prevValue = displayVal;

      var hasSel =
        typeof input.selectionStart === 'number' &&
        typeof input.selectionEnd === 'number' &&
        input.selectionStart !== input.selectionEnd;
      input.classList.toggle('typing-mirror-paused', hasSel);
    }

    function typewriterFill(input, targetText, charDelayMs, onDone) {
      if (!input) return;
      cancelTypewriter(input);
      var text = String(targetText || '');
      if (!text) {
        input.value = '';
        syncMirrorForInput(input);
        if (typeof onDone === 'function') onDone();
        return;
      }

      input.value = '';
      syncMirrorForInput(input);
      var idx = 0;
      var step = function () {
        idx += 1;
        input.value = text.slice(0, idx);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (idx < text.length) {
          typewriterTimers.set(input, setTimeout(step, charDelayMs || 20));
        } else {
          typewriterTimers.delete(input);
          if (typeof onDone === 'function') onDone();
        }
      };
      typewriterTimers.set(input, setTimeout(step, 16));
    }

    function initSpectralTyping() {
      var prefersReduced = prefersReducedTyping;
      var lanternWrapEl = document.getElementById('lantern-wrap');
      var measureCanvas = document.createElement('canvas');
      var measureCtx = measureCanvas.getContext ? measureCanvas.getContext('2d') : null;
      var pulseTimers = new WeakMap();
      var idleTimers = new WeakMap();
      var lanternTimer = null;
      var activeSparks = 0;
      var MAX_SPARKS = 20;

      function isAnimatableInput(el) {
        if (!el || el.nodeType !== 1) return false;
        if (el.tagName !== 'INPUT') return false;
        var t = (el.type || 'text').toLowerCase();
        return t === 'text' || t === 'search' || t === 'password' || t === 'email';
      }

      function estimateCaretX(input, rect) {
        var padLeft = 14;
        var val = String(input.value || '');
        var pos = typeof input.selectionStart === 'number' ? input.selectionStart : val.length;
        var slice = input.type === 'password' ? new Array(pos + 1).join('\u2022') : val.slice(0, pos);
        var textWidth = slice.length * 8;
        if (measureCtx && typeof window.getComputedStyle === 'function') {
          var cs = window.getComputedStyle(input);
          padLeft = parseFloat(cs.paddingLeft) || 14;
          measureCtx.font =
            (cs.fontWeight || '500') + ' ' + (cs.fontSize || '15px') + ' ' + (cs.fontFamily || 'sans-serif');
          textWidth = measureCtx.measureText(slice).width;
        }
        var scrollLeft = input.scrollLeft || 0;
        var rawX = rect.left + padLeft + Math.max(0, textWidth - scrollLeft);
        return Math.max(rect.left + 14, Math.min(rect.right - 14, rawX));
      }

      function spawnTypingSparks(input) {
        if (prefersReduced || activeSparks >= MAX_SPARKS) return;
        var rect = input.getBoundingClientRect();
        if (!rect || rect.width <= 0 || rect.height <= 0) return;

        var originX = estimateCaretX(input, rect);
        var originY = rect.top + rect.height * 0.5;
        var spark = document.createElement('span');
        spark.className = 'typing-spark';
        spark.setAttribute('aria-hidden', 'true');
        activeSparks += 1;
        var size = 4 + Math.random() * 3;
        var dx = (Math.random() - 0.5) * 28;
        var dy = -(14 + Math.random() * 20);
        spark.style.width = size.toFixed(1) + 'px';
        spark.style.height = size.toFixed(1) + 'px';
        spark.style.left = (originX + (Math.random() - 0.5) * 6).toFixed(1) + 'px';
        spark.style.top = (originY + (Math.random() - 0.5) * 8).toFixed(1) + 'px';
        spark.style.setProperty('--spark-dx', dx.toFixed(1) + 'px');
        spark.style.setProperty('--spark-dy', dy.toFixed(1) + 'px');
        document.body.appendChild(spark);

        setTimeout(function () {
          if (spark.parentNode) spark.parentNode.removeChild(spark);
          activeSparks = Math.max(0, activeSparks - 1);
        }, 600);
      }

      document.addEventListener('keydown', function (e) {
        if (isAnimatableInput(e.target)) {
          cancelTypewriter(e.target);
        }
      });

      document.addEventListener('focusin', function (e) {
        if (isAnimatableInput(e.target)) {
          syncMirrorForInput(e.target);
        }
      });

      document.addEventListener('input', function (e) {
        var input = e.target;
        if (!isAnimatableInput(input)) return;

        syncMirrorForInput(input);

        var host = (input.closest && input.closest('.input-wrap')) || input;
        if (host) {
          host.classList.add('is-typing');
          host.classList.remove('typing-pulse');
          void host.offsetWidth;
          host.classList.add('typing-pulse');

          var prevPulse = pulseTimers.get(host);
          if (prevPulse) clearTimeout(prevPulse);
          pulseTimers.set(
            host,
            setTimeout(function () {
              host.classList.remove('typing-pulse');
            }, 280)
          );

          var prevIdle = idleTimers.get(host);
          if (prevIdle) clearTimeout(prevIdle);
          idleTimers.set(
            host,
            setTimeout(function () {
              host.classList.remove('is-typing');
            }, 650)
          );
        }

        spawnTypingSparks(input);

        if (lanternWrapEl && (input === summonerInput || input === offenseInput)) {
          lanternWrapEl.classList.add('typing-flicker');
          if (lanternTimer) clearTimeout(lanternTimer);
          lanternTimer = setTimeout(function () {
            lanternWrapEl.classList.remove('typing-flicker');
          }, 260);
        }
      });

      // Initialize mirrors for inputs already present on the page
      if (summonerInput) syncMirrorForInput(summonerInput);
      if (offenseInput) syncMirrorForInput(offenseInput);
    }

    // Initial render
    initSpectralTyping();
    ledger.syncCountBadge();
    renderOffensePills();
    renderRitualCards();
    syncMordeEventAura();
    syncViegoPresence();
    renderRegionSelect();
    vault.syncRegistryModeBadge();
    vault.renderDailyCounter();
    renderHourlyQuota();
    vault.refreshDailyCount();
    syncMistFeedCollapsed();
    refreshMistFeed();
    startMistFeedPoller();
    startDailyResetWatcher();
    syncTiltUI();
    applyUrlParams();

    // Hydrate server-side hourly quota & persistent Viego Ruined King Mode across refreshes
    if (soulStore.getActorStatus) {
      var initProfile = profile && profile.getProfile ? profile.getProfile() : null;
      soulStore.getActorStatus(initProfile ? initProfile.key : null).then(function (statusData) {
        if (!statusData) return;
        shield.syncActorStatusFromServer(statusData);
        renderHourlyQuota();
        syncViegoPresence();
        syncLantern();
      });
    }
  });
})((window.SoulHarvester = window.SoulHarvester || {}));
