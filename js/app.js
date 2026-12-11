(function (ns) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var state = {
      selectedRitualId: ns.RITUALS[0].id,
      tiltValue: 5,
      muted: false,
      isReaping: false,
    };

    var summonerInput = document.getElementById('summoner-input');
    var summonerInputWrap = document.getElementById('summoner-input-wrap');
    var offenseInput = document.getElementById('offense-input');
    var offensePillsEl = document.getElementById('offense-pills');
    var ritualGridEl = document.getElementById('ritual-grid');
    var reapForm = document.getElementById('reap-form');
    var reapCtaBtn = document.getElementById('reap-submit-btn');
    var sampleNameBtn = document.getElementById('sample-name-btn');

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
    var vaultGridEl = document.getElementById('vault-grid');

    var mistCanvas = new ns.MistCanvasController(document.getElementById('mist-canvas'));
    var lantern = new ns.LanternController();

    function getSelectedRitual() {
      return (
        ns.RITUALS.find(function (r) {
          return r.id === state.selectedRitualId;
        }) || ns.RITUALS[0]
      );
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

        ledger.close();
        summonerInput.value = entry.name;
        offenseInput.value = entry.offense || '';
        state.selectedRitualId = ritualObj.id;
        renderOffensePills();
        renderRitualCards();
        executeReap(entry.name, entry.offense || '', ritualObj);
      },
    });

    function syncLantern() {
      var ritual = getSelectedRitual();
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

    function renderRitualCards() {
      var selected = getSelectedRitual();
      reapCtaBtn.style.setProperty('--cta-accent', selected.accent);

      ritualGridEl.innerHTML = ns.RITUALS.map(function (ritual) {
        var active = ritual.id === state.selectedRitualId ? ' active' : '';
        return (
          '<button type="button" class="ritual-card' +
          active +
          '" data-ritual="' +
          ritual.id +
          '" style="--card-accent:' +
          ritual.accent +
          '">' +
          '  <div class="ritual-card-head">' +
          '    <span class="ritual-icon">' +
          ns.getRitualIconSvg(ritual.id, 18) +
          '</span>' +
          '    <span class="ritual-name">' +
          ns.escapeHtml(ritual.name) +
          '</span>' +
          '  </div>' +
          '  <p class="ritual-desc">' +
          ns.escapeHtml(ritual.tagline) +
          '</p>' +
          '</button>'
        );
      }).join('');

      ritualGridEl.querySelectorAll('.ritual-card').forEach(function (card) {
        card.addEventListener('click', function () {
          state.selectedRitualId = card.getAttribute('data-ritual');
          renderRitualCards();
          syncLantern();
        });
      });
    }

    function renderVaultModal() {
      vaultGridEl.innerHTML = ns.SANCTUM_COSMETICS.map(function (item) {
        return (
          '<div class="vault-card" style="--swatch:' +
          item.swatch +
          '">' +
          '  <div class="vault-card-top">' +
          '    <span class="vault-tier">' +
          ns.escapeHtml(item.tier) +
          '</span>' +
          '    <span class="vault-price">' +
          ns.escapeHtml(item.price) +
          '</span>' +
          '  </div>' +
          '  <h4>' +
          ns.escapeHtml(item.name) +
          '</h4>' +
          '  <p>' +
          ns.escapeHtml(item.description) +
          '</p>' +
          '  <button type="button" class="vault-preview-btn" disabled>' +
          '    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>' +
          '    <span>Coming Soon</span>' +
          '  </button>' +
          '</div>'
        );
      }).join('');
    }

    function executeReap(rawName, rawOffense, ritualObj) {
      var cleanName = rawName.trim();
      if (!cleanName) {
        summonerInputWrap.classList.remove('shake');
        void summonerInputWrap.offsetWidth;
        summonerInputWrap.classList.add('shake');
        setTimeout(function () {
          summonerInputWrap.classList.remove('shake');
        }, 420);
        summonerInput.focus();
        return;
      }

      var cleanOffense = rawOffense.trim();
      state.isReaping = true;

      ns.audio.playRitual(ritualObj.id, state.tiltValue);
      mistCanvas.triggerBurst(ritualObj.id);
      ledger.record(cleanName, ritualObj.id, cleanOffense);
      syncLantern();

      reapStage.start({
        targetName: cleanName,
        offense: cleanOffense,
        ritual: ritualObj,
        tilt: ns.getTiltMeta(state.tiltValue),
      });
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
      vaultBackdrop.classList.remove('hidden');
    });

    closeVaultBtn.addEventListener('click', function () {
      vaultBackdrop.classList.add('hidden');
    });

    vaultBackdrop.addEventListener('click', function (e) {
      if (e.target === vaultBackdrop) {
        vaultBackdrop.classList.add('hidden');
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!vaultBackdrop.classList.contains('hidden')) {
        vaultBackdrop.classList.add('hidden');
      } else if (ledger.isOpen()) {
        ledger.close();
      } else if (reapStage.isOpen() && reapStage.phase === 'calm') {
        reapStage.close();
      }
    });

    // Initial render
    ledger.syncCountBadge();
    renderOffensePills();
    renderRitualCards();
    renderVaultModal();
    syncTiltUI();
  });
})((window.SoulHarvester = window.SoulHarvester || {}));
