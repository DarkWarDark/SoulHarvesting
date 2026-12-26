(function (ns) {
  'use strict';

  var CONTROL_CHARS = /[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g;
  var HTML_PATTERN = /<[^>]*>/g;
  var URL_PATTERN = /(https?:\/\/|www\.|\.[a-z]{2,}\/)/i;
  var animTimers = new WeakMap();

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeText(raw, maxLen, fallback, rejectUrls) {
    var fb = fallback || '';
    if (!raw || typeof raw !== 'string') return fb;
    var cleaned = raw
      .normalize('NFKC')
      .replace(/\s+/g, ' ')
      .replace(CONTROL_CHARS, '')
      .replace(HTML_PATTERN, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || (rejectUrls && URL_PATTERN.test(cleaned))) return fb;
    return (maxLen ? cleaned.slice(0, maxLen).trim() : cleaned) || fb;
  }

  var storage = {
    get: function (key, fallback) {
      try {
        var val = localStorage.getItem(key);
        return val === null ? (fallback === undefined ? null : fallback) : val;
      } catch (_err) {
        return fallback === undefined ? null : fallback;
      }
    },
    set: function (key, val) {
      try {
        localStorage.setItem(key, String(val));
        return true;
      } catch (_err) {
        return false;
      }
    },
    remove: function (key) {
      try {
        localStorage.removeItem(key);
        return true;
      } catch (_err) {
        return false;
      }
    },
    getJson: function (key, fallback) {
      try {
        var raw = localStorage.getItem(key);
        if (!raw) return fallback;
        var parsed = JSON.parse(raw);
        return parsed === null || parsed === undefined ? fallback : parsed;
      } catch (_err) {
        return fallback;
      }
    },
    setJson: function (key, obj) {
      try {
        localStorage.setItem(key, JSON.stringify(obj));
        return true;
      } catch (_err) {
        return false;
      }
    },
  };

  function canUseRemoteHttp() {
    return (
      typeof window !== 'undefined' &&
      typeof fetch === 'function' &&
      Boolean(window.location) &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:')
    );
  }

  function fetchJsonWithTimeout(url, opts, timeoutMs) {
    var ms = typeof timeoutMs === 'number' && timeoutMs > 0 ? timeoutMs : 5000;
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, ms)
      : null;

    var init = Object.assign({ credentials: 'same-origin' }, opts || {});
    if (controller) init.signal = controller.signal;

    return fetch(url, init)
      .then(function (res) {
        if (timer) clearTimeout(timer);
        var ct = (res.headers && res.headers.get('content-type')) || '';
        var isJson = ct.toLowerCase().indexOf('application/json') >= 0;
        if (!isJson) {
          var err = new Error('Non-JSON response (' + res.status + ')');
          err.status = res.status;
          err.nonJson = true;
          throw err;
        }
        return res.json().then(function (data) {
          return { ok: res.ok, status: res.status, data: data };
        });
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
  }

  /** Non-repeating Fisher-Yates shuffled deck with optional localStorage persistence. */
  function createShuffledDeck(items, opts) {
    var cfg = opts || {};
    var pool = Array.isArray(items) ? items.slice() : [];
    var deck = [];
    var last = null;

    function loadState() {
      if (!cfg.storageKey) return;
      var saved = storage.getJson(cfg.storageKey, null);
      if (saved && Array.isArray(saved.deck)) {
        deck = saved.deck.filter(function (v) {
          return pool.indexOf(v) >= 0;
        });
        last = typeof saved.last === 'string' || typeof saved.last === 'number' ? saved.last : null;
      }
    }

    function saveState() {
      if (!cfg.storageKey) return;
      storage.setJson(cfg.storageKey, { deck: deck, last: last });
    }

    loadState();

    function refill() {
      var copy = pool.slice();
      for (var i = copy.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      if (copy.length > 1 && copy[copy.length - 1] === last) {
        var swap = copy[0];
        copy[0] = copy[copy.length - 1];
        copy[copy.length - 1] = swap;
      }
      deck = copy;
    }

    return {
      next: function (fallback) {
        if (!pool.length) return fallback !== undefined ? fallback : null;
        if (pool.length === 1) return pool[0];
        if (!deck.length) refill();
        var picked = deck.pop();
        last = picked;
        saveState();
        return picked;
      },
      peekLast: function () {
        return last;
      },
      reset: function () {
        deck = [];
        last = null;
        if (cfg.storageKey) storage.remove(cfg.storageKey);
      },
    };
  }

  function pickWeighted(entries) {
    if (!Array.isArray(entries) || !entries.length) return null;
    var total = 0;
    for (var i = 0; i < entries.length; i++) {
      var w = entries[i] && entries[i].weight > 0 ? entries[i].weight : 0;
      total += w;
    }
    if (total <= 0) return null;
    var roll = Math.random() * total;
    for (var j = 0; j < entries.length; j++) {
      var ew = entries[j] && entries[j].weight > 0 ? entries[j].weight : 0;
      roll -= ew;
      if (roll < 0) return entries[j];
    }
    return entries[entries.length - 1];
  }

  function hexToRgb(hex) {
    var clean = String(hex || '#2de2b3').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (isNaN(n)) return { r: 45, g: 226, b: 179 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function mixWithWhite(hex, ratio) {
    var rgb = hexToRgb(hex);
    var r = Math.round(rgb.r + (255 - rgb.r) * ratio);
    var g = Math.round(rgb.g + (255 - rgb.g) * ratio);
    var b = Math.round(rgb.b + (255 - rgb.b) * ratio);
    return 'rgb(' + r + ', ' + g + ', ' + b + ')';
  }

  function formatRelativeTime(ts) {
    var n = Number(ts);
    if (!isFinite(n) || n <= 0) return 'just now';
    var diff = Math.max(0, Date.now() - n);
    var mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + 'm ago';
    var hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h ago';
    return Math.floor(hrs / 24) + 'd ago';
  }

  /** Restarts a CSS keyframe class safely on both HTMLElement and SVGElement. */
  function restartCssAnimation(el, className, durationMs) {
    if (!el || !className) return;
    var map = animTimers.get(el);
    if (map && map[className]) {
      clearTimeout(map[className]);
      delete map[className];
    }
    el.classList.remove(className);
    if (typeof el.getBoundingClientRect === 'function') {
      el.getBoundingClientRect();
    }
    el.classList.add(className);
    if (durationMs > 0) {
      if (!map) {
        map = {};
        animTimers.set(el, map);
      }
      map[className] = setTimeout(function () {
        el.classList.remove(className);
        delete map[className];
      }, durationMs);
    }
  }

  function shakeElement(el, durationMs) {
    restartCssAnimation(el, 'shake', durationMs || 420);
  }

  function prefersReducedMotion() {
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_err) {
      return false;
    }
  }

  function syncModalOpenBodyClass() {
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
    var hasOpen = typeof document.querySelector === 'function' && Boolean(document.querySelector('.modal-backdrop:not(.hidden)'));
    document.body.classList.toggle('modal-open', hasOpen);
    if (!hasOpen && typeof ns.onOverlayStateChange === 'function') {
      ns.onOverlayStateChange();
    }
  }

  /** Shared modal/drawer lifecycle: backdrop click, close button, focus save/restore. */
  function bindModal(opts) {
    var backdrop = opts && opts.backdrop;
    var closeBtn = opts && opts.closeBtn;
    var lastFocused = null;
    var focusTimerId = null;

    function isOpen() {
      return Boolean(backdrop && !backdrop.classList.contains('hidden'));
    }

    function open(onOpenFocus) {
      if (!backdrop) return;
      if (!isOpen() && document.activeElement && typeof document.activeElement.focus === 'function') {
        lastFocused = document.activeElement;
      }
      backdrop.classList.remove('hidden');
      syncModalOpenBodyClass();
      if (focusTimerId) {
        clearTimeout(focusTimerId);
        focusTimerId = null;
      }
      var focusFn = typeof onOpenFocus === 'function' ? onOpenFocus : opts.initialFocus;
      if (typeof focusFn === 'function') {
        focusTimerId = setTimeout(function () {
          focusTimerId = null;
          if (isOpen()) focusFn();
        }, 60);
      }
      if (typeof opts.onOpen === 'function') opts.onOpen();
    }

    function close() {
      if (!backdrop) return;
      if (focusTimerId) {
        clearTimeout(focusTimerId);
        focusTimerId = null;
      }
      var wasOpen = isOpen();
      backdrop.classList.add('hidden');
      syncModalOpenBodyClass();
      if (typeof opts.onClose === 'function') opts.onClose();
      if (wasOpen && lastFocused && typeof lastFocused.focus === 'function' && document.contains(lastFocused)) {
        try {
          lastFocused.focus();
        } catch (_err) {
          // ignore
        }
      }
      lastFocused = null;
    }

    if (closeBtn) closeBtn.addEventListener('click', close);
    if (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) close();
      });
      backdrop.addEventListener('keydown', function (e) {
        if (e.key !== 'Tab' || !isOpen()) return;
        var nodes = backdrop.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        var focusable = [];
        for (var i = 0; i < nodes.length; i++) {
          var el = nodes[i];
          if (el && (el.offsetParent !== null || (typeof el.getClientRects === 'function' && el.getClientRects().length > 0))) {
            focusable.push(el);
          }
        }
        if (!focusable.length) return;
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !backdrop.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !backdrop.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      });
    }

    return { open: open, close: close, isOpen: isOpen };
  }

  ns.escapeHtml = escapeHtml;
  ns.utils = {
    CONTROL_CHARS: CONTROL_CHARS,
    HTML_PATTERN: HTML_PATTERN,
    URL_PATTERN: URL_PATTERN,
    escapeHtml: escapeHtml,
    sanitizeText: sanitizeText,
    storage: storage,
    canUseRemoteHttp: canUseRemoteHttp,
    fetchJsonWithTimeout: fetchJsonWithTimeout,
    createShuffledDeck: createShuffledDeck,
    pickWeighted: pickWeighted,
    hexToRgb: hexToRgb,
    mixWithWhite: mixWithWhite,
    formatRelativeTime: formatRelativeTime,
    restartCssAnimation: restartCssAnimation,
    shakeElement: shakeElement,
    prefersReducedMotion: prefersReducedMotion,
    bindModal: bindModal,
  };
})((window.SoulHarvester = window.SoulHarvester || {}));
