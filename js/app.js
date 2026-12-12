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
        if (target.region) setRegion(target.region);
        if (target.offense) {
          offenseInput.value = target.offense;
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
        syncLantern();
      },
      onReapAnother: function () {
        state.isReaping = false;
        summonerInput.value = '';
        offenseInput.value = '';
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
    });

    ledger = new ns.LedgerController({
      onChange: function () {
        syncLantern();
      },
      getReaperRiotId: function () {
        var activeProfile = profile && profile.getProfile ? profile.getProfile() : null;
        return activeProfile ? activeProfile.riotId : null;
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
        state.selectedRitualId = ritualObj.id;
        if (entry.region) setRegion(entry.region);
        renderOffensePills();
        renderRitualCards();
        executeReap(entry.name, entry.offense || '', ritualObj);
      },
    });

    function syncLantern() {
      var ritual = getSelectedRitual();
      document.documentElement.style.setProperty('--ritual-accent', ritual.accent);
      mistCanvas.setAccent(ritual.accent);
      lantern.update({
        soulCount: ledger.getTotalReaps(),
        tiltLevel: state.tiltValue,
        accent: ritual.accent,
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
          offenseInput.value = offenseInput.value === tag ? '' : tag;
          renderOffensePills();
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

    function syncMordeEventAura() {
      var morde = ns.RITUALS.find(function (r) {
        return r.id === 'realm_of_death';
      });
      var active = Boolean(morde && isRitualUnlocked(morde));
      document.body.classList.toggle('morde-event-active', active);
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
              if (soulStore.pushFeedEvent) {
                soulStore
                  .pushFeedEvent({
                    wardenName: 'Kalista',
                    targetRiotId: attempt.record.riotId,
                    region: region,
                    ritualId: 'kalista_save',
                    crime: 'Reaping prevented by Kalista (12h Ward)',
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
          var isRevenge = Boolean(activeProfile && profile.hasBeenReapedBy(attempt.record.key));
          state.isReaping = true;

          ns.audio.playRitual(ritualObj.id, state.tiltValue);
          mistCanvas.triggerBurst(ritualObj.id);
          ledger.record(displayName, ritualObj.id, cleanOffense, region, state.tiltValue);
          soulStore.incrementDailyCount().then(function (data) {
            vault.applyDailyPayload(data);
          });
          if (soulStore.recordLeaderboardHarvest) {
            soulStore
              .recordLeaderboardHarvest({
                wardenName: activeProfile ? activeProfile.riotId : '',
                crime: cleanOffense,
              })
              .then(function (data) {
                vault.renderLeaderboard(data);
              });
          }
          if (soulStore.pushFeedEvent) {
            soulStore
              .pushFeedEvent({
                wardenName: activeProfile ? activeProfile.riotId : '',
                targetRiotId: displayName,
                region: region,
                ritualId: ritualObj.id,
                crime: cleanOffense,
              })
              .then(renderMistFeed);
          }
          profile.recordHarvest({
            targetKey: attempt.record.key,
            targetRiotId: displayName,
            targetRegion: region,
            ritualId: ritualObj.id,
            crime: cleanOffense,
            timestamp: attempt.record.reapedAt,
          });
          syncLantern();

          reapStage.start({
            targetName: displayName,
            offense: cleanOffense,
            ritual: ritualObj,
            tilt: ns.getTiltMeta(state.tiltValue),
            region: region,
            reaperRiotId: activeProfile ? activeProfile.riotId : null,
            isRevenge: isRevenge,
            timestamp: attempt.record.reapedAt,
            receiptText: ns.buildHarvestReceipt({
              riotId: displayName,
              crime: cleanOffense,
              ritual: ritualObj,
              tiltLevel: state.tiltValue,
              region: region,
              reaperRiotId: activeProfile ? activeProfile.riotId : null,
              isRevenge: isRevenge,
            }),
          });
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
      summonerInput.value = pick;
      var sampleId = ns.normalizeRiotId(pick);
      var guessed = sampleId ? ns.guessRegionFromTag(sampleId.tag) : null;
      if (guessed) setRegion(guessed);
      if (!offenseInput.value) {
        offenseInput.value =
          ns.OFFENSE_TAGS[Math.floor(Math.random() * ns.OFFENSE_TAGS.length)];
        renderOffensePills();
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
          var ritual = isKalistaItem
            ? {
                id: 'kalista_save',
                shortLabel: 'Fate\u2019s Call',
                accent: (ns.KALISTA_EVENT && ns.KALISTA_EVENT.accent) || '#00e5c3',
              }
            : ns.RITUALS.find(function (r) {
                return r.id === item.ritualId;
              }) || ns.RITUALS[0];
          var regionMeta = ns.getRegion ? ns.getRegion(item.region) : null;
          var regionLabel = regionMeta ? regionMeta.label : String(item.region || '').toUpperCase();
          var crimeHtml = item.crime
            ? '<span class="mist-feed-crime">&ldquo;' + ns.escapeHtml(item.crime) + '&rdquo;</span>'
            : '';

          return (
            '<li class="mist-feed-item' +
            (isKalistaItem ? ' is-kalista' : '') +
            '" style="--feed-accent:' +
            ritual.accent +
            '">' +
            '  <span class="mist-feed-accent-dot" aria-hidden="true"></span>' +
            '  <span class="mist-feed-target">' +
            ns.escapeHtml(item.targetRiotId) +
            '</span>' +
            (regionLabel ? '  <span class="mist-feed-region">' + ns.escapeHtml(regionLabel) + '</span>' : '') +
            '  <span class="mist-feed-ritual">' +
            ns.escapeHtml(ritual.shortLabel) +
            '</span>' +
            crimeHtml +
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
          didPrefillTarget = true;
          if (!rawRegion && validated.id.tag && ns.guessRegionFromTag) {
            var guessed = ns.guessRegionFromTag(validated.id.tag);
            if (guessed) setRegion(guessed);
          }
        }
      }

      if (rawCrime !== null) {
        var safeCrime = ns.sanitizeCrime ? ns.sanitizeCrime(rawCrime) : String(rawCrime).trim().slice(0, 160);
        if (safeCrime) {
          offenseInput.value = safeCrime;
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

    // Initial render
    ledger.syncCountBadge();
    renderOffensePills();
    renderRitualCards();
    syncMordeEventAura();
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
  });
})((window.SoulHarvester = window.SoulHarvester || {}));
