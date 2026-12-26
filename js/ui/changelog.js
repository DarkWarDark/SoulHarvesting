(function (ns) {
  'use strict';

  var STORAGE_KEY = 'sh_last_seen_patch';

  function ChangelogController() {
    this.modal = document.getElementById('changelog-modal');
    this.backdrop = document.getElementById('changelog-backdrop');
    this.closeBtn = document.getElementById('changelog-close');
    this.enterBtn = document.getElementById('changelog-enter-btn');
    this.versionBadge = document.getElementById('open-changelog-btn');
    this.titleEl = document.getElementById('changelog-title');
    this.listEl = document.getElementById('changelog-list');
    this.openState = false;
    this.bindEvents();
  }

  ChangelogController.prototype.bindEvents = function bindEvents() {
    var self = this;
    if (this.versionBadge) {
      this.versionBadge.textContent = 'v' + (ns.CURRENT_PATCH_VERSION || '2.4.0');
      this.versionBadge.addEventListener('click', function () {
        self.open();
      });
    }
    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', function () {
        self.dismiss();
      });
    }
    if (this.enterBtn) {
      this.enterBtn.addEventListener('click', function () {
        self.dismiss();
      });
    }
    if (this.backdrop) {
      this.backdrop.addEventListener('click', function (e) {
        if (e.target === self.backdrop) self.dismiss();
      });
    }
    if (this.listEl) {
      this.listEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-changelog-action="open_shop"]') : null;
        if (!btn) return;
        self.dismiss();
        if (ns.shop && typeof ns.shop.open === 'function') ns.shop.open();
      });
    }
  };

  ChangelogController.prototype.render = function render() {
    if (this.titleEl) {
      this.titleEl.textContent = 'Patch Notes \u2014 v' + (ns.CURRENT_PATCH_VERSION || '2.4.0');
    }
    if (!this.listEl) return;
    var notes = Array.isArray(ns.PATCH_NOTES) ? ns.PATCH_NOTES : [];
    var html = '';
    for (var i = 0; i < notes.length; i++) {
      var entry = notes[i];
      if (!entry) continue;
      var bullets = '';
      var items = Array.isArray(entry.highlights) ? entry.highlights : [];
      for (var j = 0; j < items.length; j++) {
        var rawLine = String(items[j] || '');
        var colonMatch = /^([^:]{2,36}):\s+(.+)$/.exec(rawLine);
        if (colonMatch) {
          bullets +=
            '<li><strong class="changelog-hl-lead">' +
            ns.utils.escapeHtml(colonMatch[1]) +
            ':</strong> ' +
            ns.utils.escapeHtml(colonMatch[2]) +
            '</li>';
        } else {
          bullets += '<li>' + ns.utils.escapeHtml(rawLine) + '</li>';
        }
      }
      var linksHtml = '';
      var links = Array.isArray(entry.links) ? entry.links : [];
      if (links.length) {
        for (var k = 0; k < links.length; k++) {
          var lnk = links[k];
          if (!lnk || !lnk.label) continue;
          if (lnk.action) {
            linksHtml +=
              '<button type="button" class="changelog-ref-link" data-changelog-action="' +
              ns.utils.escapeHtml(lnk.action) + '">' + ns.utils.escapeHtml(lnk.label) + '</button>';
          } else if (lnk.href) {
            linksHtml +=
              '<a class="changelog-ref-link" href="' +
              ns.utils.escapeHtml(lnk.href) + '">' + ns.utils.escapeHtml(lnk.label) + ' \u2192</a>';
          }
        }
        if (linksHtml) linksHtml = '<div class="changelog-quick-links">' + linksHtml + '</div>';
      }
      html +=
        '<article class="changelog-entry' + (i === 0 ? ' is-current' : '') + '">' +
        '<div class="changelog-entry-head">' +
        '<span class="changelog-ver-pill">v' + ns.utils.escapeHtml(entry.version) + '</span>' +
        '<span class="changelog-entry-title">' + ns.utils.escapeHtml(entry.title) + '</span>' +
        '<span class="changelog-entry-date">' + ns.utils.escapeHtml(entry.date) + '</span>' +
        '</div>' +
        '<ul class="changelog-bullets">' + bullets + '</ul>' +
        linksHtml +
        '</article>';
    }
    this.listEl.innerHTML = html;
  };

  ChangelogController.prototype.isOpen = function isOpen() {
    return this.openState;
  };

  ChangelogController.prototype.open = function open() {
    if (!this.backdrop && !this.modal) return;
    this.render();
    this.openState = true;
    if (this.backdrop && this.backdrop.classList) this.backdrop.classList.remove('hidden');
    if (document && document.body && document.body.classList) document.body.classList.add('modal-open');
    if (ns.audio && typeof ns.audio.playChangelogPop === 'function') {
      ns.audio.playChangelogPop();
    }
  };

  ChangelogController.prototype.dismiss = function dismiss() {
    this.openState = false;
    if (this.backdrop && this.backdrop.classList) this.backdrop.classList.add('hidden');
    if (document && document.body && document.body.classList) document.body.classList.remove('modal-open');
    try {
      localStorage.setItem(STORAGE_KEY, String(ns.CURRENT_PATCH_VERSION || '2.4.0'));
    } catch (_err) {
      // ignore storage errors
    }
  };

  ChangelogController.prototype.checkAndAutoOpen = function checkAndAutoOpen() {
    var current = String(ns.CURRENT_PATCH_VERSION || '2.4.0');
    var seen = '';
    try {
      seen = localStorage.getItem(STORAGE_KEY) || '';
    } catch (_err) {
      seen = '';
    }
    if (seen !== current) {
      this.open();
      return true;
    }
    return false;
  };

  ns.ChangelogController = ChangelogController;
})((window.SoulHarvester = window.SoulHarvester || {}));
