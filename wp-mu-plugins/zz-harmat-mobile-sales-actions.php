<?php
/**
 * Plugin Name: Harmat Mobile Sales Actions
 * Description: Keep the native apartment inquiry action within reach on narrow screens.
 * Version: 1.0.2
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
}
@media screen and (max-width: 360px) {
  body.single-property .harmat-property-hero-head h1 { font-size: 24px; }
}
</style>
    <?php
}
add_action('wp_head', 'harmat_mobile_sales_actions', 110);
