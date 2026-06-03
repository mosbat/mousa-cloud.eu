/* cookie-consent.js
   Strict consent-gated version for EU/GDPR-friendly sites.
   Default: nothing non-essential runs before explicit opt-in.
*/
(() => {
  'use strict';

  const CONSENT_KEY = 'mousaConsentV1';
  const BANNER_ID = 'cookie-banner';
  const ACCEPT_ID = 'cookie-accept';
  const REJECT_ID = 'cookie-reject';
  const MANAGE_ID = 'cookie-manage';

  const state = {
    consent: null,
    initialized: false
  };

  function safeParse(json) {
    try { return JSON.parse(json); } catch { return null; }
  }

  function getConsent() {
    try {
      return safeParse(sessionStorage.getItem(CONSENT_KEY)) || null;
    } catch {
      return null;
    }
  }

  function setConsent(value) {
    state.consent = value;
    try {
      sessionStorage.setItem(CONSENT_KEY, JSON.stringify(value));
    } catch {
      // Ignore storage failures; keep runtime-only consent.
    }
  }

  function clearConsent() {
    state.consent = null;
    try {
      sessionStorage.removeItem(CONSENT_KEY);
    } catch {
      // Ignore storage failures.
    }
  }

  function banner() {
    return document.getElementById(BANNER_ID);
  }

  function showBanner() {
    const el = banner();
    if (!el) return;
    el.hidden = false;
    el.setAttribute('aria-hidden', 'false');
  }

  function hideBanner() {
    const el = banner();
    if (!el) return;
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
  }

  function applyConsentUI() {
    const consent = getConsent();
    state.consent = consent;

    if (consent && consent.accepted === true) {
      hideBanner();
      loadNonEssentialServices();
      return;
    }

    if (consent && consent.accepted === false) {
      hideBanner();
      blockNonEssentialServices();
      return;
    }

    blockNonEssentialServices();
    showBanner();
  }

  function blockNonEssentialServices() {
    document.documentElement.dataset.consent = 'denied';

    if (window.dataLayer && Array.isArray(window.dataLayer)) {
      window.dataLayer.length = 0;
    }

    const selectors = [
      'script[data-non-essential="true"]',
      'iframe[data-non-essential="true"]',
      'img[data-non-essential="true"]'
    ];

    selectors.forEach((selector) => {
      document.querySelectorAll(selector).forEach((node) => node.remove());
    });
  }

  function loadScript(src, attrs = {}) {
    return new Promise((resolve, reject) => {
      if (!src) return reject(new Error('Missing script src'));

      const existing = document.querySelector(`script[src="${CSS.escape(src)}"]`);
      if (existing) return resolve(existing);

      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.defer = true;
      s.dataset.nonEssential = 'true';

      Object.entries(attrs).forEach(([k, v]) => {
        if (v !== undefined && v !== null) s.setAttribute(k, String(v));
      });

      s.onload = () => resolve(s);
      s.onerror = () => reject(new Error(`Failed to load ${src}`));

      document.head.appendChild(s);
    });
  }

  async function loadNonEssentialServices() {
    document.documentElement.dataset.consent = 'granted';

    if (window.__mousaNonEssentialLoaded) return;
    window.__mousaNonEssentialLoaded = true;

    // Add approved services here ONLY after consent.
    // Example:
    // await loadScript('https://www.googletagmanager.com/gtag/js?id=G-XXXXXXX');
    // window.dataLayer = window.dataLayer || [];
    // window.gtag = function(){ dataLayer.push(arguments); };
    // gtag('js', new Date());
    // gtag('consent', 'update', { ad_storage: 'granted', analytics_storage: 'granted' });
    // gtag('config', 'G-XXXXXXX', { anonymize_ip: true });

    hideBanner();
  }

  function wireButton(selector, handler) {
    const el = document.getElementById(selector);
    if (!el) return;
    el.replaceWith(el.cloneNode(true));
    const fresh = document.getElementById(selector);
    fresh.addEventListener('click', handler);
  }

  function onAccept() {
    setConsent({
      accepted: true,
      ts: new Date().toISOString()
    });
    applyConsentUI();
  }

  function onReject() {
    setConsent({
      accepted: false,
      ts: new Date().toISOString()
    });
    blockNonEssentialServices();
    hideBanner();
  }

  function onManage() {
    clearConsent();
    blockNonEssentialServices();
    showBanner();
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;

    // Do not load anything non-essential here.
    wireButton(ACCEPT_ID, onAccept);
    wireButton(REJECT_ID, onReject);
    wireButton(MANAGE_ID, onManage);

    applyConsentUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  window.mousaCookieConsent = {
    get: () => state.consent || getConsent(),
    reset: onManage,
    accept: onAccept,
    reject: onReject
  };
})();