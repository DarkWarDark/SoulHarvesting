(function (ns) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var REGION_KEY = 'soul_harvester_region_v1';
    var VOLUME_KEY = 'soul_harvester_volume_v1';
    var MUTED_KEY = 'soul_harvester_muted_v1';
    var AUTO_SKIP_KEY = 'soul_harvester_auto_skip_v1';

    var savedRegion = ns.utils.storage.get(REGION_KEY, null);
    var savedVolRaw = Number(ns.utils.storage.get(VOLUME_KEY, '88'));
    var savedVol = isFinite(savedVolRaw) && savedVolRaw >= 0 && savedVolRaw <= 100 ? Math.round(savedVolRaw) : 88;
    var lastNonZeroVolume = savedVol > 0 ? savedVol : 88;

    var state = {
      selectedRitualId: ns.RITUALS[0].id,
      tiltValue: 5,
      volume: savedVol,
      muted: ns.utils.storage.get(MUTED_KEY, '0') === '1' || savedVol === 0,
      autoSkip: ns.utils.storage.get(AUTO_SKIP_KEY, '0') === '1',
      isReaping: false,
      demonKingTriggered: false,
      region: ns.getRegion(savedRegion) ? savedRegion : ns.DEFAULT_REGION,
    };

    var summonerInput = document.getElementById('summoner-input');
    var summonerInputWrap = document.getElementById('summoner-input-wrap');
    var offenseInput = document.getElementById('offense-input');
    var offensePillsEl = document.getElementById('offense-pills');
    var ritualGridEl = document.getElementById('ritual-grid');
    var reapForm = document.getElementById('reap-form');
    var reapCtaRow = document.getElementById('reap-cta-row');
    var reapCtaBtn = document.getElementById('reap-submit-btn');
    var firstHarvestHintEl = document.getElementById('first-harvest-hint');
    var altarSkipBtn = document.getElementById('altar-skip-btn');
    var altarSkipLabel = document.getElementById('altar-skip-label');
    var sampleNameBtn = document.getElementById('sample-name-btn');
    var copyBountyLinkBtn = document.getElementById('copy-bounty-link-btn');
    var copyBountyLinkLabel = document.getElementById('copy-bounty-link-label');
    var regionSelect = document.getElementById('region-select');
    var reapFeedbackEl = document.getElementById('reap-feedback');
    var tiltSlider = document.getElementById('tilt-slider');
    var tiltReadout = document.getElementById('tilt-readout');
    var tiltBadge = document.getElementById('tilt-badge');
    var tiltHint = document.getElementById('tilt-hint');
    var muteBtn = document.getElementById('mute-btn');
    var muteIconOn = document.getElementById('mute-icon-on');
    var muteIconOff = document.getElementById('mute-icon-off');
    var volumeSlider = document.getElementById('volume-slider');
    var openVaultBtn = document.getElementById('open-vault-btn');
    var tributeBackdrop = document.getElementById('tribute-backdrop');
    var closeTributeBtn = document.getElementById('close-tribute-btn');
    var tributeKofiLink = document.getElementById('tribute-kofi-link');

    var reapFeedbackTimerId = null;
    var timedRitualLockCache = {};
    var selfReapDeck = ns.utils.createShuffledDeck(ns.SELF_REAP_QUIPS || []);
    var shieldQuipDeck = ns.utils.createShuffledDeck(ns.SHIELD_QUIPS || []);

    var soulStore = new ns.SoulStoreService();
    var shield = new ns.SoulShieldRegistry(ns.SOUL_SHIELD, soulStore);
    var mistCanvas = new ns.MistCanvasController(document.getElementById('mist-canvas'));
    ns.onOverlayStateChange = function () {
      mistCanvas.resume();
    };
    var profile;
    var lantern = new ns.LanternController({
      onEasterEgg: function () {
        if (profile && typeof profile.unlockAchievement === 'function') {
          profile.unlockAchievement('whisper_lantern');
        }
      },
      onFiddlePoke: function () {
        if (isFiddleAmbushActive()) {
          fiddlesticks.triggerRetaliationAttack();
        }
      },
    });
    var mistFeed = new ns.MistFeedController(soulStore);

    function isFiddleAmbushActive() {
      return Boolean(fiddlesticks && fiddlesticks.isAmbushActive && fiddlesticks.isAmbushActive());
    }

    function getCosmeticBorder() {
      return shop && typeof shop.getActiveCosmeticBorder === 'function' ? shop.getActiveCosmeticBorder() : 'none';
    }

    function flushShopProcs() {
      if (shop && typeof shop.flushPendingProcEffects === 'function') {
        shop.flushPendingProcEffects();
      }
    }

    function isAnyOverlayOpen() {
      return Boolean(
        vault.isOpen() ||
        profile.isOpen() ||
        profile.isCompendiumOpen() ||
        (shop && shop.isOpen()) ||
        (changelog && changelog.isOpen()) ||
        tributeModal.isOpen() ||
        state.isReaping ||
        reapStage.isOpen()
      );
    }

    function resolveHarvestShopRewards(attempt, offlineOpts) {
      var essenceGained = 0;
      var itemProcs = [];
      if (attempt.shop && shop && typeof shop.syncFromServer === 'function') {
        shop.syncFromServer(attempt.shop, { suppressOrbs: true });
        essenceGained = Number(attempt.essenceGained) || 0;
        itemProcs = Array.isArray(attempt.itemProcs) ? attempt.itemProcs.slice() : [];
      } else if (shop && typeof shop.applyOfflineHarvest === 'function') {
        var offlineReward = shop.applyOfflineHarvest(offlineOpts);
        essenceGained = Number(offlineReward && offlineReward.essenceGained) || 0;
        itemProcs = offlineReward && Array.isArray(offlineReward.itemProcs) ? offlineReward.itemProcs.slice() : [];
        return { essenceGained: essenceGained, itemProcs: itemProcs, offlineReward: offlineReward };
      }
      return { essenceGained: essenceGained, itemProcs: itemProcs, offlineReward: null };
    }

    var tributeModal = ns.utils.bindModal({
      backdrop: tributeBackdrop,
      closeBtn: closeTributeBtn,
      initialFocus: function () { if (closeTributeBtn) closeTributeBtn.focus(); },
    });

    function setRegion(regionId) {
      var meta = ns.getRegion(regionId);
      if (!meta) return;
      state.region = meta.id;
      if (regionSelect) regionSelect.value = meta.id;
      ns.utils.storage.set(REGION_KEY, meta.id);
    }

    function isRitualUnlocked(ritual) {
      return !ritual || !ritual.utcWindow || !ns.getRitualWindowState || ns.getRitualWindowState(ritual).unlocked;
    }

    function getSelectedRitual() {
      var found = ns.RITUALS.find(function (r) { return r.id === state.selectedRitualId; }) || ns.RITUALS[0];
      if (!isRitualUnlocked(found)) {
        state.selectedRitualId = ns.RITUALS[0].id;
        return ns.RITUALS[0];
      }
      return found;
    }

    function showReapFeedback(message, tone) {
      if (!reapFeedbackEl) return;
      if (reapFeedbackTimerId) { clearTimeout(reapFeedbackTimerId); reapFeedbackTimerId = null; }
      if (!message) {
        reapFeedbackEl.textContent = '';
        reapFeedbackEl.className = 'form-feedback hidden';
        return;
      }
      reapFeedbackEl.textContent = message;
      reapFeedbackEl.className = 'form-feedback ' + (tone || 'error');
      reapFeedbackTimerId = setTimeout(function () { reapFeedbackEl.classList.add('hidden'); }, 4500);
    }

    function syncOffensePillSelection() {
      if (!offensePillsEl || !offenseInput) return;
      var current = offenseInput.value;
      var pills = offensePillsEl.querySelectorAll('.offense-pill');
      for (var i = 0; i < pills.length; i++) {
        pills[i].classList.toggle('selected', pills[i].getAttribute('data-tag') === current);
      }
    }

    profile = new ns.ProfileController({
      store: soulStore,
      onProfileChange: function (activeProfile, meta) {
        if (activeProfile && activeProfile.region) setRegion(activeProfile.region);
        shield.setAccountBonuses(activeProfile && activeProfile.bonuses);
        if (
          shop &&
          activeProfile &&
          activeProfile.shop &&
          typeof profile.isRemoteSession === 'function' &&
          profile.isRemoteSession() &&
          typeof shop.syncFromServer === 'function'
        ) {
          var shouldAnimateRetro = Boolean(meta && meta.retroactiveEssenceGained > 0);
          shop.syncFromServer(activeProfile.shop, { suppressOrbs: !shouldAnimateRetro });
        }
        if (
          shop &&
          activeProfile &&
          activeProfile.dailyContract &&
          typeof shop.syncDailyContract === 'function'
        ) {
          shop.syncDailyContract(activeProfile.dailyContract, { suppressAnim: true });
        }
        if (eventsHud) {
          eventsHud.syncMordeAura();
          eventsHud.renderHourlyQuota();
          eventsHud.syncViegoPresence();
        }
        if (wisps && typeof wisps.syncFromProfile === 'function') {
          wisps.syncFromProfile(activeProfile);
        }
        if (typeof syncLantern === 'function') syncLantern();
        if (typeof syncAltarSkipButton === 'function') syncAltarSkipButton(false);
      },
      onSoulsChange: function () {
        if (typeof syncLantern === 'function') syncLantern();
        if (typeof syncAltarSkipButton === 'function') syncAltarSkipButton(!state.isReaping && !wasSkipUnlockedOnAltar);
        if (shop && typeof shop.renderLoadoutBar === 'function') {
          shop.renderLoadoutBar();
          shop.renderAltarStrip();
        }
      },
      onReapTarget: function (target) {
        if (!target || !target.riotId || !summonerInput) return;
        summonerInput.value = target.riotId;
        ns.typingFx.syncMirror(summonerInput);
        syncBountyLinkVisibility();
        if (target.region) setRegion(target.region);
        if (target.offense && offenseInput) {
          offenseInput.value = target.offense;
          ns.typingFx.syncMirror(offenseInput);
          syncOffensePillSelection();
        }
        showReapFeedback('');
        summonerInput.focus();
      },
    });

    var vault = new ns.VaultController({
      store: soulStore,
      shield: shield,
      profile: profile,
      onLoadTarget: function (riotId, regionId) {
        if (!summonerInput) return;
        summonerInput.value = riotId;
        ns.typingFx.syncMirror(summonerInput);
        syncBountyLinkVisibility();
        if (regionId) setRegion(regionId);
        summonerInput.focus();
      },
    });

    var eventsHud;
    var reapStage;
    var fiddlesticks;
    var wisps;
    var goldenSoul;
    var shop;
    var changelog;
    var adsToggle;

    var LOCAL_SOULS_KEY = 'soul_harvester_local_souls_v1';
    var localSoulCount = (function () {
      var saved = Number(ns.utils.storage.get(LOCAL_SOULS_KEY, ''));
      if (Number.isFinite(saved) && saved >= 0) return Math.floor(saved);
      var legacy = ns.utils.storage.getJson('soul_harvester_ledger_v1', []);
      return Array.isArray(legacy)
        ? legacy.reduce(function (sum, s) { return sum + ((s && s.count) || 1); }, 0)
        : 0;
    })();
    function bumpLocalSoulCount(amount) {
      var add = Math.max(0, Math.floor(Number(amount) || 0));
      if (add <= 0) return;
      localSoulCount += add;
      ns.utils.storage.set(LOCAL_SOULS_KEY, String(localSoulCount));
    }

    function isFirstVisitZeroSouls() {
      var activeProf = profile && typeof profile.getProfile === 'function' ? profile.getProfile() : null;
      var profileTotal = profile && typeof profile.getTotalHarvestedSouls === 'function'
        ? Number(profile.getTotalHarvestedSouls()) || 0
        : 0;
      var statLifetime = activeProf && activeProf.stats ? Number(activeProf.stats.lifetimeSouls) || 0 : 0;
      var achSouls = Math.max(profileTotal, statLifetime);
      if (activeProf) return achSouls === 0;
      return localSoulCount === 0 && achSouls === 0;
    }

    var wasSkipUnlockedOnAltar = false;
    function hasCompletedFirstReap() {
      return !isFirstVisitZeroSouls();
    }

    function syncAltarSkipButton(animateIfNewlyUnlocked) {
      var isFirstVisit = !hasCompletedFirstReap();
      if (reapCtaBtn && reapCtaBtn.classList) {
        reapCtaBtn.classList.toggle('is-first-harvest', isFirstVisit);
      }
      if (firstHarvestHintEl && firstHarvestHintEl.classList) {
        firstHarvestHintEl.classList.toggle('hidden', !isFirstVisit);
      }
      var unlocked = !isFirstVisit && !(reapStage && reapStage.isOpen() && reapStage.skipLocked && reapStage.isAnimationPhase());
      if (reapCtaRow && reapCtaRow.classList) {
        reapCtaRow.classList.toggle('has-skip-unlocked', unlocked);
      }
      if (!altarSkipBtn || !altarSkipBtn.classList) {
        wasSkipUnlockedOnAltar = unlocked;
        return;
      }
      if (!unlocked) {
        altarSkipBtn.classList.add('hidden');
        altarSkipBtn.classList.remove('skip-unlock-animate', 'is-active');
        altarSkipBtn.setAttribute('aria-pressed', 'false');
        if (altarSkipLabel) altarSkipLabel.textContent = 'SKIP: OFF';
        wasSkipUnlockedOnAltar = false;
        return;
      }
      altarSkipBtn.classList.remove('hidden');
      altarSkipBtn.classList.toggle('is-active', Boolean(state.autoSkip));
      altarSkipBtn.setAttribute('aria-pressed', state.autoSkip ? 'true' : 'false');
      if (altarSkipLabel) altarSkipLabel.textContent = state.autoSkip ? 'SKIP: ON' : 'SKIP: OFF';
      if (animateIfNewlyUnlocked && !wasSkipUnlockedOnAltar && ns.utils && ns.utils.restartCssAnimation) {
        ns.utils.restartCssAnimation(altarSkipBtn, 'skip-unlock-animate', 520);
        try {
          if (localStorage.getItem('sh_skip_hint_seen_v1') !== '1' && reapCtaRow) {
            localStorage.setItem('sh_skip_hint_seen_v1', '1');
            var hintEl = document.createElement('span');
            hintEl.className = 'altar-skip-hint';
            hintEl.textContent = 'Space / Esc also skips';
            reapCtaRow.appendChild(hintEl);
            setTimeout(function () {
              if (hintEl && hintEl.parentNode) hintEl.parentNode.removeChild(hintEl);
            }, 3400);
          }
        } catch (_err) {
          // ignore storage errors
        }
      }
      wasSkipUnlockedOnAltar = true;
    }

    var STREAK_STORAGE_KEY = 'soul_harvester_daily_streak_v1';

    function formatUtcDayKey(ms) {
      var d = new Date(ms);
      var y = d.getUTCFullYear();
      var m = String(d.getUTCMonth() + 1).padStart(2, '0');
      var day = String(d.getUTCDate()).padStart(2, '0');
      return y + '-' + m + '-' + day;
    }

    function readStoredStreak() {
      var raw = ns.utils && ns.utils.storage ? ns.utils.storage.get(STREAK_STORAGE_KEY, '') : '';
      var parsed = null;
      try {
        parsed = raw ? JSON.parse(raw) : null;
      } catch (_err) {
        parsed = null;
      }
      return {
        prevCount: parsed && Number.isFinite(Number(parsed.count)) ? Math.max(0, Math.floor(Number(parsed.count))) : 0,
        lastDay: parsed && typeof parsed.lastDayKey === 'string' ? parsed.lastDayKey : '',
      };
    }

    function willIncrementDailyStreak() {
      var todayKey = formatUtcDayKey(Date.now());
      var stored = readStoredStreak();
      return !(stored.lastDay === todayKey && stored.prevCount > 0);
    }

    function recordDailyStreak(serverStreak) {
      if (serverStreak && typeof serverStreak.count === 'number' && serverStreak.count >= 1) {
        var sCount = Math.max(1, Math.floor(serverStreak.count));
        var sDayKey = typeof serverStreak.lastDayKey === 'string' ? serverStreak.lastDayKey : formatUtcDayKey(Date.now());
        if (ns.utils && ns.utils.storage) {
          ns.utils.storage.set(STREAK_STORAGE_KEY, JSON.stringify({ count: sCount, lastDayKey: sDayKey }));
        }
        return {
          count: sCount,
          incremented: Boolean(serverStreak.incremented),
          zhonyaProtected: Boolean(serverStreak.zhonyaProtected),
          zhonyaRecharged: Boolean(serverStreak.zhonyaRecharged),
        };
      }
      var now = Date.now();
      var todayKey = formatUtcDayKey(now);
      var yesterdayKey = formatUtcDayKey(now - 24 * 60 * 60 * 1000);
      var stored = readStoredStreak();
      var prevCount = stored.prevCount;
      var lastDay = stored.lastDay;

      if (typeof ns.computeNextDailyStreak === 'function') {
        var shopState = shop && typeof shop.getState === 'function' ? shop.getState() : null;
        var res = ns.computeNextDailyStreak(
          { dailyStreak: prevCount, bestDailyStreak: prevCount, lastStreakDayKey: lastDay },
          now,
          shopState
        );
        if (ns.utils && ns.utils.storage) {
          ns.utils.storage.set(STREAK_STORAGE_KEY, JSON.stringify({ count: res.count, lastDayKey: res.lastDayKey }));
        }
        return res;
      }

      var count;
      var incremented;
      if (lastDay === todayKey && prevCount > 0) {
        count = prevCount;
        incremented = false;
      } else if (lastDay === yesterdayKey && prevCount > 0) {
        count = prevCount + 1;
        incremented = true;
      } else {
        count = 1;
        incremented = true;
      }

      if (ns.utils && ns.utils.storage) {
        ns.utils.storage.set(STREAK_STORAGE_KEY, JSON.stringify({ count: count, lastDayKey: todayKey }));
      }
      return { count: count, incremented: incremented };
    }

    var DEFAULT_REGION_TAGS = {
      euw: 'EUW',
      na: 'NA1',
      eune: 'EUNE',
      kr: 'KR1',
      br: 'BR1',
      lan: 'LAN',
      las: 'LAS',
      oce: 'OCE',
      tr: 'TR1',
      jp: 'JP1',
      ru: 'RU1',
    };

    function ensureRiotTag(rawName, regionId) {
      var trimmed = String(rawName || '').trim();
      if (!trimmed || trimmed.indexOf('#') !== -1) return trimmed;
      var tag = DEFAULT_REGION_TAGS[String(regionId || '').toLowerCase()] || 'EUW';
      return trimmed + '#' + tag;
    }

    function syncBountyLinkVisibility(forceShow) {
      if (!copyBountyLinkBtn) return;
      var hasText = Boolean(forceShow || (summonerInput && summonerInput.value.trim()));
      copyBountyLinkBtn.classList.toggle('hidden', !hasText);
    }

    function syncSampleNudge() {
      if (!sampleNameBtn) return;
      var zero = isFirstVisitZeroSouls();
      sampleNameBtn.classList.toggle('is-first-visit-nudge', zero);
      sampleNameBtn.title = zero
        ? 'No Riot ID handy? Summon a random tilted target'
        : 'Fill a sample Riot ID';
    }

    function syncLantern() {
      var ritual = getSelectedRitual();
      var fiddleActive = isFiddleAmbushActive();
      var viegoActive = Boolean(eventsHud && eventsHud.isViegoModeActive());
      var kindredGaze = Boolean(!fiddleActive && !viegoActive && eventsHud && eventsHud.isKindredGazeActive && eventsHud.isKindredGazeActive());
      var effectiveAccent = fiddleActive
        ? (ns.FIDDLESTICKS_EVENT && ns.FIDDLESTICKS_EVENT.accent) || '#dc2626'
        : viegoActive
          ? (ns.VIEGO_EVENT && ns.VIEGO_EVENT.accent) || '#0d6b54'
          : kindredGaze
            ? '#93c5fd'
            : ritual.accent;
      document.documentElement.style.setProperty('--ritual-accent', effectiveAccent);
      mistCanvas.setAccent(effectiveAccent);
      var profileSouls =
        profile && typeof profile.getTotalHarvestedSouls === 'function' ? profile.getTotalHarvestedSouls() : null;
      var displayedSouls = typeof profileSouls === 'number' ? profileSouls : localSoulCount;
      lantern.update({
        soulCount: displayedSouls,
        tiltLevel: state.tiltValue,
        accent: effectiveAccent,
        viegoActive: viegoActive,
        isReaping: state.isReaping,
      });
      syncSampleNudge();
    }

    reapStage = new ns.ReapStageController({
      isSkipUnlocked: function () { return hasCompletedFirstReap(); },
      onClose: function () {
        state.isReaping = false;
        eventsHud.syncViegoPresence();
        syncLantern();
        syncAltarSkipButton(true);
        flushShopProcs();
      },
      onReapAnother: function () {
        state.isReaping = false;
        if (summonerInput) { summonerInput.value = ''; ns.typingFx.syncMirror(summonerInput); }
        if (offenseInput) { offenseInput.value = ''; ns.typingFx.syncMirror(offenseInput); }
        syncBountyLinkVisibility();
        syncOffensePillSelection();
        syncLantern();
        syncAltarSkipButton(true);
        flushShopProcs();
        setTimeout(function () { if (summonerInput) summonerInput.focus(); }, 60);
      },
      onOpenVaultSearch: function () {
        state.isReaping = false;
        flushShopProcs();
        if (vault) vault.open('ward');
      },
      onShieldExpired: function (shieldData) {
        if (!shieldData || !shieldData.status || !shieldData.status.record) return;
        var rec = shieldData.status.record;
        if (rec.region) setRegion(rec.region);
        executeReap(rec.riotId, offenseInput ? offenseInput.value : '', shieldData.ritual);
      },
      onViegoExplosion: function () {
        mistCanvas.triggerBurst('viego_explosion');
        eventsHud.syncViegoPresence();
        syncLantern();
      },
    });

    /* ---- Offense Pills & Ritual Grid (Event Delegation — zero per-keystroke DOM rebuilds) ---- */

    function initOffensePills() {
      if (!offensePillsEl) return;
      offensePillsEl.innerHTML = ns.OFFENSE_TAGS.map(function (tag) {
        var safe = ns.escapeHtml(tag);
        return '<button type="button" class="offense-pill" data-tag="' + safe + '">' + safe + '</button>';
      }).join('');
      offensePillsEl.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.offense-pill') : null;
        if (!btn || !offenseInput) return;
        var tag = btn.getAttribute('data-tag');
        if (offenseInput.value === tag) {
          ns.typingFx.cancelTypewriter(offenseInput);
          offenseInput.value = '';
          ns.typingFx.syncMirror(offenseInput);
          syncOffensePillSelection();
        } else {
          ns.typingFx.typewriterFill(offenseInput, tag, 18, function () {
            syncOffensePillSelection();
            if (summonerInput && summonerInput.value.trim() && reapCtaBtn) {
              reapCtaBtn.focus({ preventScroll: true });
              if (ns.utils && ns.utils.restartCssAnimation) {
                ns.utils.restartCssAnimation(reapCtaBtn, 'cta-ready-pulse', 900);
              }
            }
          });
        }
      });
      syncOffensePillSelection();
    }

    function buildTimedRitualText(winState) {
      var fmt = ns.formatCountdown || function (ms) { return Math.ceil(ms / 1000) + 's'; };
      return winState.unlocked
        ? 'Active until 00:00 UTC \u00B7 ' + fmt(winState.remainingMs) + ' left'
        : 'Mordekaiser is coming in ' + fmt(winState.untilUnlockMs);
    }

    function syncActiveRitualCard() {
      var selected = getSelectedRitual();
      if (reapCtaBtn) reapCtaBtn.style.setProperty('--cta-accent', selected.accent);
      if (!ritualGridEl) return;
      var cards = ritualGridEl.querySelectorAll('.ritual-card');
      for (var i = 0; i < cards.length; i++) {
        var isLocked = cards[i].classList.contains('ritual-locked');
        cards[i].classList.toggle('active', !isLocked && cards[i].getAttribute('data-ritual') === state.selectedRitualId);
      }
    }

    function renderRitualCards() {
      if (!ritualGridEl) return;
      var selected = getSelectedRitual();
      if (reapCtaBtn) reapCtaBtn.style.setProperty('--cta-accent', selected.accent);

      ritualGridEl.innerHTML = ns.RITUALS.map(function (ritual) {
        var winState = ns.getRitualWindowState ? ns.getRitualWindowState(ritual) : { unlocked: true, remainingMs: 0, untilUnlockMs: 0 };
        var locked = Boolean(ritual.utcWindow && !winState.unlocked);
        if (ritual.utcWindow) timedRitualLockCache[ritual.id] = locked;
        var text = ritual.utcWindow ? buildTimedRitualText(winState) : '';

        var specialBadge = !ritual.utcWindow
          ? ''
          : locked
            ? '<span class="ritual-window-pill locked-pill">18:00\u201300:00 UTC</span>'
            : '<span class="ritual-window-pill live-pill" data-ritual-countdown="' + ritual.id + '">' + ns.escapeHtml(text) + '</span>';

        var chainsOverlay = locked
          ? '<div class="ritual-chains-overlay" aria-hidden="true">' +
            '  <svg class="ritual-chains-svg" viewBox="0 0 400 120" preserveAspectRatio="none">' +
            '    <line x1="-10" y1="14" x2="410" y2="106" class="ritual-chain-core"/><line x1="-10" y1="14" x2="410" y2="106" class="ritual-chain-links"/>' +
            '    <line x1="410" y1="14" x2="-10" y2="106" class="ritual-chain-core"/><line x1="410" y1="14" x2="-10" y2="106" class="ritual-chain-links"/>' +
            '  </svg>' +
            '  <div class="ritual-lock-banner"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><span data-ritual-countdown="' + ritual.id + '">' + ns.escapeHtml(text) + '</span></div>' +
            '</div>'
          : '';

        return (
          '<button type="button" class="ritual-card' +
          (!locked && ritual.id === state.selectedRitualId ? ' active' : '') +
          (ritual.special ? ' ritual-card-special' : '') +
          (locked ? ' ritual-locked' : ritual.utcWindow ? ' ritual-unlocked' : '') +
          '" data-ritual="' + ritual.id + '" style="--card-accent:' + ritual.accent + '"' +
          (locked ? ' aria-disabled="true" title="' + ns.escapeHtml(text) + '"' : '') + '>' +
          '  <div class="ritual-card-head"><span class="ritual-icon">' + ns.getRitualIconSvg(ritual.id, 18) + '</span><span class="ritual-name">' + ns.escapeHtml(ritual.name) + '</span>' + specialBadge + '</div>' +
          '  <p class="ritual-desc">' + ns.escapeHtml(ritual.tagline) + '</p>' +
          chainsOverlay +
          '</button>'
        );
      }).join('');
    }

    if (ritualGridEl) {
      ritualGridEl.addEventListener('click', function (e) {
        var card = e.target.closest ? e.target.closest('.ritual-card') : null;
        if (!card) return;
        if (isFiddleAmbushActive()) {
          fiddlesticks.triggerRetaliationAttack();
          showReapFeedback('03:33 \u2014 Fiddlesticks strikes the altar! Click him 3 times to banish.', 'error');
          return;
        }
        var id = card.getAttribute('data-ritual');
        var ritual = ns.RITUALS.find(function (r) { return r.id === id; });
        if (!ritual) return;
        if (!isRitualUnlocked(ritual)) {
          showReapFeedback(buildTimedRitualText(ns.getRitualWindowState(ritual)) + ' (18:00\u201300:00 UTC).', 'warn');
          return;
        }
        state.selectedRitualId = id;
        syncActiveRitualCard();
        syncLantern();
      });
    }

    function syncTimedRituals() {
      if (!ns.getRitualWindowState || !ritualGridEl) return;
      var needsFullRender = false;
      for (var i = 0; i < ns.RITUALS.length; i++) {
        var ritual = ns.RITUALS[i];
        if (!ritual.utcWindow) continue;
        var winState = ns.getRitualWindowState(ritual);
        if (timedRitualLockCache[ritual.id] !== !winState.unlocked) {
          needsFullRender = true;
          break;
        }
        var el = ritualGridEl.querySelector('[data-ritual-countdown="' + ritual.id + '"]');
        if (el) el.textContent = buildTimedRitualText(winState);
      }
      if (needsFullRender) {
        renderRitualCards();
        syncLantern();
      }
    }

    eventsHud = new ns.EventsHudController({
      shield: shield,
      vault: vault,
      getState: function () { return state; },
      getReapStage: function () { return reapStage; },
      getFiddlesticks: function () { return fiddlesticks; },
      onSyncLantern: syncLantern,
      onSyncTimedRituals: syncTimedRituals,
    });

    if (typeof ns.ShopController === 'function') {
      shop = new ns.ShopController({
        profile: profile,
        getAccountSouls: function () {
          var pSouls = profile && typeof profile.getTotalHarvestedSouls === 'function'
            ? Number(profile.getTotalHarvestedSouls()) || 0
            : 0;
          return Math.max(pSouls, localSoulCount);
        },
        onChange: function () {
          shield.setShopHourlyBonus(shop.getHourlyBonus());
          if (eventsHud) {
            eventsHud.syncMordeAura();
            eventsHud.renderHourlyQuota();
            eventsHud.syncViegoPresence();
          }
          if (wisps && typeof wisps.onShopChange === 'function') {
            wisps.onShopChange();
          } else if (wisps && typeof wisps.syncCounterUI === 'function') {
            wisps.syncCounterUI();
          }
          if (profile && typeof profile.syncCompendiumNav === 'function') {
            profile.syncCompendiumNav();
          }
          if (profile && typeof profile.refreshStatsTab === 'function') {
            profile.refreshStatsTab();
          }
          if (goldenSoul && typeof goldenSoul.syncBuffBadge === 'function') {
            goldenSoul.syncBuffBadge();
          }
        },
      });
      ns.shop = shop;
      ns.giveEssence = function (amount) { return shop.giveEssence(amount); };
      ns.resetDailyContract = function (mode) { return shop.resetLocalContract(mode); };
      if (typeof window !== 'undefined') {
        window.giveEssence = ns.giveEssence;
        window.resetDailyContract = ns.resetDailyContract;
      }
      shield.setShopHourlyBonus(shop.getHourlyBonus());
    }

    if (typeof ns.ChangelogController === 'function') {
      changelog = new ns.ChangelogController();
      ns.changelog = changelog;
    }

    if (typeof ns.AdsToggleController === 'function') {
      adsToggle = new ns.AdsToggleController();
      ns.adsToggle = adsToggle;
    }

    fiddlesticks = new ns.FiddlesticksController({
      profile: profile,
      mistFeed: mistFeed,
      mistCanvas: mistCanvas,
      lantern: lantern,
      eventsHud: eventsHud,
      isSkipUnlocked: function () { return hasCompletedFirstReap(); },
      isPaused: function () {
        return Boolean(
          isAnyOverlayOpen() ||
          eventsHud.isViegoModeActive() ||
          eventsHud.isMordeEventActive()
        );
      },
      onSyncLantern: syncLantern,
    });
    ns.fiddlesticks = fiddlesticks;

    if (typeof ns.WispController === 'function') {
      wisps = new ns.WispController({
        store: soulStore,
        shield: shield,
        profile: profile,
        vault: vault,
        shop: shop,
        mistCanvas: mistCanvas,
        isPaused: function () {
          return isAnyOverlayOpen() || isFiddleAmbushActive();
        },
        onLocalSoulAward: bumpLocalSoulCount,
        onSyncLantern: syncLantern,
      });
      ns.spawnWisp = function () { return wisps.spawnWisp(); };
      if (typeof window !== 'undefined') window.spawnWisp = ns.spawnWisp;
    }

    if (typeof ns.GoldenSoulController === 'function') {
      goldenSoul = new ns.GoldenSoulController({
        store: soulStore,
        shop: shop,
        profile: profile,
        vault: vault,
        isPaused: function () {
          return isAnyOverlayOpen() || isFiddleAmbushActive();
        },
        onLocalSoulAward: bumpLocalSoulCount,
        onSyncLantern: syncLantern,
      });
      ns.goldenSoul = goldenSoul;
      ns.previewGoldenSoul = function (buffId) { return goldenSoul.spawnNow(buffId); };
      if (typeof window !== 'undefined') window.previewGoldenSoul = ns.previewGoldenSoul;
    }

    /* ---- Core Reap Execution (Immediate Re-Entrancy Lock) ---- */

    function evaluateLocalAchievements(opts) {
      var activeProf = profile.getProfile();
      if (!activeProf) return;
      var prev = activeProf.stats || {};
      var now = Date.now();
      var isSurge = Boolean(
        (document.body && document.body.classList.contains('morde-event-active')) ||
        (ns.isBlackMistSurgeActive && ns.isBlackMistSurgeActive(now))
      );
      var resetHour = ns.DAILY_HARVEST && typeof ns.DAILY_HARVEST.resetHourUtc === 'number' ? ns.DAILY_HARVEST.resetHourUtc : 0;
      var dayKey = formatUtcDayKey(now - resetHour * 3600000);
      var utcDayKey = formatUtcDayKey(now);

      if (opts.kalistaSaved) {
        var nextKalStreak = (Number(prev.kalistaStreak) || 0) + 1;
        var kalStats = Object.assign({}, prev, { kalistaStreak: nextKalStreak, karthusStreak: 0 });
        var kalIds = ['oathsworn_piercer'];
        if (nextKalStreak >= 2) kalIds.push('twice_bound');
        profile.handleUnlockedAchievements(kalIds, null, kalStats);
        return;
      }

      var gained = Math.max(1, Number(opts.bonusSouls) || 1);
      var nextDaily = (prev.dailyDayKey === dayKey ? Number(prev.dailySouls) || 0 : 0) + gained;
      var baseLifetime = Math.max(
        Number(prev.lifetimeSouls) || 0,
        profile && typeof profile.getTotalHarvestedSouls === 'function' ? Number(profile.getTotalHarvestedSouls()) || 0 : 0
      );
      var nextLifetime = baseLifetime + gained;
      var nextMordeWin = (Number(prev.mordeWindowSouls) || 0) + (opts.ritualId === 'realm_of_death' && isSurge ? gained : 0);
      var nextKarStreak = opts.isKarthus ? (Number(prev.karthusStreak) || 0) + 1 : 0;
      var nextSurgeKar =
        opts.isKarthus && isSurge
          ? (prev.surgeDayKey === utcDayKey ? Number(prev.surgeKarthusCount) || 0 : 0) + 1
          : prev.surgeDayKey === utcDayKey
            ? Number(prev.surgeKarthusCount) || 0
            : 0;

      var streakInfo = recordDailyStreak();
      var stdRituals = ['lantern', 'shatter', 'iron_curse', 'perma_mute'];
      var prevRc = prev.ritualCounts && typeof prev.ritualCounts === 'object' ? prev.ritualCounts : {};
      var nextRitualCounts = {
        lantern: Math.max(0, Math.floor(Number(prevRc.lantern) || 0)),
        shatter: Math.max(0, Math.floor(Number(prevRc.shatter) || 0)),
        iron_curse: Math.max(0, Math.floor(Number(prevRc.iron_curse) || 0)),
        perma_mute: Math.max(0, Math.floor(Number(prevRc.perma_mute) || 0)),
      };
      if (stdRituals.indexOf(opts.ritualId) >= 0) {
        nextRitualCounts[opts.ritualId] += gained;
      }
      var nextRegions = Array.isArray(prev.regionsHarvested) ? prev.regionsHarvested.slice() : [];
      if (opts.region && nextRegions.indexOf(opts.region) === -1) {
        nextRegions.push(opts.region);
      }
      var totalRegionCount = Array.isArray(ns.REGIONS) ? ns.REGIONS.length : 11;

      var nextStats = {
        lifetimeSouls: nextLifetime,
        dailySouls: nextDaily,
        dailyDayKey: dayKey,
        mordeWindowSouls: nextMordeWin,
        viegoWitnessed: Boolean(prev.viegoWitnessed || opts.isViegoTrigger),
        kindredWitnessed: Boolean(prev.kindredWitnessed),
        sennaWitnessed: Boolean(prev.sennaWitnessed || opts.isSenna),
        kalistaStreak: 0,
        karthusStreak: nextKarStreak,
        surgeKarthusCount: nextSurgeKar,
        surgeDayKey: opts.isKarthus && isSurge ? utcDayKey : prev.surgeDayKey || '',
        dailyStreak: streakInfo.count,
        bestDailyStreak: Math.max(Number(prev.bestDailyStreak) || 0, streakInfo.count),
        lastStreakDayKey: utcDayKey,
        ritualCounts: nextRitualCounts,
        regionsHarvested: nextRegions,
      };

      var ids = [];
      if (nextLifetime >= 1) ids.push('first_sin_sealed');
      if (stdRituals.every(function (r) { return (nextRitualCounts[r] || 0) >= 3; })) ids.push('chain_apprentice');
      if (nextRegions.length >= totalRegionCount) ids.push('world_reaper');
      if (nextMordeWin >= 10) ids.push('iron_revenant');
      if (opts.isKarthus) ids.push('chorus_deathsinger');
      if (nextKarStreak >= 2) ids.push('encore_deathsinger');
      if (nextSurgeKar >= 3) ids.push('dark_sovereigns_chosen');
      if (opts.reapsUnderViego >= 7) ids.push('sovereigns_dominion');
      if (nextDaily >= 100) ids.push('relentless_harvester');
      if (nextLifetime >= 500) ids.push('twin_harvest');
      if (streakInfo.count >= 7) ids.push('streak_7_days');
      if (streakInfo.count >= 30) ids.push('streak_30_days');

      profile.handleUnlockedAchievements(ids, null, nextStats);
      eventsHud.renderHourlyQuota();
      eventsHud.syncMordeAura();
      return streakInfo;
    }

    function isDemonKingTarget(raw) {
      return String(raw || '').replace(/\s+/g, ' ').trim().toLowerCase() === 'hide on bush#kr1';
    }

    function mountRedLanternClone() {
      var host = document.getElementById('demon-king-lantern-host');
      var src = document.getElementById('lantern-svg');
      if (!host || !src) return;
      host.innerHTML = '';
      var clone = src.cloneNode(true);
      var santaHat = clone.querySelector('.lantern-santa-hat-group');
      if (santaHat && santaHat.parentNode) santaHat.parentNode.removeChild(santaHat);
      clone.removeAttribute('id');
      clone.removeAttribute('role');
      clone.removeAttribute('tabindex');
      clone.removeAttribute('title');
      clone.removeAttribute('aria-label');
      clone.setAttribute('aria-hidden', 'true');
      clone.classList.add('demon-king-cloned-lantern');

      // Prefix internal IDs & update url(#...) references so zero duplicate IDs exist
      var idMap = {};
      var withIds = clone.querySelectorAll('[id]');
      for (var i = 0; i < withIds.length; i++) {
        var oldId = withIds[i].getAttribute('id');
        if (!oldId) continue;
        var newId = 'dk-' + oldId;
        idMap[oldId] = newId;
        withIds[i].setAttribute('id', newId);
      }
      var allEls = clone.querySelectorAll('*');
      var attrs = ['fill', 'stroke', 'clip-path', 'mask', 'filter'];
      for (var j = 0; j < allEls.length; j++) {
        var el = allEls[j];
        for (var a = 0; a < attrs.length; a++) {
          var attrVal = el.getAttribute(attrs[a]);
          if (attrVal && attrVal.indexOf('url(#') !== -1) {
            el.setAttribute(
              attrs[a],
              attrVal.replace(/url\(#([^)]+)\)/g, function (_m, ref) {
                return 'url(#' + (idMap[ref] || ref) + ')';
              })
            );
          }
        }
        // Recolor teal/mint lantern accents to dim crimson
        var fill = (el.getAttribute('fill') || '').toLowerCase();
        var stroke = (el.getAttribute('stroke') || '').toLowerCase();
        var stopColor = (el.getAttribute('stop-color') || '').toLowerCase();
        if (fill === '#2de2b3' || fill === '#e6fff9') el.setAttribute('fill', fill === '#e6fff9' ? '#fee2e2' : '#dc2626');
        if (stroke === '#2de2b3') el.setAttribute('stroke', '#dc2626');
        if (stopColor === '#2de2b3') el.setAttribute('stop-color', '#dc2626');
        if (stopColor === '#ffffff') el.setAttribute('stop-color', '#fecaca');
        if (stopColor === '#051316') el.setAttribute('stop-color', '#1a0404');
      }
      // Tag core orb group/circle for staggered flicker
      var core = clone.querySelector('.lantern-core-pulse');
      if (core) core.classList.add('demon-king-core-orb');
      var innerOrb = clone.querySelector('.lantern-inner-orb');
      if (innerOrb) innerOrb.classList.add('demon-king-core-orb');
      host.appendChild(clone);
    }

    function triggerDemonKingDenial() {
      // Already seen once this page session: block the reap without replaying the blackout
      if (state.demonKingTriggered) {
        if (ns.audio && typeof ns.audio.playSelfReapBlock === 'function') {
          ns.audio.playSelfReapBlock();
        }
        showReapFeedback('HARVEST DENIED \u2014 The Unkillable Demon King cannot be reaped.');
        return;
      }
      var overlay = document.getElementById('demon-king-overlay');
      var msg = document.getElementById('demon-king-msg');
      var lanternHost = document.getElementById('demon-king-lantern-host');
      state.demonKingTriggered = true;
      if (!overlay) {
        state.isReaping = false;
        showReapFeedback('HARVEST DENIED \u2014 The Unkillable Demon King cannot be reaped.');
        return;
      }
      state.isReaping = true;
      overlay.classList.remove('hidden', 'is-pulsing', 'is-dark', 'is-flickering');
      overlay.setAttribute('aria-hidden', 'false');
      if (msg) msg.classList.remove('is-visible');
      if (document.body) {
        document.body.classList.add('demon-king-blackout', 'demon-king-shaking');
        document.body.classList.remove('demon-king-flicker');
      }

      // Phase 1 (0s -> 2s): circular closing dark blinks + chaotic screen shake + power-fail audio
      if (ns.audio && typeof ns.audio.playDemonKingPowerFail === 'function') {
        ns.audio.playDemonKingPowerFail();
      }
      void overlay.offsetWidth;
      overlay.classList.add('is-pulsing');

      // Phase 2 (2s -> 9s): full blackout + denial message appears, then fades into pitch dark
      setTimeout(function () {
        overlay.classList.remove('is-pulsing');
        overlay.classList.add('is-dark');
        if (document.body) document.body.classList.remove('demon-king-shaking');
        if (ns.audio && typeof ns.audio.playSelfReapBlock === 'function') {
          ns.audio.playSelfReapBlock();
        }
        if (msg) msg.classList.add('is-visible');
      }, 2000);

      setTimeout(function () {
        if (msg) msg.classList.remove('is-visible');
      }, 5000);

      // Phase 3 (9s -> 12s): exact site lantern cloned in dim red flickers back with eerie audio
      setTimeout(function () {
        mountRedLanternClone();
        overlay.classList.add('is-flickering');
        if (document.body) document.body.classList.add('demon-king-flicker');
        if (ns.audio && typeof ns.audio.playDemonKingFlicker === 'function') {
          ns.audio.playDemonKingFlicker();
        }
      }, 9000);

      // Phase 4 (12s): restore site back to normal
      setTimeout(function () {
        overlay.classList.remove('is-dark', 'is-flickering', 'is-pulsing');
        if (document.body) {
          document.body.classList.remove('demon-king-blackout', 'demon-king-shaking', 'demon-king-flicker');
        }
        setTimeout(function () {
          overlay.classList.add('hidden');
          overlay.setAttribute('aria-hidden', 'true');
          if (msg) msg.classList.remove('is-visible');
          if (lanternHost) lanternHost.innerHTML = '';
          state.isReaping = false;
          if (profile && typeof profile.unlockAchievement === 'function') {
            profile.unlockAchievement('unkillable_demon_king');
          }
        }, 540);
      }, 12000);
    }

    function executeReap(rawName, rawOffense, ritualObj) {
      if (state.isReaping) return;
      showReapFeedback('');

      var region = state.region;
      var cleanName = String(rawName || '').trim();
      if (cleanName && cleanName.indexOf('#') === -1) {
        cleanName = ensureRiotTag(cleanName, region);
        if (summonerInput) {
          summonerInput.value = cleanName;
          ns.typingFx.syncMirror(summonerInput);
          syncBountyLinkVisibility();
        }
      }
      if (isDemonKingTarget(cleanName)) {
        triggerDemonKingDenial();
        return;
      }
      var cleanOffense = ns.sanitizeCrime ? ns.sanitizeCrime(rawOffense) : String(rawOffense || '').trim();
      var activeProfile = profile.getProfile();

      var isFiddleSelfReap = false;
      if (activeProfile && activeProfile.key && cleanName) {
        var parsedTarget = ns.normalizeRiotId ? ns.normalizeRiotId(cleanName) : null;
        if (parsedTarget && parsedTarget.key && parsedTarget.key === activeProfile.key) {
          if (ns.isFiddleSelfCurseArmed && ns.isFiddleSelfCurseArmed()) {
            ns.consumeFiddleSelfCurse();
            isFiddleSelfReap = true;
            if (reapStage && typeof reapStage.triggerFiddleWorldChaos === 'function') {
              reapStage.triggerFiddleWorldChaos();
            }
            if (ns.audio && typeof ns.audio.playFiddlesticksSelfCurse === 'function') {
              ns.audio.playFiddlesticksSelfCurse();
            }
          } else {
            ns.audio.playSelfReapBlock();
            if (profile && typeof profile.unlockAchievement === 'function') {
              profile.unlockAchievement('mirror_ward');
            }
            reapStage.showSelfReap({
              riotId: activeProfile.riotId || parsedTarget.display || cleanName,
              quip: selfReapDeck.next('The Black Mist stares back. You cannot seal your own soul.'),
            });
            return;
          }
        }
      }

      // Lock immediately BEFORE async network call to prevent double-submit race conditions
      state.isReaping = true;
      var submitBtn = document.getElementById('reap-submit-btn');
      var setReapBtnBusy = function (busy) {
        if (!submitBtn) return;
        if (submitBtn.classList) submitBtn.classList.toggle('is-sealing', Boolean(busy));
        if (busy) submitBtn.setAttribute('aria-busy', 'true');
        else submitBtn.removeAttribute('aria-busy');
      };
      setReapBtnBusy(true);

      shield
        .tryReap(cleanName, ritualObj.id, cleanOffense, region, activeProfile)
        .then(function (attempt) {
          setReapBtnBusy(false);
          eventsHud.renderHourlyQuota();
          if (!attempt.ok) {
            if (attempt.reason === 'kindred_denied') {
              var interrupted = attempt.kindredInterrupted || 'normal';
              var isFirstReapNow = isFirstVisitZeroSouls();
              var kindredDiscovered = ns.isChampionDiscovered ? ns.isChampionDiscovered('kindred', activeProfile) : true;
              var cancelledChampion =
                interrupted === 'karthus' || interrupted === 'kalista' || interrupted === 'viego';
              if ((shield.getStoreMode() !== 'remote' || !attempt.stats) && activeProfile) {
                profile.handleUnlockedAchievements(
                  cancelledChampion ? ['lambs_denial'] : [],
                  null,
                  Object.assign({}, activeProfile.stats || {}, { kindredWitnessed: true })
                );
                eventsHud.renderHourlyQuota();
              } else if (
                (Array.isArray(attempt.newlyUnlocked) && attempt.newlyUnlocked.length) ||
                attempt.stats ||
                attempt.bonuses
              ) {
                profile.handleUnlockedAchievements(attempt.newlyUnlocked, attempt.bonuses, attempt.stats);
                eventsHud.renderHourlyQuota();
              }
              if (ns.markChampionDiscovered) ns.markChampionDiscovered('kindred', activeProfile);
              var kindredRewards = resolveHarvestShopRewards(attempt, { kindredDenied: true, isChampion: true, suppressOrbs: true });
              var kindredEssenceGained = kindredRewards.essenceGained;
              var kindredItemProcs = kindredRewards.itemProcs;
              if (shop && kindredItemProcs.length && typeof shop.triggerItemProcEffects === 'function') {
                shop.triggerItemProcEffects(kindredItemProcs, { deferUntilReturn: true });
              }
              if (interrupted === 'karthus') {
                ns.audio.playKarthusRequiem();
                mistCanvas.triggerBurst('karthus_requiem');
              } else if (interrupted === 'kalista') {
                ns.audio.playKalistaFatesCall();
                mistCanvas.triggerBurst('kalista_save');
              } else if (interrupted === 'viego') {
                ns.audio.playViegoDomination();
                mistCanvas.triggerBurst('viego_domination');
              } else {
                ns.audio.playRitual(ritualObj.id, state.tiltValue, {});
                mistCanvas.triggerBurst(ritualObj.id);
              }
              eventsHud.syncViegoPresence();
              if (attempt.bundled && attempt.feed) {
                mistFeed.render(attempt.feed);
              } else {
                mistFeed.push({ region: region, ritualId: 'kindred_respite', crime: "Denied by Kindred's Respite (+0)" });
              }
              reapStage.startKindredRespite({
                interrupted: interrupted,
                targetName: (attempt.record && attempt.record.riotId) || cleanName,
                offense: cleanOffense,
                ritual: ritualObj,
                region: region,
                tilt: ns.getTiltMeta(state.tiltValue),
                isFirstHarvest: isFirstReapNow,
                skipLocked: isFirstReapNow || !kindredDiscovered,
                autoSkip: state.autoSkip,
                essenceGained: kindredEssenceGained,
                itemProcs: kindredItemProcs,
                cosmeticBorder: getCosmeticBorder(),
                onKindredShot: function () { mistCanvas.triggerBurst('kindred_respite'); },
              });
              syncLantern();
            } else if (attempt.reason === 'kalista_saved') {
              var isFirstKalistaReap = isFirstVisitZeroSouls();
              var kalistaDiscovered = ns.isChampionDiscovered ? ns.isChampionDiscovered('kalista', activeProfile) : true;
              if (shield.getStoreMode() !== 'remote' || (activeProfile && !attempt.stats)) {
                evaluateLocalAchievements({ kalistaSaved: true });
              } else if ((Array.isArray(attempt.newlyUnlocked) && attempt.newlyUnlocked.length) || attempt.stats) {
                profile.handleUnlockedAchievements(attempt.newlyUnlocked, attempt.bonuses, attempt.stats);
              }
              if (ns.markChampionDiscovered) ns.markChampionDiscovered('kalista', activeProfile);
              var kalistaRewards = resolveHarvestShopRewards(attempt, { kalistaSaved: true, isChampion: true, suppressOrbs: true });
              var kalistaEssenceGained = kalistaRewards.essenceGained;
              var kalistaItemProcs = kalistaRewards.itemProcs;
              if (shop && kalistaItemProcs.length && typeof shop.triggerItemProcEffects === 'function') {
                shop.triggerItemProcEffects(kalistaItemProcs, { deferUntilReturn: true });
              }
              var kCfg = ns.KALISTA_EVENT || {};
              var kalQuip = (kCfg.quips && kCfg.quips[Math.floor(Math.random() * kCfg.quips.length)]) || shieldQuipDeck.next();
              ns.audio.playKalistaFatesCall();
              mistCanvas.triggerBurst('kalista_save');
              if (attempt.bundled && attempt.feed) {
                mistFeed.render(attempt.feed);
              } else {
                mistFeed.push({ region: region, ritualId: 'kalista_save', crime: 'Saved by Kalista (12h Ward)' });
              }
              reapStage.startKalistaSave({
                status: attempt.status,
                ritual: ritualObj,
                offense: cleanOffense,
                tilt: ns.getTiltMeta(state.tiltValue),
                quip: kalQuip,
                isFirstHarvest: isFirstKalistaReap,
                skipLocked: isFirstKalistaReap || !kalistaDiscovered,
                autoSkip: state.autoSkip,
                essenceGained: kalistaEssenceGained,
                itemProcs: kalistaItemProcs,
                cosmeticBorder: getCosmeticBorder(),
                viewerKey: activeProfile ? activeProfile.key : null,
              });
              syncLantern();
            } else if (attempt.reason === 'shielded') {
              var isKalistaShield = Boolean(attempt.status && attempt.status.record && (attempt.status.record.shieldType === 'kalista' || attempt.status.record.protectedBy === 'kalista'));
              var kQuips = ns.KALISTA_EVENT && ns.KALISTA_EVENT.quips;
              var quip = isKalistaShield && kQuips && kQuips.length ? kQuips[Math.floor(Math.random() * kQuips.length)] : shieldQuipDeck.next('Soul Shielded.');
              state.isReaping = false;
              if (isKalistaShield) ns.audio.playKalistaBlock();
              else ns.audio.playShieldBlock();
              reapStage.showShielded({
                status: attempt.status,
                ritual: ritualObj,
                tilt: ns.getTiltMeta(state.tiltValue),
                quip: quip,
                viewerKey: activeProfile ? activeProfile.key : null,
              });
              syncLantern();
            } else {
              state.isReaping = false;
              var tone = attempt.reason === 'rate_limited' || attempt.reason === 'hourly_limit' ? 'warn' : 'error';
              showReapFeedback(attempt.message || 'Speak a valid Riot ID for the lantern.', tone);
              ns.utils.shakeElement(summonerInputWrap);
              if (summonerInput) summonerInput.focus();
            }
            return;
          }

          var displayName = attempt.record.riotId;
          var isKarthus = Boolean(attempt.karthusRequiem);
          var isViegoTrigger = Boolean(attempt.viegoTriggered);
          var isViegoDouble = Boolean(attempt.viegoDouble);
          var isViegoEnded = Boolean(attempt.viegoEnded);
          var isSenna = Boolean(attempt.sennaAbsolution);
          var wasUnderViego = Boolean(!isViegoTrigger && (attempt.viegoActive || isViegoEnded || isViegoDouble));
          var bonusSouls = Number(attempt.bonusSouls) || (isKarthus ? 3 : isViegoDouble ? 2 : isSenna ? 2 : 1);
          var effectiveRitualId = isKarthus
            ? 'karthus_requiem'
            : isViegoTrigger
              ? 'viego_domination'
              : isSenna
                ? 'senna_absolution'
                : ritualObj.id;
          var isFirstHarvestReceipt = isFirstVisitZeroSouls();
          var encounterChampId = isKarthus
            ? 'karthus'
            : isViegoTrigger
              ? 'viego'
              : isSenna
                ? 'senna'
                : ritualObj.id === 'realm_of_death'
                  ? 'mordekaiser'
                  : null;
          var encounterDiscovered = !encounterChampId || !ns.isChampionDiscovered
            ? true
            : ns.isChampionDiscovered(encounterChampId, activeProfile);

          var localStreak = null;
          if (attempt.dailyContract && shop && typeof shop.syncDailyContract === 'function') {
            shop.syncDailyContract(attempt.dailyContract);
          }
          var qNow = !attempt.shop && shop && typeof shop.applyOfflineHarvest === 'function'
            ? shield.getHourlyQuotaStatus()
            : null;
          var reapRewards = resolveHarvestShopRewards(
            attempt,
            qNow
              ? {
                  isChampion: Boolean(isKarthus || isViegoTrigger || isSenna),
                  baseSouls: bonusSouls,
                  ritualId: ritualObj.id,
                  crime: cleanOffense,
                  twinHarvest: Boolean(attempt.twinHarvest),
                  infinityEdgeCrit: Boolean(attempt.infinityEdgeCrit),
                  sunderedSkyProc: Boolean(attempt.sunderedSkyProc),
                  doubleSource: attempt.doubleSource || null,
                  wasUnderViego: wasUnderViego,
                  remainingBeforeReap: qNow.remaining + 1,
                  priorAttempts: Math.max(0, qNow.used - 1),
                  hourlyLimit: qNow.limit,
                  dailyStreakIncremented: willIncrementDailyStreak(),
                  suppressOrbs: true,
                }
              : null
          );
          var reapEssenceGained = reapRewards.essenceGained;
          var reapItemProcs = reapRewards.itemProcs;
          if (reapRewards.offlineReward) {
            if (reapRewards.offlineReward.bonusSouls > 0) {
              bonusSouls += reapRewards.offlineReward.doubled
                ? reapRewards.offlineReward.bonusSouls * 2
                : reapRewards.offlineReward.bonusSouls;
            }
            if (reapRewards.offlineReward.goldenFrenzy) {
              bonusSouls *= 2;
            }
            localStreak = recordDailyStreak(null);
            if (localStreak && localStreak.nextItemState && typeof shop.applyOfflineDailyStreak === 'function') {
              var zProcs = shop.applyOfflineDailyStreak(localStreak);
              for (var zp = 0; zp < zProcs.length; zp++) reapItemProcs.push(zProcs[zp]);
            }
          }
          if (shop && reapItemProcs.length && typeof shop.triggerItemProcEffects === 'function') {
            shop.triggerItemProcEffects(reapItemProcs, { deferUntilReturn: true });
          }

          if (shield.getStoreMode() !== 'remote' || (activeProfile && !attempt.stats)) {
            var viegoCount =
              (attempt.record && attempt.record.viego && attempt.record.viego.reapsUnderViego) ||
              (attempt.viego && attempt.viego.reapsUnderViego) ||
              0;
            var achStreak = evaluateLocalAchievements({
              isKarthus: isKarthus,
              isViegoTrigger: isViegoTrigger,
              isSenna: isSenna,
              ritualId: ritualObj.id,
              region: region,
              bonusSouls: bonusSouls,
              reapsUnderViego: viegoCount,
            });
            if (!localStreak) localStreak = achStreak;
          } else if ((Array.isArray(attempt.newlyUnlocked) && attempt.newlyUnlocked.length) || attempt.stats) {
            profile.handleUnlockedAchievements(attempt.newlyUnlocked, attempt.bonuses, attempt.stats);
            eventsHud.renderHourlyQuota();
          }

          if (isKarthus) ns.audio.playKarthusRequiem();
          else if (isViegoTrigger) ns.audio.playViegoDomination();
          else if (isSenna) { /* Charge & blast audio fire inside startSennaAbsolution timeline */ }
          else ns.audio.playRitual(ritualObj.id, state.tiltValue, { viegoActive: wasUnderViego, viegoDouble: isViegoDouble });

          if (!isSenna) {
            mistCanvas.triggerBurst(effectiveRitualId);
          }
          if (isViegoDouble) setTimeout(function () { mistCanvas.triggerBurst('viego_echo'); }, 680);

          bumpLocalSoulCount(bonusSouls);
          if (wisps && typeof wisps.syncEmpoweredUI === 'function') wisps.syncEmpoweredUI();
          var publicSin = ns.getPublicSin ? ns.getPublicSin(cleanOffense) : '';
          var feedRitualId = isViegoDouble ? 'viego_echo' : effectiveRitualId;
          var feedCrime = isKarthus
            ? 'Marked by Requiem (+3)'
            : isViegoTrigger
              ? 'Possessed by the Ruined King'
              : isSenna
                ? 'Absolution by Senna (+1 Bonus Soul)'
                : isViegoDouble
                  ? 'Ruined Echo (+2)'
                  : publicSin;

          if (attempt.bundled) {
            if (attempt.daily) {
              vault.applyDailyPayload(
                soulStore.normalizeDailyPayload ? soulStore.normalizeDailyPayload(attempt.daily) : attempt.daily
              );
            }
            if (attempt.leaderboard) {
              vault.renderLeaderboard(attempt.leaderboard);
            }
            if (attempt.feed) {
              mistFeed.render(attempt.feed);
            }
            if (profile.recordLocalHarvest) {
              profile.recordLocalHarvest(
                attempt.reapEvent || {
                  targetKey: attempt.record.key,
                  targetRiotId: displayName,
                  targetRegion: region,
                  ritualId: effectiveRitualId,
                  crime: cleanOffense,
                  bonusSouls: bonusSouls,
                  timestamp: attempt.record.reapedAt,
                }
              );
            }
          } else {
            soulStore
              .recordLeaderboardHarvest({ wardenName: activeProfile ? activeProfile.username : '', crime: publicSin, amount: bonusSouls })
              .then(function (d) {
                vault.renderLeaderboard(d);
                if (!d || typeof d.total !== 'number') {
                  return soulStore.incrementDailyCount(bonusSouls).then(function (daily) { vault.applyDailyPayload(daily); });
                }
              })
              .catch(function () {});

            profile
              .recordHarvest({
                targetKey: attempt.record.key,
                targetRiotId: displayName,
                targetRegion: region,
                ritualId: effectiveRitualId,
                crime: cleanOffense,
                bonusSouls: bonusSouls,
                timestamp: attempt.record.reapedAt,
              })
              .catch(function () {});

            mistFeed.push({ region: region, ritualId: feedRitualId, crime: feedCrime });
          }

          if (!isViegoTrigger) {
            eventsHud.syncViegoPresence();
            syncLantern();
          }

          var ironCladReceipt = Boolean(
            (attempt.bonuses && attempt.bonuses.ironCladReceipt) ||
            (activeProfile && activeProfile.bonuses && activeProfile.bonuses.ironCladReceipt)
          );
          var fiddleTerrified = Boolean(ns.isFiddleTerrifiedSession && ns.isFiddleTerrifiedSession());
          var stagePayload = {
            targetName: displayName,
            offense: cleanOffense,
            ritual: ritualObj,
            tilt: ns.getTiltMeta(state.tiltValue),
            region: region,
            reaperRiotId: activeProfile ? activeProfile.username : null,
            bonusSouls: bonusSouls,
            viegoTriggered: isViegoTrigger,
            viegoDouble: isViegoDouble,
            viegoEnded: isViegoEnded,
            sennaAbsolution: isSenna,
            wispEmpoweredConsumed: Boolean(attempt.wispEmpoweredConsumed),
            essenceGained: reapEssenceGained,
            itemProcs: reapItemProcs,
            ironCladReceipt: ironCladReceipt,
            fiddleTerrified: fiddleTerrified,
            cosmeticBorder: getCosmeticBorder(),
            isFirstHarvest: isFirstHarvestReceipt,
            skipLocked: isFirstHarvestReceipt || !encounterDiscovered,
            autoSkip: state.autoSkip,
            streak: localStreak || recordDailyStreak(attempt.streak),
            timestamp: attempt.record.reapedAt,
            receiptText: ns.buildHarvestReceipt({
              riotId: displayName,
              crime: cleanOffense,
              ritual: isKarthus
                ? ns.getRitualMeta('karthus_requiem')
                : isViegoTrigger
                  ? ns.getRitualMeta('viego_domination')
                  : isSenna
                    ? ns.getRitualMeta('senna_absolution')
                    : ritualObj,
              viegoDouble: isViegoDouble,
              sennaAbsolution: isSenna,
              ironCladReceipt: ironCladReceipt,
              fiddleTerrified: fiddleTerrified,
              tiltLevel: state.tiltValue,
              region: region,
              reaperRiotId: activeProfile ? activeProfile.username : null,
            }),
          };

          if (encounterChampId && ns.markChampionDiscovered) {
            ns.markChampionDiscovered(encounterChampId, activeProfile);
          }

          if (isFiddleSelfReap && typeof reapStage.startFiddleSelfReap === 'function') {
            stagePayload.fiddleSelfReap = true;
            setTimeout(function () {
              reapStage.startFiddleSelfReap(stagePayload);
            }, 2600);
          } else if (isKarthus) reapStage.startKarthusRequiem(stagePayload);
          else if (isViegoTrigger) reapStage.startViegoDomination(stagePayload);
          else if (isSenna && typeof reapStage.startSennaAbsolution === 'function') {
            stagePayload.onSennaBlast = function () { mistCanvas.triggerBurst('senna_absolution'); };
            reapStage.startSennaAbsolution(stagePayload);
          } else reapStage.start(stagePayload);
        })
        .catch(function () {
          setReapBtnBusy(false);
          state.isReaping = false;
          showReapFeedback('The Black Mist flickered \u2014 try claiming that soul again.', 'error');
        });
    }

    /* ---- Controls, Audio, Paste, Bounty Link, Escape & URL Params ---- */

    function syncTiltUI() {
      var meta = ns.getTiltMeta(state.tiltValue);
      var pct = ((state.tiltValue - 1) / 9) * 100;
      if (tiltSlider) {
        tiltSlider.value = String(state.tiltValue);
        tiltSlider.style.setProperty('--tilt-pct', pct.toFixed(2) + '%');
        tiltSlider.className = 'tilt-slider tier-' + meta.tier;
      }
      if (tiltReadout) tiltReadout.textContent = state.tiltValue + '/10';
      if (tiltBadge) { tiltBadge.textContent = meta.label; tiltBadge.className = 'tilt-badge tier-' + meta.tier; }
      if (tiltHint) tiltHint.textContent = meta.hint;
      mistCanvas.setTiltLevel(state.tiltValue);
      syncLantern();
    }

    function syncAudioControls() {
      var eff = state.muted ? 0 : state.volume;
      ns.audio.setVolume(state.volume / 100);
      ns.audio.setMuted(state.muted);
      if (muteBtn) {
        muteBtn.classList.toggle('muted', state.muted);
        muteBtn.setAttribute('aria-label', state.muted ? 'Unmute sound effects' : 'Mute sound effects');
        muteBtn.title = state.muted ? 'Unmute SFX' : 'Mute SFX';
      }
      if (muteIconOn) muteIconOn.classList.toggle('hidden', state.muted);
      if (muteIconOff) muteIconOff.classList.toggle('hidden', !state.muted);
      if (volumeSlider) {
        volumeSlider.value = String(eff);
        volumeSlider.style.setProperty('--vol-pct', eff + '%');
        volumeSlider.title = state.muted ? 'Muted (0%)' : 'Volume: ' + eff + '%';
      }
      ns.utils.storage.set(VOLUME_KEY, state.volume);
      ns.utils.storage.set(MUTED_KEY, state.muted ? '1' : '0');
    }

    function autoDetectRegion(rawVal) {
      if (!rawVal || !ns.normalizeRiotId || !ns.guessRegionFromTag) return;
      var parsed = ns.normalizeRiotId(rawVal);
      if (!parsed || !parsed.hasTag) return;
      var guessed = ns.guessRegionFromTag(parsed.tag);
      if (guessed && guessed !== state.region) {
        setRegion(guessed);
        ns.utils.restartCssAnimation(regionSelect, 'region-auto-flash', 900);
      }
    }

    if (regionSelect) {
      regionSelect.innerHTML = ns.REGIONS.map(function (r) {
        return '<option value="' + r.id + '"' + (r.id === state.region ? ' selected' : '') + '>' + ns.escapeHtml(r.label) + '</option>';
      }).join('');
      regionSelect.addEventListener('change', function () { setRegion(regionSelect.value); });
    }
    if (tiltSlider) {
      tiltSlider.addEventListener('input', function (e) {
        state.tiltValue = Number(e.target.value);
        syncTiltUI();
      });
    }
    if (offenseInput) offenseInput.addEventListener('input', syncOffensePillSelection);
    if (sampleNameBtn && summonerInput) {
      sampleNameBtn.addEventListener('click', function () {
        var cur = summonerInput.value;
        var candidates = ns.SAMPLE_TARGETS.filter(function (s) { return s !== cur; });
        var pick = candidates[Math.floor(Math.random() * candidates.length)] || ns.SAMPLE_TARGETS[0];
        var sampleId = ns.normalizeRiotId ? ns.normalizeRiotId(pick) : null;
        var guessed = sampleId && ns.guessRegionFromTag ? ns.guessRegionFromTag(sampleId.tag) : null;
        if (guessed) setRegion(guessed);
        ns.typingFx.typewriterFill(summonerInput, pick, 22, function () { syncBountyLinkVisibility(); });
        syncBountyLinkVisibility(true);
        if (offenseInput && !offenseInput.value) {
          var sampleSin = ns.OFFENSE_TAGS[Math.floor(Math.random() * ns.OFFENSE_TAGS.length)];
          ns.typingFx.typewriterFill(offenseInput, sampleSin, 18, syncOffensePillSelection);
        }
        summonerInput.focus();
      });
    }
    if (reapForm) {
      reapForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (isFiddleAmbushActive()) {
          fiddlesticks.triggerRetaliationAttack();
          showReapFeedback('03:33 \u2014 Fiddlesticks blocks your harvest! Banish him first.', 'error');
          return;
        }
        executeReap(summonerInput ? summonerInput.value : '', offenseInput ? offenseInput.value : '', getSelectedRitual());
      });
    }
    if (altarSkipBtn) {
      altarSkipBtn.addEventListener('click', function () {
        if (isFiddleAmbushActive()) {
          if (fiddlesticks.canSkip && fiddlesticks.canSkip()) fiddlesticks.skip();
          return;
        }
        if (!hasCompletedFirstReap()) return;
        state.autoSkip = !state.autoSkip;
        ns.utils.storage.set(AUTO_SKIP_KEY, state.autoSkip ? '1' : '0');
        syncAltarSkipButton(false);
      });
    }
    if (muteBtn) {
      muteBtn.addEventListener('click', function () {
        if (state.muted) {
          state.muted = false;
          if (state.volume === 0) state.volume = lastNonZeroVolume || 85;
        } else {
          state.muted = true;
        }
        syncAudioControls();
      });
    }
    if (volumeSlider) {
      volumeSlider.addEventListener('input', function (e) {
        var nextVol = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
        state.volume = nextVol;
        if (nextVol > 0) { lastNonZeroVolume = nextVol; state.muted = false; }
        else { state.muted = true; }
        syncAudioControls();
      });
    }
    if (openVaultBtn) openVaultBtn.addEventListener('click', function () { vault.open('leaderboard'); });
    if (ns.KOFI && tributeKofiLink && ns.KOFI.url) {
      tributeKofiLink.href = ns.KOFI.url;
    }
    ns.openTributeModal = function () {
      if (isFiddleAmbushActive()) {
        fiddlesticks.triggerRetaliationAttack();
        showReapFeedback('03:33 \u2014 No tribute can save you! Click Fiddlesticks 3 times to banish.', 'error');
        return;
      }
      tributeModal.open();
    };

    if (summonerInput) {
      summonerInput.addEventListener('input', function () {
        showReapFeedback('');
        syncBountyLinkVisibility();
        autoDetectRegion(summonerInput.value);
      });
      summonerInput.addEventListener('paste', function (e) {
        if (!ns.cleanLeagueChatPaste || !e.clipboardData) return;
        var raw = e.clipboardData.getData('text');
        if (!raw) return;
        var cleaned = ns.cleanLeagueChatPaste(raw);
        if (!cleaned) return;
        if (cleaned !== raw.trim()) {
          e.preventDefault();
          summonerInput.value = cleaned.slice(0, 42);
          ns.typingFx.syncMirror(summonerInput);
          showReapFeedback('');
          syncBountyLinkVisibility();
          autoDetectRegion(summonerInput.value);
        } else {
          setTimeout(function () {
            syncBountyLinkVisibility();
            autoDetectRegion(summonerInput.value);
          }, 0);
        }
      });
    }

    if (copyBountyLinkBtn) {
      var bountyResetId = null;
      copyBountyLinkBtn.addEventListener('click', function () {
        var rawVal = ensureRiotTag(summonerInput ? summonerInput.value : '', state.region);
        var validation = ns.validateRiotId ? ns.validateRiotId(rawVal) : { ok: Boolean(rawVal.trim()), id: { display: rawVal.trim() } };
        if (!validation.ok || !validation.id) {
          showReapFeedback(validation.message || 'Enter a Riot ID first to copy a bounty link.', 'error');
          ns.utils.shakeElement(summonerInputWrap);
          if (summonerInput) summonerInput.focus();
          return;
        }
        var link = ns.buildReapLink({
          target: validation.id.display,
          region: state.region,
          crime: ns.sanitizeCrime ? ns.sanitizeCrime(offenseInput ? offenseInput.value : '') : '',
          ritual: getSelectedRitual().id,
        });
        ns.copyText(link).then(function (ok) {
          copyBountyLinkBtn.classList.toggle('copied', ok);
          if (copyBountyLinkLabel) copyBountyLinkLabel.textContent = ok ? 'Bounty Copied!' : 'Copy Failed';
          if (bountyResetId) clearTimeout(bountyResetId);
          bountyResetId = setTimeout(function () {
            copyBountyLinkBtn.classList.remove('copied');
            if (copyBountyLinkLabel) copyBountyLinkLabel.textContent = 'Copy Bounty Link';
          }, 2200);
        });
      });
    }

    document.addEventListener('keydown', function (e) {
      var key = e.key;
      var isSpace = key === ' ' || key === 'Spacebar' || e.code === 'Space';
      var isEscape = key === 'Escape';
      if (!isSpace && !isEscape) return;

      var targetTag = e.target && e.target.tagName ? String(e.target.tagName).toLowerCase() : '';
      var isTypingTarget = targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select' || Boolean(e.target && e.target.isContentEditable);

      if (reapStage.isOpen() && reapStage.isAnimationPhase()) {
        if (isEscape || (isSpace && !isTypingTarget)) {
          e.preventDefault();
          reapStage.skip();
        }
        return;
      }

      if (isFiddleAmbushActive()) {
        if (isEscape || (isSpace && !isTypingTarget)) {
          if (fiddlesticks.canSkip && fiddlesticks.canSkip()) {
            e.preventDefault();
            fiddlesticks.skip();
          }
        }
        return;
      }

      if (!isEscape) return;
      if (changelog && changelog.isOpen()) changelog.dismiss();
      else if (shop && shop.isOpen()) shop.close();
      else if (tributeModal.isOpen()) tributeModal.close();
      else if (profile.isCompendiumOpen()) profile.closeCompendium();
      else if (profile.isOpen()) profile.close();
      else if (vault.isOpen()) vault.close();
      else if (reapStage.isOpen() && reapStage.isDismissable()) reapStage.close();
    });

    function applyUrlParams() {
      if (typeof URLSearchParams === 'undefined' || !window.location || !window.location.search) return;
      var params = new URLSearchParams(window.location.search);
      var checkParam = String(params.get('check') || '').trim().toLowerCase();
      var openParam = String(params.get('open') || '').trim().toLowerCase();
      var rawBuild = String(params.get('build') || '').trim();
      var rawTarget = params.get('target');
      var rawRegion = params.get('region');
      var rawCrime = params.get('crime');
      var rawRitual = params.get('ritual');
      var didPrefill = false;

      if (rawRegion && ns.getRegion(rawRegion)) setRegion(rawRegion);
      if (rawTarget && summonerInput && ns.validateRiotId) {
        var v = ns.validateRiotId(rawTarget);
        if (v.ok && v.id) {
          summonerInput.value = v.id.display;
          ns.typingFx.syncMirror(summonerInput);
          syncBountyLinkVisibility();
          didPrefill = true;
          if (!rawRegion && v.id.tag && ns.guessRegionFromTag) {
            var guessed = ns.guessRegionFromTag(v.id.tag);
            if (guessed) setRegion(guessed);
          }
        }
      }
      if (rawCrime !== null && offenseInput) {
        var safeCrime = ns.sanitizeCrime ? ns.sanitizeCrime(rawCrime) : String(rawCrime).trim().slice(0, 60);
        if (safeCrime) {
          offenseInput.value = safeCrime;
          ns.typingFx.syncMirror(offenseInput);
          syncOffensePillSelection();
        }
      }
      if (rawRitual) {
        var matched = ns.RITUALS.find(function (r) { return r.id === String(rawRitual).trim().toLowerCase(); });
        if (matched && isRitualUnlocked(matched)) {
          state.selectedRitualId = matched.id;
          syncActiveRitualCard();
          syncLantern();
        }
      }
      if (didPrefill) ns.utils.restartCssAnimation(summonerInputWrap, 'prefill-highlight', 2800);

      if (openParam === 'shop' || rawBuild) {
        if (shop && typeof shop.open === 'function') shop.open();
        if (rawBuild && shop && typeof shop.applyBuildPreview === 'function') {
          shop.applyBuildPreview(rawBuild.split(','));
        }
      } else if (openParam === 'compendium') {
        if (profile && typeof profile.openCompendium === 'function') profile.openCompendium();
      } else if (openParam === 'vault') {
        if (vault && typeof vault.open === 'function') vault.open('leaderboard');
      } else if (openParam === 'profile' || checkParam === 'profile') {
        profile.open();
      } else if (didPrefill && summonerInput) {
        setTimeout(function () {
          summonerInput.focus();
          if (typeof summonerInput.select === 'function') summonerInput.select();
        }, 80);
      }
    }

    var devPreviewCtx = {
      state: state,
      shield: shield,
      profile: profile,
      mistCanvas: mistCanvas,
      reapStage: reapStage,
      eventsHud: eventsHud,
      fiddlesticks: fiddlesticks,
      summonerInput: summonerInput,
      offenseInput: offenseInput,
      getSelectedRitual: getSelectedRitual,
      syncLantern: syncLantern,
    };

    function shouldLoadDevPreviews() {
      if (ns.isLocalDevHost && ns.isLocalDevHost()) return true;
      try {
        return typeof URLSearchParams !== 'undefined' &&
          new URLSearchParams(window.location.search).get('dev') === '1';
      } catch (_err) {
        return false;
      }
    }

    if (typeof ns.registerDevPreviews === 'function') {
      ns.registerDevPreviews(devPreviewCtx);
    } else if (shouldLoadDevPreviews() && typeof document !== 'undefined') {
      var devScript = document.createElement('script');
      devScript.src = './js/ui/devPreview.js?v=20261225v3';
      devScript.defer = true;
      devScript.onload = function () {
        if (typeof ns.registerDevPreviews === 'function') {
          ns.registerDevPreviews(devPreviewCtx);
        }
      };
      document.body.appendChild(devScript);
    }

    // Boot sequence
    // Safe lazy audio preloading on hover/focus (keeps initial page load instant)
    if (ritualGridEl && ns.audio && typeof ns.audio.preloadForRitual === 'function') {
      var warmRitual = function (e) {
        var card = e.target && e.target.closest ? e.target.closest('.ritual-card[data-ritual]') : null;
        if (!card) return;
        ns.audio.preloadForRitual(card.getAttribute('data-ritual'), {
          viegoActive: Boolean(eventsHud && eventsHud.isViegoModeActive()),
        });
      };
      ritualGridEl.addEventListener('pointerenter', warmRitual, true);
      ritualGridEl.addEventListener('focusin', warmRitual);
    }
    if (reapCtaBtn && ns.audio && typeof ns.audio.preloadForRitual === 'function') {
      var warmSubmit = function () {
        ns.audio.preloadForRitual(state.selectedRitualId, {
          viegoActive: Boolean(eventsHud && eventsHud.isViegoModeActive()),
        });
      };
      reapCtaBtn.addEventListener('pointerenter', warmSubmit, { passive: true });
      reapCtaBtn.addEventListener('focus', warmSubmit);
    }

    var initialCachedProfile = profile.getProfile();
    if (initialCachedProfile && initialCachedProfile.bonuses) {
      shield.setAccountBonuses(initialCachedProfile.bonuses);
    }
    syncAudioControls();
    ns.typingFx.init({ primaryInputs: [summonerInput, offenseInput] });
    initOffensePills();
    renderRitualCards();
    eventsHud.syncMordeAura();
    eventsHud.syncViegoPresence();
    eventsHud.renderHourlyQuota();
    vault.renderDailyCounter();
    vault.refreshDailyCount();
    mistFeed.refresh();
    mistFeed.startPolling();
    eventsHud.startTicker();
    fiddlesticks.startTicker();
    if (wisps) wisps.start();
    if (goldenSoul) goldenSoul.start();
    syncTiltUI();
    applyUrlParams();
    syncBountyLinkVisibility();
    syncAltarSkipButton(false);
    if (changelog && typeof changelog.checkAndAutoOpen === 'function') {
      changelog.checkAndAutoOpen();
    }

    if (soulStore.getActorStatus) {
      soulStore
        .getActorStatus(initialCachedProfile ? initialCachedProfile.key : null)
        .then(function (statusData) {
          if (!statusData) return;
          shield.syncActorStatusFromServer(statusData);
          if (statusData.shop && shop && typeof shop.syncFromServer === 'function') {
            shop.syncFromServer(statusData.shop, { suppressOrbs: true });
          }
          if (statusData.dailyContract && shop && typeof shop.syncDailyContract === 'function') {
            shop.syncDailyContract(statusData.dailyContract);
          }
          eventsHud.renderHourlyQuota();
          eventsHud.syncViegoPresence();
          if (wisps && typeof wisps.syncFromServerStatus === 'function') {
            wisps.syncFromServerStatus(statusData);
          }
          syncLantern();
        })
        .catch(function () {});
    }

    // Register lightweight app-shell service worker on HTTPS / localhost
    if (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      window.location &&
      (window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1')
    ) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }

    // Idle-warm lazy champion cutouts so encounters & animations never pop in late
    var warmChampionImages = function () {
      try {
        if (typeof navigator !== 'undefined' && navigator.connection && navigator.connection.saveData) return;
        var nodes = document.querySelectorAll('[data-src^="./img/"]');
        var seen = Object.create(null);
        for (var wi = 0; wi < nodes.length; wi++) {
          var src = nodes[wi].getAttribute('data-src');
          if (!src || seen[src]) continue;
          seen[src] = true;
          var pre = new Image();
          pre.decoding = 'async';
          pre.src = src;
          if (typeof pre.decode === 'function') {
            pre.decode().catch(function () {});
          }
        }
      } catch (_err) {}
    };
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(warmChampionImages, { timeout: 3000 });
    } else if (typeof setTimeout === 'function') {
      setTimeout(warmChampionImages, 2400);
    }
  });
})((window.SoulHarvester = window.SoulHarvester || {}));
