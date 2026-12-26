(function (ns) {
  'use strict';

  var FEED_COLLAPSED_KEY = 'soul_harvester_feed_collapsed_v1';
  var FALLBACK_WHISPERS = {
    lantern: 'Dragged behind emerald glass',
    shatter: 'Cleaved into crimson mist',
    iron_curse: 'Stamped with Iron IV runes',
    perma_mute: '? pings revoked in silence',
    realm_of_death: 'Sent on a one-way trip to Brazil',
    kalista_save: 'Saved by Kalista (12h Ward)',
    karthus_requiem: 'Marked by Requiem (+3)',
    viego_domination: 'Possessed by the Ruined King',
    viego_echo: 'Ruined Echo (+2)',
    senna_absolution: 'Absolution by Senna (+1 Bonus Soul)',
    fiddlesticks_ambush: 'I\u2019m coming to help... Where are you?',
  };

  function MistFeedController(store) {
    this.store = store;
    this.section = document.getElementById('mist-feed-section');
    this.list = document.getElementById('mist-feed-list');
    this.toggle = document.getElementById('mist-feed-toggle');
    this.toggleLabel = document.getElementById('mist-feed-toggle-label');
    this.collapsed = ns.utils.storage.get(FEED_COLLAPSED_KEY, '1') === '1';
    this.pollId = null;
    this._activityBound = false;
    this.lastItems = [];
    this.localWhispers = [];

    var self = this;
    if (this.toggle) {
      this.toggle.addEventListener('click', function () {
        self.collapsed = !self.collapsed;
        ns.utils.storage.set(FEED_COLLAPSED_KEY, self.collapsed ? '1' : '0');
        self.syncCollapsed();
        if (!self.collapsed) {
          self.render({ items: self.lastItems });
          self.refresh();
        }
      });
    }
    this.syncCollapsed();
  }

  MistFeedController.prototype.syncCollapsed = function () {
    if (this.section) this.section.classList.toggle('is-collapsed', this.collapsed);
    if (this.list) this.list.classList.toggle('hidden', this.collapsed);
    if (this.toggle) this.toggle.setAttribute('aria-expanded', String(!this.collapsed));
    if (this.toggleLabel) this.toggleLabel.textContent = this.collapsed ? 'Show' : 'Hide';
  };

  MistFeedController.prototype.render = function (payload) {
    if (!this.list) return;
    var remoteItems = payload && Array.isArray(payload.items) ? payload.items : [];
    this.lastItems = remoteItems.slice();
    if (this.collapsed) return;
    var items = this.localWhispers.concat(remoteItems).slice(0, 12);
    if (!items.length) {
      this.list.innerHTML =
        '<li class="mist-feed-empty">The Black Mist is quiet... claim a soul to send the first whisper.</li>';
      return;
    }

    this.list.innerHTML = items
      .map(function (item) {
        var isKalista = item.ritualId === 'kalista_save';
        var isKarthus = item.ritualId === 'karthus_requiem';
        var isViego = item.ritualId === 'viego_domination' || item.ritualId === 'viego_echo';
        var isSenna = item.ritualId === 'senna_absolution';
        var isFiddle = item.ritualId === 'fiddlesticks_ambush';
        var ritual = ns.getRitualMeta(item.ritualId);
        var regionMeta = ns.getRegion ? ns.getRegion(item.region) : null;
        var regionLabel = regionMeta ? regionMeta.label : String(item.region || '').toUpperCase();
        var crimeHtml = item.crime
          ? '<span class="mist-feed-crime">&ldquo;' + ns.escapeHtml(item.crime) + '&rdquo;</span>'
          : '<span class="mist-feed-crime mist-feed-silent">' +
            ns.escapeHtml(FALLBACK_WHISPERS[item.ritualId] || 'Sealed in the lantern') +
            '</span>';

        return (
          '<li class="mist-feed-item' +
          (isKalista ? ' is-kalista' : '') +
          (isKarthus ? ' is-karthus' : '') +
          (isViego ? ' is-viego' : '') +
          (isSenna ? ' is-senna' : '') +
          (isFiddle ? ' is-fiddle' : '') +
          '" style="--feed-accent:' + ns.escapeHtml(ritual.accent) + '">' +
          '  <span class="mist-feed-ritual">' + ns.escapeHtml(ritual.shortLabel) + '</span>' +
          (regionLabel ? '  <span class="mist-feed-region">' + ns.escapeHtml(regionLabel) + '</span>' : '') +
          '  ' + crimeHtml +
          '  <span class="mist-feed-age">' + ns.escapeHtml(ns.utils.formatRelativeTime(item.timestamp)) + '</span>' +
          '</li>'
        );
      })
      .join('');
  };

  MistFeedController.prototype.refresh = function () {
    var self = this;
    if (!this.store || !this.store.getRecentFeed) return Promise.resolve();
    return this.store.getRecentFeed().then(function (data) { self.render(data); }).catch(function () {});
  };

  MistFeedController.prototype.push = function (eventPayload) {
    var self = this;
    if (!this.store || !this.store.pushFeedEvent) return Promise.resolve();
    return this.store.pushFeedEvent(eventPayload).then(function (data) { self.render(data); }).catch(function () {});
  };

  MistFeedController.prototype.injectLocalWhisper = function (whisperPayload) {
    if (!whisperPayload) return;
    var item = {
      region: whisperPayload.region || '',
      ritualId: whisperPayload.ritualId || 'fiddlesticks_ambush',
      crime: whisperPayload.crime || FALLBACK_WHISPERS.fiddlesticks_ambush,
      timestamp: whisperPayload.timestamp || Date.now(),
    };
    this.localWhispers = [item].concat(this.localWhispers).slice(0, 3);
    this.render({ items: this.lastItems });
  };

  MistFeedController.prototype.startPolling = function () {
    var self = this;
    if (this.pollId) clearInterval(this.pollId);
    this.lastActivity = Date.now();
    if (!this._activityBound) {
      this._activityBound = true;
      var bump = function () { self.lastActivity = Date.now(); };
      ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (e) {
        window.addEventListener(e, bump, { passive: true });
      });
    }
      this.pollId = setInterval(function() {
          if (self.collapsed || document.hidden) return;
          if (Date.now() - self.lastActivity > 5 * 60 * 1000) return; // idle: stop polling
          self.refresh();
      }, 120000);
  };

  ns.MistFeedController = MistFeedController;
})((window.SoulHarvester = window.SoulHarvester || {}));
