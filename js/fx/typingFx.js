(function (ns) {
  'use strict';

  var typewriterTimers = new WeakMap();
  var mirrorRecords = new WeakMap();
  var boundInputs = new WeakSet();
  var pulseTimers = new WeakMap();
  var idleTimers = new WeakMap();
  var MAX_SPARKS = 20;

  function isAnimatableInput(el) {
    if (!el || el.nodeType !== 1 || el.tagName !== 'INPUT') return false;
    var t = (el.type || 'text').toLowerCase();
    return t === 'text' || t === 'search' || t === 'password' || t === 'email';
  }

  function maskPassword(input, text) {
    return input.type === 'password' ? new Array(text.length + 1).join('\u2022') : text;
  }

  function syncSelectionPause(input) {
    var hasSel =
      typeof input.selectionStart === 'number' &&
      typeof input.selectionEnd === 'number' &&
      input.selectionStart !== input.selectionEnd;
    input.classList.toggle('typing-mirror-paused', hasSel);
  }

  function copyTypographyToMirror(input, rec) {
    if (typeof window.getComputedStyle !== 'function') return;
    var cs = window.getComputedStyle(input);
    var m = rec.mirror.style;
    m.fontFamily = cs.fontFamily;
    m.fontSize = cs.fontSize;
    m.fontWeight = cs.fontWeight;
    m.letterSpacing = cs.letterSpacing;
    m.paddingLeft = cs.paddingLeft;
    m.paddingRight = cs.paddingRight;
    m.paddingTop = cs.paddingTop;
    m.paddingBottom = cs.paddingBottom;
    rec.padLeft = parseFloat(cs.paddingLeft) || 14;
    rec.measureFont = (cs.fontWeight || '500') + ' ' + (cs.fontSize || '15px') + ' ' + (cs.fontFamily || 'sans-serif');
  }

  function cancelTypewriter(input) {
    if (!input) return;
    var t = typewriterTimers.get(input);
    if (t) {
      clearTimeout(t);
      typewriterTimers.delete(input);
    }
  }

  function ensureMirror(input) {
    if (!input) return null;
    var existing = mirrorRecords.get(input);
    if (existing && existing.mirror && existing.mirror.parentNode) return existing;

    var host = input.parentNode;
    if (!host) return null;

    if (!host.classList.contains('input-wrap') && !host.classList.contains('typing-mirror-host')) {
      var wasFocused = document.activeElement === input;
      var selStart = wasFocused ? input.selectionStart : null;
      var selEnd = wasFocused ? input.selectionEnd : null;
      var wrapper = document.createElement('div');
      wrapper.className = 'typing-mirror-host';
      host.insertBefore(wrapper, input);
      wrapper.appendChild(input);
      host = wrapper;
      if (wasFocused) {
        try {
          input.focus();
          if (typeof selStart === 'number' && typeof selEnd === 'number') {
            input.setSelectionRange(selStart, selEnd);
          }
        } catch (_err) {
          // ignore
        }
      }
    } else {
      host.classList.add('typing-mirror-host');
    }

    var mirror = document.createElement('div');
    mirror.className = 'typing-mirror';
    mirror.setAttribute('aria-hidden', 'true');
    var inner = document.createElement('span');
    inner.className = 'typing-mirror-inner';
    mirror.appendChild(inner);

    if (input.nextSibling) host.insertBefore(mirror, input.nextSibling);
    else host.appendChild(mirror);

    input.classList.add('typing-mirror-active');
    var rec = { mirror: mirror, inner: inner, prevValue: '', padLeft: 14, measureFont: '500 15px sans-serif' };
    copyTypographyToMirror(input, rec);
    mirrorRecords.set(input, rec);

    if (!boundInputs.has(input)) {
      boundInputs.add(input);
      input.addEventListener('scroll', function () {
        var r = mirrorRecords.get(input);
        if (r && r.inner) r.inner.style.transform = 'translateX(' + (-input.scrollLeft) + 'px)';
      });
      var onSel = function () { syncSelectionPause(input); };
      input.addEventListener('select', onSel);
      input.addEventListener('keyup', onSel);
      input.addEventListener('mouseup', onSel);
      input.addEventListener('blur', function () { input.classList.remove('typing-mirror-paused'); });
    }
    return rec;
  }

  function syncMirrorForInput(input) {
    var rec = ensureMirror(input);
    if (!rec) return;

    var displayVal = maskPassword(input, String(input.value || ''));
    var prev = rec.prevValue;

    if (displayVal.length > prev.length && displayVal.indexOf(prev) === 0) {
      var appendFrag = document.createDocumentFragment();
      for (var a = prev.length; a < displayVal.length; a++) {
        var span = document.createElement('span');
        span.className = 'typed-char char-enter';
        span.textContent = displayVal[a] === ' ' ? '\u00A0' : displayVal[a];
        appendFrag.appendChild(span);
      }
      rec.inner.appendChild(appendFrag);
    } else if (displayVal.length < prev.length && prev.indexOf(displayVal) === 0) {
      while (rec.inner.childNodes.length > displayVal.length) {
        rec.inner.removeChild(rec.inner.lastChild);
      }
    } else {
      var prefixLen = 0;
      var minLen = Math.min(prev.length, displayVal.length);
      while (prefixLen < minLen && prev[prefixLen] === displayVal[prefixLen]) prefixLen += 1;
      var suffixLen = 0;
      while (
        suffixLen < minLen - prefixLen &&
        prev[prev.length - 1 - suffixLen] === displayVal[displayVal.length - 1 - suffixLen]
      ) {
        suffixLen += 1;
      }
      var insertEnd = displayVal.length - suffixLen;
      var frag = document.createDocumentFragment();
      for (var i = 0; i < displayVal.length; i++) {
        var chSpan = document.createElement('span');
        chSpan.className = displayVal.length > prev.length && i >= prefixLen && i < insertEnd ? 'typed-char char-enter' : 'typed-char';
        chSpan.textContent = displayVal[i] === ' ' ? '\u00A0' : displayVal[i];
        frag.appendChild(chSpan);
      }
      rec.inner.innerHTML = '';
      rec.inner.appendChild(frag);
    }

    rec.inner.style.transform = 'translateX(' + (-input.scrollLeft) + 'px)';
    rec.prevValue = displayVal;
    syncSelectionPause(input);
  }

  function typewriterFill(input, targetText, charDelayMs, onDone) {
    if (!input) return;
    cancelTypewriter(input);
    var text = String(targetText || '');
    if (!text) {
      input.value = '';
      syncMirrorForInput(input);
      if (typeof onDone === 'function') onDone();
      return;
    }

    input.value = '';
    syncMirrorForInput(input);
    var idx = 0;
    var step = function () {
      idx += 1;
      input.value = text.slice(0, idx);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      if (idx < text.length) {
        typewriterTimers.set(input, setTimeout(step, charDelayMs || 20));
      } else {
        typewriterTimers.delete(input);
        if (typeof onDone === 'function') onDone();
      }
    };
    typewriterTimers.set(input, setTimeout(step, 16));
  }

  function initSpectralTyping(opts) {
    var o = opts || {};
    var prefersReduced = ns.utils.prefersReducedMotion();
    var lanternWrapEl = o.lanternWrapEl || document.getElementById('lantern-wrap');
    var primaryInputs = o.primaryInputs || [];
    var measureCanvas = document.createElement('canvas');
    var measureCtx = measureCanvas.getContext ? measureCanvas.getContext('2d') : null;
    var lanternTimer = null;
    var activeSparks = 0;

    var maxSparks = prefersReduced ? 6 : MAX_SPARKS;

    function spawnSparks(input) {
      if (activeSparks >= maxSparks) return;
      var rect = input.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;

      var rec = mirrorRecords.get(input);
      var val = String(input.value || '');
      var pos = typeof input.selectionStart === 'number' ? input.selectionStart : val.length;
      var slice = maskPassword(input, val.slice(0, pos));
      var textWidth = slice.length * 8;
      if (measureCtx && rec) {
        measureCtx.font = rec.measureFont;
        textWidth = measureCtx.measureText(slice).width;
      }
      var padLeft = rec ? rec.padLeft : 14;
      var rawX = rect.left + padLeft + Math.max(0, textWidth - (input.scrollLeft || 0));
      var originX = Math.max(rect.left + 14, Math.min(rect.right - 14, rawX));
      var originY = rect.top + rect.height * 0.5;

      var spark = document.createElement('span');
      spark.className = 'typing-spark';
      spark.setAttribute('aria-hidden', 'true');
      activeSparks += 1;
      var size = 4 + Math.random() * 3;
      spark.style.width = size.toFixed(1) + 'px';
      spark.style.height = size.toFixed(1) + 'px';
      spark.style.left = (originX + (Math.random() - 0.5) * 6).toFixed(1) + 'px';
      spark.style.top = (originY + (Math.random() - 0.5) * 8).toFixed(1) + 'px';
      spark.style.setProperty('--spark-dx', ((Math.random() - 0.5) * 28).toFixed(1) + 'px');
      spark.style.setProperty('--spark-dy', (-(14 + Math.random() * 20)).toFixed(1) + 'px');
      document.body.appendChild(spark);

      setTimeout(function () {
        if (spark.parentNode) spark.parentNode.removeChild(spark);
        activeSparks = Math.max(0, activeSparks - 1);
      }, 600);
    }

    document.addEventListener('keydown', function (e) {
      if (isAnimatableInput(e.target)) cancelTypewriter(e.target);
    });
    document.addEventListener('focusin', function (e) {
      if (isAnimatableInput(e.target)) syncMirrorForInput(e.target);
    });
    document.addEventListener('input', function (e) {
      var input = e.target;
      if (!isAnimatableInput(input)) return;

      syncMirrorForInput(input);
      var host = (input.closest && input.closest('.input-wrap')) || input;
      if (host) {
        host.classList.add('is-typing');
        ns.utils.restartCssAnimation(host, 'typing-pulse', 280);
        var prevIdle = idleTimers.get(host);
        if (prevIdle) clearTimeout(prevIdle);
        idleTimers.set(host, setTimeout(function () { host.classList.remove('is-typing'); }, 650));
      }

      spawnSparks(input);

      if (lanternWrapEl && primaryInputs.indexOf(input) >= 0) {
        lanternWrapEl.classList.add('typing-flicker');
        if (lanternTimer) clearTimeout(lanternTimer);
        lanternTimer = setTimeout(function () { lanternWrapEl.classList.remove('typing-flicker'); }, 260);
      }
    });

    for (var i = 0; i < primaryInputs.length; i++) {
      if (primaryInputs[i]) syncMirrorForInput(primaryInputs[i]);
    }
  }

  ns.typingFx = {
    init: initSpectralTyping,
    syncMirror: syncMirrorForInput,
    typewriterFill: typewriterFill,
    cancelTypewriter: cancelTypewriter,
  };
})((window.SoulHarvester = window.SoulHarvester || {}));
