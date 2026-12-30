<?php
/**
 * Plugin Name: Harmat Mobile Sales Actions
 * Description: Keep the native apartment inquiry action within reach on narrow screens.
 * Version: 1.1.0
 */
defined('ABSPATH') || exit;

function harmat_mobile_sales_actions() {
    if (is_admin() || is_preview() || is_feed() || is_embed()
        || !(is_front_page() || is_page('lakaskereso') || is_singular('property')
            || is_page(array('virtualis-lakasvalaszto-a1-epulet','virtualis-lakasvalaszto-a2-epulet',
                'virtualis-lakasvalaszto-a3-epulet','virtualis-lakasvalaszto-a4-epulet')))) return;
    ?>
<style id="harmat-mobile-sales-actions">
@media screen {
  /* Some property templates render the reopen button inside the theme wrapper. */
  body.single-property .opal-wrapper > #hm-cookie-settings-button.is-visible,
  body:is(.home, .single-property, .harmat-lakas-redesign-page, .harmat-lakaskereso-comfort) > #hm-cookie-settings-button.is-visible {
    position: static;
    margin: 12px 14px calc(16px + env(safe-area-inset-bottom, 0px));
    box-shadow: none;
    letter-spacing: 0;
  }
}
@media screen and (max-width: 760px) {
  /* Keep the native assistant accessible in document flow, outside the floor map and card links. */
  body:not(.home):not(.single-property) .harmat-local-ai-launch[data-hap-ready="1"] {
    position: static !important;
    display: flex;
    width: fit-content;
    margin: 12px auto calc(16px + env(safe-area-inset-bottom, 0px));
    transform: none !important;
  }
  body.single-property .harmat-property-hero { margin-top: 12px; }
  body.single-property .harmat-property-hero-head {
    display: grid;
    grid-template-columns: minmax(0,1fr) auto;
    align-items: center;
    gap: 5px 8px;
  }
  body.single-property .harmat-property-hero-head > span { margin: 0; }
  body.single-property .harmat-property-hero-head h1 { font-size: 30px; }
  body.single-property .harmat-property-hero-title-status {
    grid-column: 2;
    grid-row: 1 / 3;
    min-width: 0;
    width: auto;
    padding: 8px 10px;
    box-shadow: none;
  }
  body.single-property .harmat-property-hero-title-status strong { font-size: 13px; }
  .single-property #harmat-christmas-detail .hco-row { padding-block: 4px; }
  .single-property #harmat-christmas-detail h2 { font-size: 19px; }
  body.single-property {
    padding-bottom: calc(70px + env(safe-area-inset-bottom, 0px));
  }
  body.single-property :focus { scroll-margin-bottom: 82px; }
  .single-property .harmat-property-hero-current .harmat-property-hero-actions::before {
    content: "";
    position: fixed;
    z-index: 97;
    inset: auto 0 0;
    height: calc(70px + env(safe-area-inset-bottom, 0px));
    background: #fff;
    border-top: 1px solid #e8dfd1;
    pointer-events: none;
  }
  .single-property .harmat-property-hero-current .harmat-property-hero-actions a.primary {
    position: fixed;
    z-index: 98;
    left: 12px;
    bottom: calc(12px + env(safe-area-inset-bottom, 0px));
    width: calc(100% - 166px);
    max-width: 360px;
    min-height: 46px;
    box-sizing: border-box;
    padding: 6px;
    background: #865718;
    border: 0;
    border-radius: 6px;
    box-shadow: 0 2px 8px #2c201a26;
    font: 650 15px/1.3 Montserrat, Arial, sans-serif;
    text-transform: none;
    text-align: center;
    letter-spacing: 0;
  }
  .single-property .harmat-local-ai-launch[data-hap-ready="1"] {
    bottom: calc(12px + env(safe-area-inset-bottom, 0px)) !important;
  }
  html.h22-offer-open .harmat-property-hero-current .harmat-property-hero-actions::before,
  html.h22-offer-open .harmat-property-hero-current .harmat-property-hero-actions a.primary {
    visibility: hidden;
  }

  /* The native fixed actions above remain the fallback until the inline row is ready. */
  .single-property .hmi-ready .harmat-property-hero-actions::before,
  .single-property .hmi-ready .harmat-property-hero-actions a.primary,
  html:lang(zh) .hmi-row [lang="hu"],
  html:not(:lang(zh)) .hmi-row [lang="zh-Hans"] { display: none; }
  .single-property .hmi-slot {
    grid-column: 1 / -1;
    order: 1;
    min-width: 0;
    min-height: 60px;
    margin: 12px 0;
  }
  .single-property .hd-details .hmi-slot { margin: 0; }
  .single-property .hmi-row {
    display: flex;
    align-items: stretch;
    gap: 8px;
    box-sizing: border-box;
  }
  .single-property .hmi-row a.hmi-inquire {
    flex: 1;
    min-width: 0;
    min-height: 60px;
    box-sizing: border-box;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    border-radius: 6px;
    background: #105544;
    padding: 8px 14px;
    text-decoration: none;
    text-transform: none;
    letter-spacing: 0;
    color: #fff !important;
    font: 650 16px/1.35 var(--hd-font, Arial, sans-serif);
  }
  .hmi-inquire small {
    display: block;
    font: 400 13px/1.4 var(--hd-font, Arial, sans-serif);
    color: #e0f1eb;
    margin-top: 2px;
  }
  .hmi-inquire [data-hmi-unit] { white-space: nowrap; font-size: .92em; font-weight: 550; }
  .hmi-inquire svg { flex: none; }
  .single-property .hmi-row a.hmi-inquire:is(:active, :hover) { background: #093e33; }
  .single-property .hmi-row .harmat-local-ai-launch {
    position: static !important;
    flex: 0 0 52px;
    display: inline-flex;
    justify-content: center;
    align-items: center;
    padding: 0;
    border-radius: 6px;
    background: #edf5f0;
    border: 1px solid #c3d9ce;
    color: #104d40 !important;
    box-shadow: none;
  }
  .single-property .hmi-row .harmat-local-ai-launch:hover { background: #dcece3; }
  .hmi-row .harmat-local-ai-launch > span:not(.harmat-local-ai-avatar) { display: none; }
  .hmi-row :is(a,button):focus-visible { outline: 3px solid #b06718; outline-offset: 2px; }
  .hmi-slot.is-docked .hmi-row {
    position: fixed;
    z-index: 98;
    inset: auto 0 0;
    border-top: 1px solid #dfe8e3;
    background: #fff;
    box-shadow: 0 -3px 14px #142f2210;
    padding: 8px max(12px,env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));
  }
  html.h22-offer-open .hmi-row,
  html.hl-comparing .hmi-row { visibility: hidden; }
  body.single-property.hmi-active { padding-bottom: calc(80px + env(safe-area-inset-bottom)); }
  @media (max-width: 374px) {
    .single-property .hmi-row a.hmi-inquire { font-size: 14px; padding-inline: 9px; }
    .single-property .hmi-row .harmat-local-ai-launch { flex-basis: 44px; }
    .hmi-inquire svg { display: none; }
  }
}
@media screen and (max-width: 360px) {
  body.single-property .harmat-property-hero-head h1 { font-size: 24px; }
}
</style>
    <?php
}
add_action('wp_head', 'harmat_mobile_sales_actions', 110);

function harmat_property_inquiry_entry() {
    if (!is_singular('property') || is_admin() || is_preview() || is_feed() || is_embed()) return;
    ?>
<template id="hmi-entry">
  <div class="hmi-slot" data-language-protect="">
    <div class="hmi-row">
      <a class="hmi-inquire" aria-haspopup="dialog" aria-controls="h22-offer-modal">
        <span>
          <span lang="hu">Ajánlatot kérek</span><span lang="zh-Hans">咨询这套房</span>
          <span data-hmi-unit></span>
          <small lang="hu">Telefonon vagy e-mailben</small><small lang="zh-Hans">联系方式：电话或邮箱任选其一</small>
        </span>
        <!-- Lucide ArrowRight 0.468.0, see harmat-assistant-presentation/LICENSE-lucide.txt. -->
        <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
      </a>
    </div>
  </div>
</template>
<script id="harmat-property-inquiry-entry">
(() => {
  const hero = document.querySelector('.harmat-property-hero-current');
  const original = hero?.querySelector('.harmat-property-hero-actions a.primary[href="#opal-contactform-popup"]');
  const code = hero?.querySelector('.harmat-property-hero-head h1')?.textContent.trim();
  if (!original || !/^A[1-4]-(?:F|[1-9])-L[0-9]{1,2}$/i.test(code) ||
      typeof window.harmatUnifiedOfferOpen !== 'function' || !window.IntersectionObserver ||
      hero.classList.contains('hmi-ready')) return;

  const mobile = matchMedia('(max-width: 760px)');
  const slot = document.getElementById('hmi-entry').content.firstElementChild.cloneNode(true);
  const row = slot.firstElementChild;
  const assistant = document.querySelector('.harmat-local-ai-launch');
  const origin = document.createComment('assistant');
  slot.querySelector('[data-hmi-unit]').textContent = '· ' + code;
  // Keep the existing modal's capture handler, selection and attribution intact.
  slot.querySelector('a').setAttribute('href', original.getAttribute('href'));
  const watch = new IntersectionObserver(entries => {
    // Measure the slot, not the floating row. Keep its height when text wraps.
    const entry = entries[entries.length - 1];
    const dock = entry.intersectionRatio < 0.99;
    if (dock && !slot.classList.contains('is-docked')) slot.style.minHeight = row.offsetHeight + 'px';
    if (!dock) slot.style.removeProperty('min-height');
    slot.classList.toggle('is-docked', dock);
  }, {rootMargin:'-80px 0px 0px',threshold:0.99});

  function layout() {
    if (mobile.matches) {
      original.parentElement.before(slot);
      if (assistant) {
        assistant.before(origin);
        row.append(assistant);
      }
      hero.classList.add('hmi-ready');
      document.body.classList.add('hmi-active');
      watch.observe(slot);
    } else if (slot.isConnected) {
      watch.disconnect();
      hero.classList.remove('hmi-ready');
      document.body.classList.remove('hmi-active');
      slot.classList.remove('is-docked');
      slot.style.removeProperty('min-height');
      if (origin.isConnected) origin.replaceWith(assistant);
      slot.remove();
    }
  }
  layout();
  if (mobile.addEventListener) mobile.addEventListener('change', layout);
  else mobile.addListener(layout);
})();
</script>
    <?php
}
add_action('wp_footer', 'harmat_property_inquiry_entry', 1010);
