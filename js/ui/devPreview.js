(function (ns) {
  'use strict';

  /**
   * Registers owner console preview helpers (`SoulHarvester.preview*`).
   * On non-localhost hosts, Viego previews use an in-memory override so real localStorage state isn't mutated.
   */
  ns.registerDevPreviews = function registerDevPreviews(ctx) {
    function buildPreviewBase(sampleName, ritualOverride, extra) {
      var target = String(sampleName || (ctx.summonerInput && ctx.summonerInput.value) || 'Yasuo010Spike#EUW').trim();
      var id = ns.normalizeRiotId ? ns.normalizeRiotId(target) : { key: target.toLowerCase(), display: target };
      var cleanOff = (ctx.offenseInput && ctx.offenseInput.value) || '0/10 Powerspike';
      var activeProfile = ctx.profile && ctx.profile.getProfile ? ctx.profile.getProfile() : null;
      var ritualObj = ctx.getSelectedRitual();
      var receiptRitual = ritualOverride || ritualObj;
      var tiltVal = ctx.state.tiltValue;
      var region = ctx.state.region;

      return Object.assign(
        {
          id: id,
          targetName: id.display,
          offense: cleanOff,
          ritual: ritualObj,
          tilt: ns.getTiltMeta(tiltVal),
          region: region,
          reaperRiotId: activeProfile ? activeProfile.username : null,
          bonusSouls: 1,
          timestamp: Date.now(),
          receiptText: ns.buildHarvestReceipt({
            riotId: id.display,
            crime: cleanOff,
            ritual: receiptRitual,
            viegoDouble: Boolean(extra && extra.viegoDouble),
            tiltLevel: tiltVal,
            region: region,
            reaperRiotId: activeProfile ? activeProfile.username : null,
          }),
        },
        extra || {}
      );
    }

    function activatePreviewViego(displayName, doubleProcs) {
      var q = ctx.shield.getHourlyQuotaStatus();
      var vState = {
        active: true,
        hourBucket: q.hourBucket,
        resetAt: q.resetAt,
        triggeredAt: Date.now(),
        triggeredTarget: displayName,
        doubleProcs: doubleProcs || 0,
        reapsUnderViego: doubleProcs || 0,
        remainingReaps: Math.max(1, q.remaining),
      };
      if (ns.isLocalDevHost && ns.isLocalDevHost()) ctx.shield.saveViegoState(vState);
      else ctx.shield.setPreviewViegoState(vState);
    }

    ns.previewKalista = function (sampleName) {
      var base = buildPreviewBase(sampleName);
      var now = Date.now();
      var cfg = ns.KALISTA_EVENT || { protectionHours: 12, quips: ['Kalista intervened!'] };
      var mockRecord = {
        key: base.id.key,
        riotId: base.targetName,
        region: base.region,
        reapedAt: now,
        protectedAt: now,
        shieldUntil: now + (cfg.protectionHours || 12) * 3600000,
        shieldType: 'kalista',
        protectedBy: 'kalista',
        reapCount: 0,
        lastCrime: base.offense,
        lastRitual: base.ritual.id,
      };
      ns.audio.playKalistaFatesCall();
      ctx.mistCanvas.triggerBurst('kalista_save');
      if (ns.isLocalDevHost && ns.isLocalDevHost() && ctx.profile && ctx.profile.getProfile()) {
        var kp = ctx.profile.getProfile();
        var kStreak = ((kp.stats && kp.stats.kalistaStreak) || 0) + 1;
        var kIds = ['oathsworn_piercer'];
        if (kStreak >= 2) kIds.push('twice_bound');
        ctx.profile.handleUnlockedAchievements(kIds, null, Object.assign({}, kp.stats || {}, { kalistaStreak: kStreak, karthusStreak: 0 }));
      }
      ctx.reapStage.startKalistaSave({
        status: { id: base.id, status: 'shielded', record: mockRecord, remainingMs: mockRecord.shieldUntil - now },
        ritual: base.ritual,
        offense: base.offense,
        tilt: base.tilt,
        quip: cfg.quips[Math.floor(Math.random() * cfg.quips.length)],
        viewerKey: null,
      });
    };

    ns.previewKarthus = function (sampleName) {
      var payload = buildPreviewBase(sampleName, ns.getRitualMeta('karthus_requiem'), { bonusSouls: 3 });
      ns.audio.playKarthusRequiem();
      ctx.mistCanvas.triggerBurst('karthus_requiem');
      if (ns.isLocalDevHost && ns.isLocalDevHost() && ctx.profile && ctx.profile.getProfile()) {
        var cp = ctx.profile.getProfile();
        var prevS = cp.stats || {};
        var cStreak = (Number(prevS.karthusStreak) || 0) + 1;
        var isSurge = Boolean(
          (document.body && document.body.classList.contains('morde-event-active')) ||
          (ns.isBlackMistSurgeActive && ns.isBlackMistSurgeActive())
        );
        var surgeCount = isSurge ? (Number(prevS.surgeKarthusCount) || 0) + 1 : Number(prevS.surgeKarthusCount) || 0;
        var cIds = ['first_sin_sealed', 'chorus_deathsinger'];
        if (cStreak >= 2) cIds.push('encore_deathsinger');
        if (surgeCount >= 3) cIds.push('dark_sovereigns_chosen');
        ctx.profile.handleUnlockedAchievements(
          cIds,
          null,
          Object.assign({}, prevS, { kalistaStreak: 0, karthusStreak: cStreak, surgeKarthusCount: surgeCount })
        );
      }
      ctx.reapStage.startKarthusRequiem(payload);
    };

    ns.previewSenna = function (sampleName) {
      var payload = buildPreviewBase(sampleName, ns.getRitualMeta('senna_absolution'), {
        bonusSouls: 2,
        sennaAbsolution: true,
        essenceGained: 2,
        itemProcs: ['senna_absolution'],
        onSennaBlast: function () {
          if (ctx.mistCanvas && typeof ctx.mistCanvas.triggerBurst === 'function') {
            ctx.mistCanvas.triggerBurst('senna_absolution');
          }
        },
      });
      if (ns.isLocalDevHost && ns.isLocalDevHost() && ctx.profile && ctx.profile.getProfile()) {
        var sp = ctx.profile.getProfile();
        ctx.profile.handleUnlockedAchievements(
          [],
          null,
          Object.assign({}, sp.stats || {}, { sennaWitnessed: true })
        );
      }
      if (ctx.reapStage && typeof ctx.reapStage.startSennaAbsolution === 'function') {
        ctx.reapStage.startSennaAbsolution(payload);
      }
    };

    ns.previewViego = function (sampleName) {
      var payload = buildPreviewBase(sampleName, ns.getRitualMeta('viego_domination'), { viegoTriggered: true });
      if (document.body) document.body.classList.remove('viego-active');
      activatePreviewViego(payload.targetName, 0);
      if (ns.isLocalDevHost && ns.isLocalDevHost() && ctx.profile && ctx.profile.getProfile()) {
        var vp = ctx.profile.getProfile();
        ctx.profile.handleUnlockedAchievements([], null, Object.assign({}, vp.stats || {}, { viegoWitnessed: true }));
      }
      ns.audio.playViegoDomination();
      ctx.mistCanvas.triggerBurst('viego_domination');
      ctx.reapStage.startViegoDomination(payload);
    };

    ns.previewViegoDouble = function (sampleName) {
      var payload = buildPreviewBase(sampleName, null, { bonusSouls: 2, viegoDouble: true });
      if (!ctx.eventsHud.isViegoModeActive()) {
        activatePreviewViego(payload.targetName, 1);
        ctx.eventsHud.syncViegoPresence();
        ctx.syncLantern();
      }
      ns.audio.playRitual(payload.ritual.id, ctx.state.tiltValue, { viegoActive: true, viegoDouble: true });
      ctx.mistCanvas.triggerBurst(payload.ritual.id);
      setTimeout(function () { ctx.mistCanvas.triggerBurst('viego_echo'); }, 680);
      ctx.reapStage.start(payload);
    };

    ns.clearViego = function () {
      ctx.shield.clearViegoState();
      ctx.eventsHud.syncViegoPresence();
      ctx.syncLantern();
    };

    ns.previewKindred = function (interrupted, sampleName) {
      var mode = String(interrupted || 'karthus').trim().toLowerCase();
      if (mode !== 'karthus' && mode !== 'kalista' && mode !== 'viego' && mode !== 'normal') mode = 'karthus';
      var payload = buildPreviewBase(sampleName, ns.getRitualMeta('kindred_respite'), {
        interrupted: mode,
        onKindredShot: function () { ctx.mistCanvas.triggerBurst('kindred_respite'); },
      });
      if (ns.isLocalDevHost && ns.isLocalDevHost() && ctx.profile && ctx.profile.getProfile()) {
        var kp = ctx.profile.getProfile();
        var kAch = mode === 'karthus' || mode === 'kalista' || mode === 'viego' ? ['lambs_denial'] : [];
        ctx.profile.handleUnlockedAchievements(
          kAch,
          null,
          Object.assign({}, kp.stats || {}, { kindredWitnessed: true })
        );
      }
      if (mode === 'karthus') {
        ns.audio.playKarthusRequiem();
        ctx.mistCanvas.triggerBurst('karthus_requiem');
      } else if (mode === 'kalista') {
        ns.audio.playKalistaFatesCall();
        ctx.mistCanvas.triggerBurst('kalista_save');
      } else if (mode === 'viego') {
        ns.audio.playViegoDomination();
        ctx.mistCanvas.triggerBurst('viego_domination');
      } else {
        ns.audio.playRitual(payload.ritual.id, ctx.state.tiltValue, {});
        ctx.mistCanvas.triggerBurst(payload.ritual.id);
      }
      ctx.reapStage.startKindredRespite(payload);
    };

    ns.previewMorde = function () { ctx.eventsHud.setMordePreview(true); };
    ns.clearMorde = function () { ctx.eventsHud.setMordePreview(false); };
    ns.previewKindredGaze = function (durationMs) { ctx.eventsHud.triggerKindredGaze(durationMs); };
    ns.clearKindredGaze = function () { ctx.eventsHud.clearKindredGaze(); };
    ns.previewFiddlesticks = function (durationMs) {
      if (!ctx.fiddlesticks) return false;
      return ctx.fiddlesticks.triggerAmbush({ preview: true, durationMs: durationMs });
    };
    ns.clearFiddlesticks = function () {
      if (ctx.fiddlesticks) ctx.fiddlesticks.endAmbush('preview_clear');
    };
    ns.previewFiddleSelfReap = function () {
      if (ctx.reapStage && typeof ctx.reapStage.triggerFiddleWorldChaos === 'function') {
        ctx.reapStage.triggerFiddleWorldChaos();
      }
      if (ns.audio && typeof ns.audio.playFiddlesticksSelfCurse === 'function') {
        ns.audio.playFiddlesticksSelfCurse();
      }
      setTimeout(function () {
        if (ctx.reapStage && typeof ctx.reapStage.startFiddleSelfReap === 'function') {
          ctx.reapStage.startFiddleSelfReap({
            targetName: 'YOURSOUL#EUW',
            bonusSouls: 1,
            essenceGained: 1,
            receiptText: '03:33 // YOURSOUL#EUW — SELF-HARVESTED (+1 SOUL · +1 ESSENCE)',
          });
        }
      }, 2600);
    };

    if (ns.isLocalDevHost && ns.isLocalDevHost()) {
      ns.devSignIn = function (username) {
        if (!ctx.profile) return null;
        var clean = String(username || 'LocalWarden').trim().slice(0, 18) || 'LocalWarden';
        var existing = ctx.profile.getProfile();
        ctx.profile.authScope = 'local';
        ctx.profile.saveProfile({
          username: clean,
          usernameKey: clean.toLowerCase(),
          discordId: '999000111222333444',
          discordUsername: clean.toLowerCase(),
          discordAvatar: null,
          createdAt: (existing && existing.createdAt) || Date.now(),
          achievements: (existing && existing.achievements) || {},
          stats: (existing && existing.stats) || {},
        });
        ctx.profile.refreshHistory();
        if (ctx.profile.isOpen()) ctx.profile.render();
        return ctx.profile.getProfile();
      };

      ns.previewAchievement = function (id) {
        if (!ctx.profile) return;
        if (!ctx.profile.getProfile()) ns.devSignIn();
        var list =
          id === 'all'
            ? (ns.ACHIEVEMENTS || []).map(function (a) { return a.id; })
            : [String(id || 'whisper_lantern').trim().toLowerCase()];

        list.forEach(function (achId, idx) {
          setTimeout(function () {
            var p = ctx.profile.getProfile();
            if (p && p.achievements && p.achievements[achId]) {
              // Already unlocked — still replay toast + rarity sound for quick testing
              ctx.profile.showAchievementToast(achId);
            } else {
              ctx.profile.handleUnlockedAchievements([achId]);
            }
          }, idx * 900);
        });
      };

      ns.unlockAll = function () {
        if (!ctx.profile) return null;
        if (!ctx.profile.getProfile()) ns.devSignIn();
        var p = ctx.profile.getProfile();
        var now = Date.now();
        var allAch = {};
        (ns.ACHIEVEMENTS || []).forEach(function (a) { allAch[a.id] = now; });
        if (ns.markFiddlesticksLocalUnlocked) ns.markFiddlesticksLocalUnlocked();
        var nextStats = Object.assign({}, p.stats || {}, {
          lifetimeSouls: Math.max(500, (p.stats && p.stats.lifetimeSouls) || 0),
          dailySouls: Math.max(100, (p.stats && p.stats.dailySouls) || 0),
          mordeWindowSouls: Math.max(10, (p.stats && p.stats.mordeWindowSouls) || 0),
          dailyStreak: Math.max(30, (p.stats && p.stats.dailyStreak) || 0),
          bestDailyStreak: Math.max(30, (p.stats && p.stats.bestDailyStreak) || 0),
          viegoWitnessed: true,
          kindredWitnessed: true,
          fiddlesticksWitnessed: true,
          sennaWitnessed: true,
          ritualCounts: { lantern: 3, shatter: 3, iron_curse: 3, perma_mute: 3 },
          regionsHarvested: (ns.REGIONS || []).map(function (r) { return r.id; }),
        });
        ctx.profile.saveProfile(
          Object.assign({}, p, {
            boundRiotId: p.boundRiotId || 'LocalWarden#EUW',
            boundKey: p.boundKey || 'localwarden#euw',
            boundRegion: p.boundRegion || 'euw',
            riotVerified: true,
            achievements: allAch,
            stats: nextStats,
          })
        );
        ctx.profile.activeTab = 'achievements';
        ctx.profile.open();
        return ctx.profile.getProfile();
      };

      ns.resetAchievements = function () {
        if (!ctx.profile || !ctx.profile.getProfile()) return;
        var p = ctx.profile.getProfile();
        ctx.profile.saveProfile(
          Object.assign({}, p, {
            achievements: {},
            stats: {},
            bonuses: ns.computeAchievementBonuses({}, {}),
          })
        );
        if (ctx.profile.isOpen()) ctx.profile.render();
      };

      ns.resetLocalLimits = function () {
        ns.utils.storage.remove('soul_harvester_hourly_limit_v1');
        ns.utils.storage.remove('soul_harvester_shield_v1');
        if (ctx.shield && ctx.shield.reapLimiter) ctx.shield.reapLimiter.timestamps = [];
        ctx.eventsHud.renderHourlyQuota();
        ctx.eventsHud.syncViegoPresence();
      };

      ns.getActiveRates = function () {
        var b = (ctx.shield && ctx.shield.bonuses) || {};
        var isSurge =
          (document.body && document.body.classList.contains('morde-event-active')) ||
          (ns.isBlackMistSurgeActive ? ns.isBlackMistSurgeActive() : false);
        var base = 0.02 + (b.rareChanceBonus || 0);
        var surge = 0.05 + (b.rareChanceBonus || 0);
        var kc = (ns.KINDRED_EVENT && ns.KINDRED_EVENT.chances) || { normal: 0.005, bossHijack: 0.08, viegoActive: 0.01 };
        var effRare = isSurge ? surge : base;
        var effKindred = (1 - effRare) * kc.normal + effRare * kc.bossHijack;
        return {
          rareBaseChance: (base * 100).toFixed(1) + '%',
          rareSurgeChance: (surge * 100).toFixed(1) + '%',
          effectiveRareChance: (effRare * 100).toFixed(1) + '%',
          kindredNormalChance: (kc.normal * 100).toFixed(2) + '%',
          kindredBossHijackChance: (kc.bossHijack * 100).toFixed(1) + '%',
          kindredUnderViegoChance: (kc.viegoActive * 100).toFixed(1) + '%',
          effectiveKindredChance: (effKindred * 100).toFixed(2) + '%',
          shieldMinutes: Math.round(((ctx.shield && ctx.shield.cooldownMs) || 3600000) / 60000),
          hourlyLimit: ctx.shield ? ctx.shield.hourlyLimit : 14,
          viegoEchoChance: Math.round((0.1 + (b.viegoEchoBonus || 0)) * 100) + '%',
          twinHarvestChance: Math.round((b.twinHarvestChance || 0) * 100) + '%',
        };
      };
    }
  };
})((window.SoulHarvester = window.SoulHarvester || {}));
