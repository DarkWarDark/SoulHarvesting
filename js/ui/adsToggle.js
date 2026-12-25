(function (ns) {
  'use strict';

  var AD_CLIENT = 'ca-pub-9757763870096669';
  var AD_SLOT = '1283447332';
  var BANNER_ID = 'sh-optin-ad-banner';
  var SCRIPT_ID = 'sh-optin-adsense-script';

  function AdsToggleController() {
    this.mountEl = document.getElementById('sanctum-ad-mount');
    this.enabled = true;
    this.pushed = false;
    this.applyDomState();
  }

  AdsToggleController.prototype.applyDomState = function applyDomState() {
    var mountedBanner = false;
    if (this.mountEl && !document.getElementById(BANNER_ID)) {
      var wrap = document.createElement('div');
      wrap.id = BANNER_ID;
      wrap.className = 'sanctum-ad-banner';
      wrap.setAttribute('aria-label', 'Sanctum sponsor banner');

      var label = document.createElement('span');
      label.className = 'sanctum-ad-label';
      label.textContent = 'Advertisement';
      wrap.appendChild(label);

      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle sanctum-ad-slot';
      ins.setAttribute('style', 'display:block');
      ins.setAttribute('data-ad-client', AD_CLIENT);
      ins.setAttribute('data-ad-slot', AD_SLOT);
      ins.setAttribute('data-ad-format', 'auto');
      ins.setAttribute('data-full-width-responsive', 'true');
      wrap.appendChild(ins);

      this.mountEl.appendChild(wrap);
      mountedBanner = true;
    }

    if (document.head && !document.getElementById(SCRIPT_ID)) {
      var script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + AD_CLIENT;
      document.head.appendChild(script);
    }

    if (mountedBanner && !this.pushed) {
      this.pushed = true;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (e) {
        // Ignore ad-blocker or duplicate-slot errors
      }
    }
  };

  ns.AdsToggleController = AdsToggleController;
})((window.SoulHarvester = window.SoulHarvester || {}));
