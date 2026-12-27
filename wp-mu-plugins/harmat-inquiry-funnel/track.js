(() => {
  'use strict';
  const config = document.currentScript.dataset;
  const key = 'hif-tab-v1';
  const ttl = 30 * 60 * 1000;
  if (!config.policy || !config.endpoint || new URL(config.endpoint, location.href).origin !== location.origin) return;
  const allowed = () => {
    try {
      if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return false;
      const match = document.cookie.match(/(?:^|;\s*)harmat_cookie_consent_v1=([^;]+)/);
      if (!match) return false;
      const c = JSON.parse(decodeURIComponent(match[1]));
      return c.analytics === true && c.policyVersion === config.policy;
    } catch (_) { return false; }
  };
  function device() {
    const ua = navigator.userAgent;
    if (/iPad|Tablet/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ||
        (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'other';
    if (navigator.userAgentData?.mobile === true || /iPhone|Mobile|iPod/i.test(ua)) return 'mobile';
    return /Windows|Macintosh|Linux|CrOS/i.test(ua) ? 'desktop' : 'other';
  }
  function send(data) {
    fetch(config.endpoint, {
      method:'POST', credentials:'same-origin', keepalive:true, referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
    }).catch(() => {});
  }
  function bind() {
    const grid = document.getElementById('hhf-apartment-grid');
    if (grid) {
      const trackPick = e => {
        if (!e.isTrusted || e.defaultPrevented || e.button !== (e.type === 'auxclick' ? 1 : 0)) return;
        const link = e.target.closest?.('a[href]');
        const card = link?.closest('.hhf-apartment[data-code][data-status="current"]');
        if (!card || !grid.contains(card) || card.hidden || link.origin !== location.origin ||
            link.pathname !== '/property/' + card.dataset.code.toLowerCase() + '/' || !allowed()) return;
        // A click is not a funnel step and must not create a session.
        send({featured:card.dataset.code, device:device()});
      };
      grid.addEventListener('click',trackPick);
      grid.addEventListener('auxclick',trackPick);
    }
    const modal = document.getElementById('h22-offer-modal');
    const form = document.getElementById('h22-offer-form');
    if (!modal || !form) return;
    const detail = !!document.querySelector('.harmat-property-hero-current');
    // 1 detail, 2 modal, 4 first edit. Only the server can set the saved bit.
    function advance(step, payload) {
      try {
        const now = Date.now();
        let s = JSON.parse(sessionStorage.getItem(key) || 'null');
        if (!allowed()) {
          if (s) {
            sessionStorage.removeItem(key);
            if (s.at > now - ttl) send({forget:s.token});
          }
          return;
        }
        if (!s || s.at <= now - ttl || s.at > now || s.policy !== config.policy) {
          if (!step || (step === 1 && !detail)) return;
          const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2,'0')).join('');
          s = {token, device:device(), mask:0, policy:config.policy, at:now};
        }
        // Never turn a list-only inquiry into a detail conversion on a later navigation.
        const prev = s.mask;
        if (step === 1 && detail && !prev) s.mask = 1;
        if (step === 2 || step === 4) {
          if (!prev && detail) s.mask = 1;
          s.mask |= 2;
          if (step === 4) s.mask |= 4;
        }
        if (!s.mask) return;
        const refresh = now - s.at >= 60000;
        if (s.mask !== prev || refresh) {
          s.at = now;
          sessionStorage.setItem(key, JSON.stringify(s));
          send({token:s.token, device:s.device, mask:s.mask});
        }
        if (payload && (s.mask & 2)) {
          payload.set('_hif_session', [s.token,s.device,s.mask].join(':'));
        }
      } catch (_) { /* Disabled storage or transport must not interrupt an inquiry. */ }
    }
    function visible() {
      if (document.visibilityState === 'visible') advance(modal.hidden ? 1 : 2);
    }
    const observer = new MutationObserver(() => { if (!modal.hidden) advance(2); });
    observer.observe(modal, {attributes:true, attributeFilter:['hidden']});
    const edit = e => {
      if (e.isTrusted && !modal.hidden && /^your-(name|phone|email|message|date|time)$/.test(e.target.name)
          && e.target.value.trim()) advance(4);
    };
    form.addEventListener('input',edit);
    form.addEventListener('change',edit);
    form.addEventListener('formdata', e => advance(0,e.formData));
    document.addEventListener('visibilitychange',visible);
    window.addEventListener('pageshow',visible);
    document.addEventListener('click', e => {
      if (e.target.closest?.('[data-hm-cookie-save],[data-hm-cookie-necessary],[data-hm-cookie-accept]')) {
        setTimeout(visible,0);
      }
    },true);
    visible();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',bind);
  else bind();
})();
