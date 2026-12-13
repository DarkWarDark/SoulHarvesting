(function (ns) {
  'use strict';

  var STORAGE_KEY = 'soul_harvester_ledger_v1';

  function soulKey(name) {
    var id = ns.normalizeRiotId ? ns.normalizeRiotId(name) : null;
    return id ? id.key : String(name || '').trim().toLowerCase();
  }

  function LedgerController(callbacks) {
    this.backdrop = document.getElementById('ledger-backdrop');
    this.body = document.getElementById('ledger-body');
    this.countLabel = document.getElementById('ledger-count-label');
    this.closeBtn = document.getElementById('close-ledger-btn');
    this.callbacks = callbacks || {};
    this.souls = this.load();
    this.searchQuery = '';

    var self = this;
    this.modal = ns.utils.bindModal({
      backdrop: this.backdrop,
      closeBtn: this.closeBtn,
      initialFocus: function () {
        if (self.closeBtn && typeof self.closeBtn.focus === 'function') self.closeBtn.focus();
      },
    });

    // Delegated handlers prevent per-keystroke listener rebinding
    if (this.body) {
      this.body.addEventListener('click', function (e) {
        var clearBtn = e.target.closest ? e.target.closest('#clear-all-souls-btn') : null;
        if (clearBtn) {
          self.clearAll();
          return;
        }
        var actionBtn = e.target.closest ? e.target.closest('[data-action]') : null;
        if (actionBtn) self.handleItemAction(actionBtn);
      });
      this.body.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'ledger-search-input') {
          self.searchQuery = e.target.value;
          self.renderItems(self.body.querySelector('#ledger-list'));
        }
      });
    }
  }

  LedgerController.prototype.load = function () {
    var parsed = ns.utils.storage.getJson(STORAGE_KEY, []);
    return Array.isArray(parsed) ? parsed : [];
  };

  LedgerController.prototype.save = function () {
    ns.utils.storage.setJson(STORAGE_KEY, this.souls);
  };

  LedgerController.prototype.getTotalReaps = function () {
    return this.souls.reduce(function (acc, item) {
      return acc + (typeof item.count === 'number' ? item.count : 1);
    }, 0);
  };

  LedgerController.prototype.record = function (name, ritualId, offense, region, tiltLevel, bonusCount) {
    var normalized = soulKey(name);
    var addCount = typeof bonusCount === 'number' && bonusCount >= 0 ? Math.floor(bonusCount) : 1;
    var existingIdx = -1;
    for (var i = 0; i < this.souls.length; i++) {
      if (soulKey(this.souls[i].name) === normalized) {
        existingIdx = i;
        break;
      }
    }

    var safeTilt = typeof tiltLevel === 'number' && !isNaN(tiltLevel) ? tiltLevel : null;
    if (existingIdx >= 0) {
      var existing = this.souls.splice(existingIdx, 1)[0];
      this.souls.unshift({
        id: existing.id,
        name: name,
        ritualId: ritualId,
        offense: offense || existing.offense,
        region: region || existing.region || null,
        tiltLevel: safeTilt || existing.tiltLevel || 7,
        count: (typeof existing.count === 'number' ? existing.count : 1) + addCount,
        lastReapedAt: Date.now(),
      });
    } else {
      this.souls.unshift({
        id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        name: name,
        ritualId: ritualId,
        offense: offense || '',
        region: region || null,
        tiltLevel: safeTilt || 7,
        count: addCount,
        lastReapedAt: Date.now(),
      });
    }

    this.save();
    this.syncCountBadge();
    if (this.isOpen()) this.render();
  };

  LedgerController.prototype.clearAll = function () {
    this.souls = [];
    this.save();
    this.syncCountBadge();
    this.render();
    if (this.callbacks.onChange) this.callbacks.onChange();
  };

  LedgerController.prototype.syncCountBadge = function () {
    if (this.countLabel) this.countLabel.textContent = 'My Souls (' + this.souls.length + ')';
  };

  LedgerController.prototype.isOpen = function () {
    return this.modal.isOpen();
  };

  LedgerController.prototype.open = function () {
    this.searchQuery = '';
    this.render();
    this.modal.open();
  };

  LedgerController.prototype.close = function () {
    this.modal.close();
  };

  LedgerController.prototype.buildExportPayload = function (entry) {
    var ritualMeta = ns.getRitualMeta(entry.ritualId);
    var tiltLevel = entry.tiltLevel || 7;
    var reaperRiotId =
      this.callbacks && typeof this.callbacks.getReaperRiotId === 'function'
        ? this.callbacks.getReaperRiotId()
        : null;

    return {
      targetName: entry.name,
      region: entry.region || null,
      offense: entry.offense || '',
      ritual: ritualMeta,
      tilt: ns.getTiltMeta ? ns.getTiltMeta(tiltLevel) : { level: tiltLevel, label: 'Tilted', tier: 'high' },
      timestamp: entry.lastReapedAt || Date.now(),
      reaperRiotId: reaperRiotId || null,
    };
  };

  LedgerController.prototype.handleItemAction = function (btn) {
    var id = btn.getAttribute('data-id');
    var action = btn.getAttribute('data-action');
    var found = null;
    for (var i = 0; i < this.souls.length; i++) {
      if (this.souls[i].id === id) { found = this.souls[i]; break; }
    }
    if (!found) return;

    if (action === 'rereap') {
      if (this.callbacks.onReReap) this.callbacks.onReReap(found);
      return;
    }

    if (action === 'card' || action === 'poster') {
      if (btn.disabled) return;
      var exportFn = action === 'poster'
        ? ns.shareOrDownloadStoryPoster || ns.downloadStoryPoster
        : ns.downloadReceiptCard;
      if (typeof exportFn !== 'function') return;

      var labelSpan = btn.querySelector('span');
      var origText = labelSpan ? labelSpan.textContent : '';
      btn.disabled = true;
      if (labelSpan) labelSpan.textContent = '...';

      exportFn(this.buildExportPayload(found))
        .then(function (res) {
          btn.disabled = false;
          var method = res && res.method;
          if (method === 'cancelled') {
            if (labelSpan) labelSpan.textContent = origText;
            return;
          }
          if (labelSpan) labelSpan.textContent = method === 'share' ? 'Shared' : 'Saved';
          setTimeout(function () { if (labelSpan) labelSpan.textContent = origText; }, 1600);
        })
        .catch(function () {
          btn.disabled = false;
          if (labelSpan) labelSpan.textContent = origText;
        });
    }
  };

  LedgerController.prototype.renderItems = function (listEl) {
    if (!listEl) return;
    var q = String(this.searchQuery || '').trim().toLowerCase();
    var filtered = q
      ? this.souls.filter(function (entry) {
          var hay = (String(entry.name || '') + ' ' + String(entry.offense || '') + ' ' + String(entry.region || '')).toLowerCase();
          return hay.indexOf(q) !== -1;
        })
      : this.souls;

    if (filtered.length === 0) {
      listEl.innerHTML =
        '<div class="ledger-empty ledger-search-empty">' +
        '  <p>No matching souls</p>' +
        '  <span>No sealed summoners match &ldquo;' + ns.escapeHtml(this.searchQuery) + '&rdquo;.</span>' +
        '</div>';
      return;
    }

    var hasCard = typeof ns.downloadReceiptCard === 'function';
    var hasPoster = typeof ns.shareOrDownloadStoryPoster === 'function' || typeof ns.downloadStoryPoster === 'function';

    listEl.innerHTML = filtered
      .map(function (entry) {
        var ritualMeta = ns.getRitualMeta(entry.ritualId);
        var countNum = Math.max(0, Math.floor(Number(entry.count) || 0));
        var repeatBadge =
          entry.ritualId === 'kalista_save' && countNum === 0
            ? '<span class="repeat-badge">Saved</span>'
            : countNum > 1
              ? '<span class="repeat-badge">&times;' + countNum + '</span>'
              : '';
        var offenseHtml = entry.offense ? '<span class="offense-note">' + ns.escapeHtml(entry.offense) + '</span>' : '';
        var regionMeta = ns.getRegion ? ns.getRegion(entry.region) : null;
        var regionHtml = regionMeta ? '<span class="region-tag">' + ns.escapeHtml(regionMeta.label) + '</span>' : '';
        var opggHtml = regionMeta && ns.opggButtonHtml ? ns.opggButtonHtml(regionMeta.id, entry.name) : '';
        var safeId = ns.escapeHtml(entry.id);

        return (
          '<div class="ledger-item" style="--item-accent:' + ns.escapeHtml(ritualMeta.accent) + '">' +
          '  <div class="ledger-item-top">' +
          '    <span class="ledger-name">' + ns.escapeHtml(entry.name) + '</span>' +
          regionHtml + repeatBadge +
          '  </div>' +
          '  <div class="ledger-meta">' +
          '    <span class="ritual-pill">' + ns.escapeHtml(ritualMeta.shortLabel) + '</span>' +
          offenseHtml +
          '    <span class="time-ago">' + ns.utils.formatRelativeTime(entry.lastReapedAt) + '</span>' +
          '  </div>' +
          '  <div class="ledger-actions">' +
          '    <button type="button" class="mini-btn accent" data-action="rereap" data-id="' + safeId + '" title="Harvest again">' +
          '      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>' +
          '      <span>Re-Reap</span>' +
          '    </button>' +
          (hasCard
            ? '<button type="button" class="mini-btn" data-action="card" data-id="' + safeId + '" title="Download 1200\u00D7630 Receipt Card PNG">' +
              '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>' +
              '<span>Card</span></button>'
            : '') +
          (hasPoster
            ? '<button type="button" class="mini-btn poster" data-action="poster" data-id="' + safeId + '" title="Download 9:16 Wanted Story Poster PNG">' +
              '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>' +
              '<span>9:16</span></button>'
            : '') +
          opggHtml +
          '  </div>' +
          '</div>'
        );
      })
      .join('');
  };

  LedgerController.prototype.render = function () {
    if (!this.body) return;
    if (this.souls.length === 0) {
      this.body.innerHTML =
        '<div class="ledger-empty">' +
        (ns.getRitualIconSvg ? ns.getRitualIconSvg('lantern', 28) : '') +
        '  <p>Your lantern is hungry.</p>' +
        '  <span>Enter a tilted teammate&apos;s Riot ID and reap their soul to seal it here.</span>' +
        '</div>';
      return;
    }

    this.body.innerHTML =
      '<div class="ledger-search-wrap">' +
      '  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
      '  <input type="search" id="ledger-search-input" class="ledger-search-input" placeholder="Filter by Riot ID, crime, or region..." autocomplete="off" value="' + ns.escapeHtml(this.searchQuery) + '" aria-label="Filter My Souls" />' +
      '</div>' +
      '<div id="ledger-list" class="ledger-list"></div>' +
      '<div class="drawer-footer">' +
      '  <button type="button" id="clear-all-souls-btn" class="btn-danger-ghost">' +
      '    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>' +
      '    <span>Release All Souls</span>' +
      '  </button>' +
      '</div>';

    this.renderItems(this.body.querySelector('#ledger-list'));
  };

  ns.LedgerController = LedgerController;
})((window.SoulHarvester = window.SoulHarvester || {}));
