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

    var openLedgerBtn = document.getElementById('open-ledger-btn');
    var openVaultBtn = document.getElementById('open-vault-btn');
    var closeVaultBtn = document.getElementById('close-vault-btn');
    var vaultBackdrop = document.getElementById('vault-backdrop');

    var openTributeBtn = document.getElementById('open-tribute-btn');
    var tributeFabLabel = document.getElementById('tribute-fab-label');
    var tributeBackdrop = document.getElementById('tribute-backdrop');
    var closeTributeBtn = document.getElementById('close-tribute-btn');
    var tributeKofiLink = document.getElementById('tribute-kofi-link');

    var dailyCounterText = document.getElementById('daily-counter-text');
    var dailyScopeTag = document.getElementById('daily-scope-tag');
    var dailyCounterPill = document.getElementById('daily-counter-pill');
    var vaultDailyCount = document.getElementById('vault-daily-count');
    var vaultDailyScope = document.getElementById('vault-daily-scope');
    var vaultDailyReset = document.getElementById('vault-daily-reset');
    var dailyState = {
      dayKey: ns.getHarvestDayKey ? ns.getHarvestDayKey() : '',
      count: 0,
      nextResetAt: ns.getNextResetAt ? ns.getNextResetAt() : Date.now() + 3600000,
      scope: 'local',
    };
    var dailyTickId = null;

    var registryForm = document.getElementById('registry-search-form');
    var registryInput = document.getElementById('registry-search-input');
    var registryInputWrap = document.getElementById('registry-input-wrap');
    var registryResultEl = document.getElementById('registry-result');
    var registryModeBadge = document.getElementById('registry-mode-badge');
    var registryTickId = null;
    var registryLastQuery = '';
    var registrySearchSeq = 0;

    var vaultTabLeaderboard = document.getElementById('vault-tab-leaderboard');
    var vaultTabWard = document.getElementById('vault-tab-ward');
    var vaultPanelLeaderboard = document.getElementById('vault-panel-leaderboard');
    var vaultPanelWard = document.getElementById('vault-panel-ward');
    var leaderboardModeBadge = document.getElementById('leaderboard-mode-badge');
    var leaderboardHarvestersEl = document.getElementById('leaderboard-harvesters-list');
    var leaderboardSinsEl = document.getElementById('leaderboard-sins-list');
    var activeVaultTab = 'leaderboard';
    var leaderboardState = {
      harvesters: [],
      sins: [],
      scope: 'local',
    };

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

    function syncTimedRituals() {
      if (!ns.getRitualWindowState) return;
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

    function renderDailyCounter() {
      var countStr = dailyState.count.toLocaleString();
      var isGlobal = dailyState.scope === 'global';
      var remaining = Math.max(0, dailyState.nextResetAt - Date.now());
      var resetStr = ns.formatCountdown ? ns.formatCountdown(remaining) : '';

      if (dailyCounterText) {
        dailyCounterText.innerHTML = '<strong>' + countStr + '</strong> Reaped Today';
      }
      if (dailyScopeTag) {
        dailyScopeTag.textContent = isGlobal ? 'Global' : 'Local';
        dailyScopeTag.classList.toggle('is-global', isGlobal);
      }
      if (dailyCounterPill) {
        dailyCounterPill.title =
          (isGlobal ? 'Global daily harvest' : 'Local daily harvest') +
          ' · resets at 03:00 UTC (in ' + resetStr + ')';
      }
      if (vaultDailyCount) {
        vaultDailyCount.textContent = countStr;
      }
      if (vaultDailyScope) {
        vaultDailyScope.textContent = isGlobal ? 'Global · Live' : 'Local (Offline)';
        vaultDailyScope.classList.toggle('mode-remote', isGlobal);
      }
      if (vaultDailyReset) {
        vaultDailyReset.textContent = 'in ' + resetStr;
      }
    }

    function applyDailyPayload(data) {
      if (!data) return;
      dailyState.dayKey = data.dayKey || dailyState.dayKey;
      dailyState.count = typeof data.count === 'number' ? data.count : dailyState.count;
      dailyState.nextResetAt = data.nextResetAt || dailyState.nextResetAt;
      dailyState.scope = data.scope || 'local';
      renderDailyCounter();
    }

    function renderLeaderboard(data) {
      if (data) {
        leaderboardState.harvesters = Array.isArray(data.harvesters) ? data.harvesters : [];
        leaderboardState.sins = Array.isArray(data.sins) ? data.sins : [];
        leaderboardState.scope = data.scope || 'local';
      }

      var isGlobal = leaderboardState.scope === 'global';
      if (leaderboardModeBadge) {
        leaderboardModeBadge.textContent = isGlobal ? 'Global · Live' : 'Local (Offline)';
        leaderboardModeBadge.classList.toggle('mode-remote', isGlobal);
      }

      var activeProfile = profile.getProfile();
      var myWarden = activeProfile ? String(activeProfile.riotId || '').slice(0, 18).toLowerCase() : '';

      if (leaderboardHarvestersEl) {
        if (!leaderboardState.harvesters.length) {
          leaderboardHarvestersEl.innerHTML =
            '<li class="leaderboard-empty">No souls claimed yet today. Be the first on the board.</li>';
        } else {
          leaderboardHarvestersEl.innerHTML = leaderboardState.harvesters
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

      if (leaderboardSinsEl) {
        if (!leaderboardState.sins.length) {
          leaderboardSinsEl.innerHTML =
            '<li class="leaderboard-empty">No crimes logged yet today.</li>';
        } else {
          var maxSin = Math.max(1, leaderboardState.sins[0].count || 1);
          leaderboardSinsEl.innerHTML = leaderboardState.sins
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
    }

    function refreshLeaderboard() {
      if (!soulStore.getDailyLeaderboard) return Promise.resolve();
      return soulStore.getDailyLeaderboard().then(renderLeaderboard);
    }

    function setVaultTab(tabName) {
      activeVaultTab = tabName === 'ward' ? 'ward' : 'leaderboard';
      var isBoard = activeVaultTab === 'leaderboard';
      if (vaultTabLeaderboard) {
        vaultTabLeaderboard.classList.toggle('active', isBoard);
        vaultTabLeaderboard.setAttribute('aria-selected', String(isBoard));
      }
      if (vaultTabWard) {
        vaultTabWard.classList.toggle('active', !isBoard);
        vaultTabWard.setAttribute('aria-selected', String(!isBoard));
      }
      if (vaultPanelLeaderboard) vaultPanelLeaderboard.classList.toggle('hidden', !isBoard);
      if (vaultPanelWard) vaultPanelWard.classList.toggle('hidden', isBoard);

      if (isBoard) {
        stopRegistryTick();
        refreshLeaderboard();
      } else {
        if (registryLastQuery) {
          renderRegistryResult(registryLastQuery, { skipRateLimit: true });
        } else {
          renderRegistryIdle();
        }
        setTimeout(function () {
          if (registryInput) registryInput.focus();
        }, 60);
      }
    }

    function refreshDailyCount() {
      return soulStore.getDailyCount().then(applyDailyPayload);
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
        var now = Date.now();
        if (now >= dailyState.nextResetAt) {
          refreshDailyCount();
        } else {
          renderDailyCounter();
        }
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

    function syncRegistryModeBadge() {
      if (!registryModeBadge) return;
      var isRemote = shield.getStoreMode() === 'remote';
      registryModeBadge.textContent = shield.getStoreModeLabel();
      registryModeBadge.classList.toggle('mode-remote', isRemote);
    }

    function executeReap(rawName, rawOffense, ritualObj) {
      if (state.isReaping) return;
      showReapFeedback('');

      var cleanName = rawName.trim();
      var cleanOffense = ns.sanitizeCrime ? ns.sanitizeCrime(rawOffense) : rawOffense.trim();
      var region = state.region;
      var activeProfile = profile.getProfile();

      // Soul Shield gate: validate input, enforce rate/hourly limit & 1h cooldown via store adapter.
      shield
        .tryReap(cleanName, ritualObj.id, cleanOffense, region, activeProfile)
        .then(function (attempt) {
          syncRegistryModeBadge();
          renderHourlyQuota();
          if (!attempt.ok) {
            if (attempt.reason === 'shielded') {
              state.isReaping = false;
              ns.audio.playShieldBlock();
              reapStage.showShielded({
                status: attempt.status,
                ritual: ritualObj,
                quip: pickShieldQuip(),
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
          ledger.record(displayName, ritualObj.id, cleanOffense, region);
          soulStore.incrementDailyCount().then(applyDailyPayload);
          if (soulStore.recordLeaderboardHarvest) {
            soulStore
              .recordLeaderboardHarvest({
                wardenName: activeProfile ? activeProfile.riotId : '',
                crime: cleanOffense,
              })
              .then(renderLeaderboard);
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

    // ---- Soul Registry (Vault) ----
    function formatTimeAgo(ts) {
      var diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
      if (diffSec < 60) return 'just now';
      var diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return diffMin + 'm ago';
      var diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return diffHr + 'h ago';
      return Math.floor(diffHr / 24) + 'd ago';
    }

    function stopRegistryTick() {
      if (registryTickId) {
        clearInterval(registryTickId);
        registryTickId = null;
      }
    }

    function renderRegistryIdle() {
      registryResultEl.innerHTML =
        '<p class="registry-hint">Speak a full Riot ID into the mist to see if its spirit is <strong>Warded</strong> or <strong>Exposed</strong>.</p>';
    }

    function renderRegistryFeedback(message, tone) {
      registryResultEl.innerHTML =
        '<p class="registry-feedback ' + (tone || 'error') + '">' + ns.escapeHtml(message) + '</p>';
    }

    function renderRegistryResult(query, opts) {
      stopRegistryTick();
      var seq = ++registrySearchSeq;

      shield
        .lookup(query, opts)
        .then(function (lookupRes) {
          if (seq !== registrySearchSeq) return;
          syncRegistryModeBadge();

          if (!lookupRes.ok) {
            renderRegistryFeedback(lookupRes.message, lookupRes.reason === 'rate_limited' ? 'warn' : 'error');
            shakeInput(registryInputWrap, registryInput);
            return;
          }

          var result = lookupRes.status;
          var id = result.id;
          var rec = result.record;
          var tagTip = id.hasTag
            ? ''
            : '<p class="registry-tip">Include the <code>#TAG</code> &mdash; the Sanctum matches exact Riot IDs only.</p>';

          if (result.status === 'unknown') {
            var guessOpgg = ns.opggButtonHtml(state.region, id.display);
            registryResultEl.innerHTML =
              '<div class="registry-card status-unknown">' +
              '  <div class="registry-card-top">' +
              '    <span class="registry-name">' + ns.escapeHtml(id.display) + '</span>' +
              '    <span class="status-chip vulnerable">Exposed &middot; Vulnerable</span>' +
              '  </div>' +
              '  <p class="registry-empty">The Black Mist holds no echo of this Riot ID. Their soul walks unwarded.</p>' +
              (guessOpgg
                ? '  <div class="registry-actions">' + guessOpgg +
                  '    <span class="registry-region-note">using ' + ns.escapeHtml(ns.getRegion(state.region).label) + ' from the altar</span>' +
                  '  </div>'
                : '') +
              tagTip +
              '</div>';
            return;
          }

          var shielded = result.status === 'shielded';
          var ritualMeta =
            ns.RITUALS.find(function (r) {
              return r.id === rec.lastRitual;
            }) || null;
          var recRegion = ns.getRegion(rec.region);
          var opggHtml = ns.opggButtonHtml(recRegion ? recRegion.id : state.region, rec.riotId);
          var isFeud = profile.isBloodFeudWith(rec.key);
          var claimedByHtml = rec.lastReaperRiotId
            ? ns.escapeHtml(rec.lastReaperRiotId)
            : '<span class="muted">Anonymous Reaper</span>';

          registryResultEl.innerHTML =
            '<div class="registry-card ' + (shielded ? 'status-shielded' : 'status-vulnerable') + '">' +
            '  <div class="registry-card-top">' +
            '    <div class="registry-name-group">' +
            '      <span class="registry-name">' + ns.escapeHtml(rec.riotId) + '</span>' +
            (isFeud ? '      <span class="feud-badge">Blood Feud</span>' : '') +
            '    </div>' +
            (shielded
              ? '    <span class="status-chip shielded">Warded &middot; Shield Active</span>'
              : '    <span class="status-chip vulnerable">Exposed &middot; Vulnerable</span>') +
            '  </div>' +
            (shielded
              ? '  <div class="registry-countdown">Ward fades in <strong data-registry-countdown>' +
                ns.formatCountdown(result.remainingMs) +
                '</strong></div>'
              : '') +
            '  <dl class="registry-stats">' +
            '    <div><dt>Souls Claimed</dt><dd>' + rec.reapCount + '</dd></div>' +
            '    <div><dt>Last Claimed</dt><dd>' + formatTimeAgo(rec.reapedAt) + '</dd></div>' +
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

          var loadBtn = registryResultEl.querySelector('[data-registry-load]');
          if (loadBtn) {
            loadBtn.addEventListener('click', function () {
              summonerInput.value = rec.riotId;
              if (recRegion) setRegion(recRegion.id);
              closeVault();
              summonerInput.focus();
            });
          }

          if (shielded) {
            var shieldUntil = rec.shieldUntil;
            registryTickId = setInterval(function () {
              var rem = Math.max(0, shieldUntil - Date.now());
              var el = registryResultEl.querySelector('[data-registry-countdown]');
              if (rem <= 0) {
                renderRegistryResult(query, { skipRateLimit: true }); // flips to Vulnerable
                return;
              }
              if (el) el.textContent = ns.formatCountdown(rem);
            }, 1000);
          }
        })
        .catch(function () {
          if (seq !== registrySearchSeq) return;
          renderRegistryFeedback('The mist obscured that lookup. Try again in a moment.', 'error');
        });
    }

    function openVault(initialTab) {
      syncRegistryModeBadge();
      refreshDailyCount();
      vaultBackdrop.classList.remove('hidden');
      setVaultTab(initialTab || activeVaultTab || 'leaderboard');
    }

    function closeVault() {
      stopRegistryTick();
      vaultBackdrop.classList.add('hidden');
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

    muteBtn.addEventListener('click', function () {
      state.muted = !state.muted;
      ns.audio.setMuted(state.muted);
      muteBtn.classList.toggle('muted', state.muted);
      muteBtn.setAttribute(
        'aria-label',
        state.muted ? 'Unmute sound effects' : 'Mute sound effects'
      );
      muteBtn.title = state.muted ? 'Unmute SFX' : 'Mute SFX';
      muteIconOn.classList.toggle('hidden', state.muted);
      muteIconOff.classList.toggle('hidden', !state.muted);
    });

    openLedgerBtn.addEventListener('click', function () {
      ledger.open();
    });

    openVaultBtn.addEventListener('click', function () {
      openVault('leaderboard');
    });

    if (dailyCounterPill) {
      dailyCounterPill.style.cursor = 'pointer';
      dailyCounterPill.addEventListener('click', function () {
        openVault('leaderboard');
      });
    }

    if (vaultTabLeaderboard) {
      vaultTabLeaderboard.addEventListener('click', function () {
        setVaultTab('leaderboard');
      });
    }

    if (vaultTabWard) {
      vaultTabWard.addEventListener('click', function () {
        setVaultTab('ward');
      });
    }

    closeVaultBtn.addEventListener('click', function () {
      closeVault();
    });

    vaultBackdrop.addEventListener('click', function (e) {
      if (e.target === vaultBackdrop) {
        closeVault();
      }
    });

    function openTribute() {
      if (!tributeBackdrop) return;
      tributeBackdrop.classList.remove('hidden');
    }

    function closeTribute() {
      if (!tributeBackdrop) return;
      tributeBackdrop.classList.add('hidden');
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

    summonerInput.addEventListener('input', function () {
      showReapFeedback('');
    });

    registryForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var query = registryInput.value;
      registryLastQuery = query.trim();
      renderRegistryResult(query);
    });

    regionSelect.addEventListener('change', function () {
      setRegion(regionSelect.value);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (tributeBackdrop && !tributeBackdrop.classList.contains('hidden')) {
        closeTribute();
      } else if (profile.isOpen()) {
        profile.close();
      } else if (!vaultBackdrop.classList.contains('hidden')) {
        closeVault();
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

    // Initial render
    ledger.syncCountBadge();
    renderOffensePills();
    renderRitualCards();
    renderRegionSelect();
    syncRegistryModeBadge();
    renderDailyCounter();
    renderHourlyQuota();
    refreshDailyCount();
    startDailyResetWatcher();
    syncTiltUI();
    applyUrlParams();
  });
})((window.SoulHarvester = window.SoulHarvester || {}));
