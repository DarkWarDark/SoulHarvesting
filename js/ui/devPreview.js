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
      ctx.reapStage.startKarthusRequiem(payload);
    };

    ns.previewViego = function (sampleName) {
      var payload = buildPreviewBase(sampleName, ns.getRitualMeta('viego_domination'), { viegoTriggered: true });
      if (document.body) document.body.classList.remove('viego-active');
      activatePreviewViego(payload.targetName, 0);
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

    ns.previewMorde = function () { ctx.eventsHud.setMordePreview(true); };
    ns.clearMorde = function () { ctx.eventsHud.setMordePreview(false); };

    if (ns.isLocalDevHost && ns.isLocalDevHost()) {
      ns.resetLocalLimits = function () {
        ns.utils.storage.remove('soul_harvester_hourly_limit_v1');
        ns.utils.storage.remove('soul_harvester_shield_v1');
        if (ctx.shield && ctx.shield.reapLimiter) ctx.shield.reapLimiter.timestamps = [];
        ctx.eventsHud.renderHourlyQuota();
        ctx.eventsHud.syncViegoPresence();
      };
    }
  };
})((window.SoulHarvester = window.SoulHarvester || {}));
