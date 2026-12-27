<?php
/**
 * Plugin Name: Harmat Unified Offer Modal
 * Description: Single public offer modal and CRM submission flow for Harmat Lakopark.
 * Version: 1.1.1
 */

if (!defined('ABSPATH')) {
    exit;
}

function harmat_unified_offer_modal_is_public_page() {
    if (is_admin() || wp_doing_ajax()) {
        return false;
    }

    $request_uri = isset($_SERVER['REQUEST_URI']) ? (string) wp_unslash($_SERVER['REQUEST_URI']) : '';
    $path = trim((string) parse_url($request_uri, PHP_URL_PATH), '/');

    if (preg_match('~^(sales|agent|client|customer|ugyfel|lawyer|wp-admin|wp-login\.php|wp-json)(/|$)~i', $path)) {
        return false;
    }

    return true;
}

function harmat_unified_offer_modal_head() {
    if (!harmat_unified_offer_modal_is_public_page()) {
        return;
    }
    ?>
<script id="harmat-unified-offer-gate">
(function () {
  window.harmatOfferLightModalReady = true;
  window.harmatOfferLightModalDisabled = true;

  function normalize(value) {
    value = String(value || '').toLowerCase();
    try {
      value = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch (error) {}
    return value;
  }

  function isOfferTrigger(node) {
    if (!node || !node.matches || !node.matches('a, button, [role="button"]')) return false;
    var href = node.getAttribute('href') || node.getAttribute('data-mfp-src') || '';
    var text = normalize(node.textContent || '');
    if (href.indexOf('#opal-contactform-popup') !== -1) return true;
    if (href.indexOf('/property/') !== -1 && (text.indexOf('ajanlat') !== -1 || text.indexOf('arajanlat') !== -1)) return true;
    if ((text.indexOf('ajanlatot kerek') !== -1 || text.indexOf('arajanlatot kerek') !== -1 || text.indexOf('ajanlatkeres') !== -1) && node.closest('.hm-lakas-card, .apt-card, .apartment-card, .property, article, .elementor-widget-container')) return true;
    return false;
  }

  document.addEventListener('click', function (event) {
    var node = event.target && event.target.closest ? event.target.closest('a, button, [role="button"]') : null;
    if (!isOfferTrigger(node) || typeof window.harmatUnifiedOfferOpen !== 'function') return;
    event.preventDefault();
    event.stopPropagation();
    if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    window.harmatUnifiedOfferOpen(node);
  }, true);
})();
</script>
    <?php
}
add_action('wp_head', 'harmat_unified_offer_modal_head', -1000);

function harmat_unified_offer_modal_footer() {
    if (!harmat_unified_offer_modal_is_public_page()) {
        return;
    }

    $endpoint = rest_url('harmat-sales-manager/v1/offer');
    $nonce = wp_create_nonce('harmat_public_offer');
    $thank_you_url = home_url('/koszonjuk/');
    $privacy_url = home_url('/adatvedelmi-tajekoztato/');
    // Display only: keep the original sales data and submitted fields untouched.
    $specials = array();
    if (function_exists('harmat_hco_active') && function_exists('harmat_hco_rows')
        && function_exists('harmat_hco_end') && function_exists('harmat_sai_property_summary_data')
        && harmat_hco_active(time())) {
        foreach (harmat_hco_rows() as $code => $row) {
            if ($row['status'] !== 'current' || $row['offer'] <= 0 || $row['offer'] >= $row['price']) continue;
            $specials[$code] = array_intersect_key($row, array_flip(array('id', 'url', 'price', 'offer', 'area_hundredths')));
        }
    }
    ?>
<style id="harmat-unified-offer-modal-css">
  #harmat-offer-light-modal,
  .contactform-content[id^="opal-contactform-popup"],
  .contactform-content[id*="opal-contactform-popup"] {
    display: none !important;
  }
  .h22-offer-modal,
  .h22-offer-modal * {
    box-sizing: border-box;
  }
  .h22-offer-modal[hidden] {
    display: none !important;
  }
  .h22-offer-modal {
    position: fixed;
    inset: 0;
    z-index: 999999;
    display: grid;
    place-items: center;
    padding: 22px;
    background: rgba(29, 35, 39, .66);
  }
  #h22-offer-modal .h22-offer-dialog {
    position: relative;
    width: min(760px, calc(100vw - 32px));
    max-height: calc(100vh - 44px);
    max-height: calc(100dvh - 44px);
    overflow: auto;
    overscroll-behavior: contain;
    scroll-padding-block: 18px;
    padding: 34px 38px 38px;
    background: #fffaf3;
    border: 1px solid #d8b77c;
    border-radius: 10px;
    box-shadow: 0 24px 70px rgba(29, 35, 39, .24);
    color: #253137;
    font-family: Montserrat, Arial, sans-serif;
  }
  #h22-offer-modal .h22-offer-close {
    position: absolute;
    top: 10px;
    right: 12px;
    width: 38px;
    height: 38px;
    border: 0;
    background: transparent;
    padding: 0;
    border-radius: 50%;
    color: #38564d;
    box-shadow: none;
    font: 400 28px/1 Arial, sans-serif;
    cursor: pointer;
  }
  #h22-offer-title {
    margin: 0 36px 14px 0;
    padding: 0;
    color: #183f35;
    font-family: "Marcellus SC", Georgia, serif;
    font-size: 30px;
    font-weight: 400;
    line-height: 1.2;
    text-align: left;
    text-transform: none;
  }
  .h22-offer-summary {
    display: none;
    margin: 0;
    padding: 12px 14px;
    border: 1px solid #ead8b8;
    border-radius: 8px;
    background: #fff;
    color: #253137;
    font-size: 13px;
    line-height: 1.45;
  }
  .h22-offer-summary.is-visible {
    display: block;
  }
  .h22-offer-summary [data-h22-total]:not(:empty) {
    display: block;
    font-weight: 600;
    white-space: nowrap;
  }
  .h22-special:not([hidden]) {
    display: grid;
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid #e8dfd1;
    gap: 4px;
  }
  .h22-special[hidden], html:lang(zh) #h22-offer-modal [data-language-protect] [lang="hu"],
  html:not(:lang(zh)) #h22-offer-modal [data-language-protect] [lang="zh-Hans"] { display: none; }
  .h22-special > div {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0 8px;
    color: #53635e;
    font-size: 14px;
  }
  .h22-special > div + div { color: #163f34; font-weight: 650; }
  .h22-special del, .h22-special strong { white-space: nowrap; font-variant-numeric: tabular-nums; }
  .h22-special strong { font-size: 19px; }
  .h22-special small { color: #555044; font-size: 13px; }
  .h22-offer-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 14px;
  }
  #h22-offer-form .h22-offer-field {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 5px;
  }
  .h22-offer-field.is-wide {
    grid-column: 1 / -1;
  }
  #h22-offer-form .h22-offer-field label,
  #h22-offer-form .h22-offer-source legend {
    color: #44515a;
    margin-bottom: 0;
    font-size: 14px;
    font-weight: 600;
    text-transform: none;
    letter-spacing: 0;
    line-height: 1.35;
  }
  #h22-offer-form .h22-offer-field :is(input, select, textarea) {
    width: 100%;
    min-width: 0;
    margin: 0;
    min-height: 44px;
    border: 1px solid #dec18f;
    border-radius: 6px;
    background: #fff;
    color: #17242a;
    font: 400 16px/1.35 Montserrat, Arial, sans-serif;
    padding: 9px 10px;
    outline: none;
  }
  #h22-offer-form .h22-offer-field textarea {
    min-height: 96px;
    resize: vertical;
  }
  #h22-offer-form .h22-offer-field :is(input, select, textarea):focus {
    border-color: #a87027;
    box-shadow: 0 0 0 3px rgba(168, 112, 39, .14);
  }
  .h22-offer-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 14px;
  }
  .h22-offer-source {
    min-width: 0;
    margin: 0 0 14px;
    padding: 0;
    border: 0;
  }
  #h22-offer-form .h22-offer-source legend {
    margin-bottom: 7px;
  }
  .h22-offer-source-options {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .h22-offer-source-option {
    position: relative;
    min-width: 0;
    cursor: pointer;
  }
  .h22-offer-source-option input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  .h22-offer-source-option span {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 9px 10px;
    border: 1px solid #dec18f;
    border-radius: 6px;
    background: #fff;
    color: #35434b;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.3;
    text-align: center;
  }
  .h22-offer-source-option input:checked + span {
    border-color: #a87027;
    background: #fff6e8;
    color: #805018;
    box-shadow: inset 0 0 0 1px #a87027;
  }
  .h22-offer-source-option input:focus-visible + span {
    outline: 3px solid rgba(168, 112, 39, .18);
    outline-offset: 2px;
  }
  #h22-offer-form .h22-offer-privacy {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 4px 0 0;
    min-height: 44px;
    padding-block: 7px;
    color: #4a5660;
    font-size: 14px;
    font-weight: 400;
    text-transform: none;
    letter-spacing: 0;
    line-height: 1.5;
  }
  #h22-offer-form .h22-offer-privacy input {
    width: 20px;
    height: 20px;
    margin: 0;
    flex: none;
    accent-color: #195343;
  }
  #h22-offer-form .h22-offer-privacy a {
    color: #195343;
    font-weight: 700;
    text-decoration: underline;
  }
  .h22-offer-actions {
    display: flex;
    justify-content: center;
    margin-top: 8px;
  }
  #h22-offer-form .h22-offer-submit {
    min-width: 210px;
    min-height: 48px;
    border: 0;
    border-radius: 6px;
    background: #195343;
    color: #fff;
    font: 600 16px/1 Montserrat, Arial, sans-serif;
    letter-spacing: 0;
    text-transform: none;
    cursor: pointer;
    box-shadow: none;
  }
  .h22-offer-submit:disabled {
    cursor: progress;
    opacity: .72;
  }
  #h22-offer-form { margin: 0; }
  #h22-offer-form .h22-offer-name,
  #h22-offer-form .h22-offer-field.is-wide { margin-bottom: 12px; }
  #h22-offer-form .h22-contact-note {
    margin: 0 0 8px;
    color: #215646;
    font-size: 14px;
    line-height: 1.4;
  }
  #h22-offer-form details { padding: 0; margin: 0 0 12px; }
  #h22-offer-form summary {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    color: #195343;
    cursor: pointer;
    font: 600 14px/1.35 Montserrat, Arial, sans-serif;
    list-style: none;
  }
  #h22-offer-form summary::-webkit-details-marker { display: none; }
  #h22-offer-form summary::after {
    content: "";
    flex: none;
    width: 7px;
    height: 7px;
    border: solid currentColor;
    border-width: 0 2px 2px 0;
    transform: rotate(45deg);
    margin: 0 5px 4px auto;
  }
  #h22-offer-form details[open] > summary::after { transform: rotate(225deg); margin-bottom: -4px; }
  #h22-offer-form summary small { font-size: 12px; font-weight: 400; color: #5d675f; }
  #h22-offer-form .h22-offer-extra { border-block: 1px solid #dfd9cb; }
  #h22-offer-form .h22-offer-submit:hover { background: #123f33; }
  #h22-offer-form .h22-offer-status,
  #h22-offer-form .h22-field-error {
    margin: 0;
    color: #a02b1f;
    font: 600 14px/1.4 Montserrat, Arial, sans-serif;
    overflow-wrap: anywhere;
  }
  #h22-offer-form .h22-offer-status:not(:empty) {
    margin-top: 8px;
    padding: 10px;
    background: #fff0e8;
    border-radius: 5px;
  }
  #h22-offer-form [aria-invalid="true"] {
    outline: 2px solid #b33425;
    outline-offset: 1px;
  }
  #h22-offer-form .h22-offer-status.is-success:not(:empty) {
    background: #e7f4ed;
    color: #0f7a4a;
  }
  .h22-offer-honey {
    position: absolute !important;
    left: -10000px !important;
    width: 1px !important;
    height: 1px !important;
    overflow: hidden !important;
  }
  @media (max-width: 720px) {
    .h22-offer-modal {
      padding: 8px;
    }
    #h22-offer-modal .h22-offer-dialog {
      width: calc(100vw - 16px);
      max-height: calc(100vh - 16px);
      max-height: calc(100dvh - 16px);
      padding: 16px 16px max(16px, env(safe-area-inset-bottom));
      border-radius: 8px;
    }
    #h22-offer-title { font-size: 23px; margin-bottom: 12px; }
    #h22-offer-modal .h22-offer-summary { padding: 10px 12px; }
    #h22-offer-form .h22-offer-submit { width: 100%; }
    #h22-offer-form .h22-offer-unit { margin-bottom: 4px; }
    #h22-offer-form .h22-offer-extra { margin-bottom: 6px; }
    .h22-offer-grid,
    .h22-offer-row {
      grid-template-columns: 1fr;
      gap: 10px;
    }
    .h22-offer-source-options {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    #h22-offer-form .h22-offer-source-option span {
      padding: 8px 4px;
      text-transform: none;
      overflow-wrap: anywhere;
    }
  }
</style>
<div class="h22-offer-modal" id="h22-offer-modal" hidden aria-hidden="true">
  <div class="h22-offer-dialog" role="dialog" aria-modal="true" aria-labelledby="h22-offer-title">
    <button class="h22-offer-close" type="button" data-h22-offer-close aria-label="Bez&aacute;r&aacute;s">&times;</button>
    <h2 class="h22-offer-title" id="h22-offer-title">Aj&aacute;nlatk&eacute;r&eacute;s</h2>
    <div class="h22-offer-summary" data-h22-summary>
      <span data-h22-facts><span data-h22-specs></span><span data-h22-total></span></span>
      <?php if ($specials): ?>
      <div class="h22-special" data-language-protect hidden>
        <div><span lang="hu">Eredeti bruttó vételár</span><span lang="zh-Hans">原含税总价</span><del></del></div>
        <div><span lang="hu">Karácsonyi bruttó vételár</span><span lang="zh-Hans">圣诞特惠含税总价</span><strong></strong></div>
        <small lang="hu">A kedvezményhez a foglalást 2026. december 31-ig véglegesíteni kell. Az érdeklődés nem foglalás.</small>
        <small lang="zh-Hans">须在 2026 年 12 月 31 日（含）前完成认购。提交询价不等于认购。</small>
      </div>
      <?php endif; ?>
    </div>
    <form class="h22-offer-form" id="h22-offer-form" novalidate>
      <details class="h22-offer-unit" open>
        <summary data-language-protect>
          <span lang="hu">Lakás kiválasztása</span><span lang="zh-Hans">选择房源</span>
        </summary>
        <div class="h22-offer-grid">
          <div class="h22-offer-field">
            <label for="h22-offer-building">&Eacute;p&uuml;let</label>
            <select id="h22-offer-building" name="selected-building" data-h22-building></select>
          </div>
          <div class="h22-offer-field">
            <label for="h22-offer-floor">Emelet</label>
            <select id="h22-offer-floor" name="selected-floor" data-h22-floor></select>
          </div>
          <div class="h22-offer-field">
            <label for="h22-offer-apartment">Lak&aacute;s</label>
            <select id="h22-offer-apartment" name="selected-apartment" data-h22-apartment></select>
          </div>
        </div>
      </details>
      <div class="h22-offer-field h22-offer-name">
        <label for="h22-offer-name">N&eacute;v *</label>
        <input id="h22-offer-name" name="your-name" type="text" autocomplete="name" required>
      </div>
      <p class="h22-contact-note" id="h22-contact-note" data-language-protect>
        <span lang="hu">Elég egy elérhetőséget megadni.</span>
        <span lang="zh-Hans">电话或邮箱，填一项即可。</span>
      </p>
      <div class="h22-offer-row h22-offer-contacts">
        <div class="h22-offer-field">
          <label for="h22-offer-phone">Telefonsz&aacute;m</label>
          <input id="h22-offer-phone" name="your-phone" type="tel" autocomplete="tel" aria-describedby="h22-contact-note">
        </div>
        <div class="h22-offer-field">
          <label for="h22-offer-email" data-language-protect><span lang="hu">E-mail-cím</span><span lang="zh-Hans">电子邮箱</span></label>
          <input id="h22-offer-email" name="your-email" type="email" autocomplete="email" aria-describedby="h22-contact-note">
        </div>
      </div>
      <details class="h22-offer-extra">
        <summary data-language-protect>
          <span lang="hu">Üzenet és látogatás</span><span lang="zh-Hans">留言与到访意向</span>
          <small lang="hu">Nem kötelező</small><small lang="zh-Hans">选填</small>
        </summary>
        <div class="h22-offer-field is-wide">
          <label for="h22-offer-message">&Uuml;zenet</label>
          <textarea id="h22-offer-message" name="your-message" maxlength="200"></textarea>
        </div>
        <div class="h22-offer-row">
          <div class="h22-offer-field">
            <label for="h22-offer-date" data-language-protect>
              <span lang="hu">Látogatás tervezett dátuma (opcionális)</span><span lang="zh-Hans">意向到访日期（选填）</span>
            </label>
            <input id="h22-offer-date" name="your-date" type="date" min="<?php echo esc_attr(wp_date('Y-m-d')); ?>">
          </div>
          <div class="h22-offer-field">
            <label for="h22-offer-time">Id&#337;s&aacute;v</label>
            <select id="h22-offer-time" name="your-time">
              <option value="">Id&#337;s&aacute;v</option>
              <option value="09:00-12:00">09:00-12:00</option>
              <option value="12:00-15:00">12:00-15:00</option>
              <option value="15:00-18:00">15:00-18:00</option>
            </select>
          </div>
        </div>
        <fieldset class="h22-offer-source">
          <legend>Honnan hallott r&oacute;lunk?</legend>
          <div class="h22-offer-source-options">
            <label class="h22-offer-source-option"><input type="radio" name="lead_source" value="K&uuml;lt&eacute;ri hirdet&eacute;s"><span>K&uuml;lt&eacute;ri hirdet&eacute;s</span></label>
            <label class="h22-offer-source-option"><input type="radio" name="lead_source" value="Google keres&eacute;s"><span>Google keres&eacute;s</span></label>
            <label class="h22-offer-source-option"><input type="radio" name="lead_source" value="ingatlan.com"><span class="notranslate" translate="no">ingatlan.com</span></label>
            <label class="h22-offer-source-option"><input type="radio" name="lead_source" value="K&ouml;z&ouml;ss&eacute;gi m&eacute;dia"><span>K&ouml;z&ouml;ss&eacute;gi m&eacute;dia</span></label>
            <label class="h22-offer-source-option"><input type="radio" name="lead_source" value="Egy&eacute;b"><span>Egy&eacute;b</span></label>
          </div>
        </fieldset>
      </details>
      <label class="h22-offer-privacy">
        <input type="checkbox" name="privacy-acceptance" value="1" required>
        <span>Elfogadom az <a href="<?php echo esc_url($privacy_url); ?>" target="_blank" rel="noopener">adatkezel&eacute;si t&aacute;j&eacute;koztat&oacute;t</a>.</span>
      </label>
      <input type="hidden" name="_wpcf7" value="1002">
      <input type="hidden" name="_harmat_offer_nonce" value="<?php echo esc_attr($nonce); ?>">
      <input type="hidden" name="harmat_company_url" value="">
      <input type="hidden" name="selected-area" value="">
      <input type="hidden" name="selected-rooms" value="">
      <input type="hidden" name="selected-price" value="">
      <input type="hidden" name="selected-url" value="">
      <input type="hidden" name="source_url" value="">
      <input type="hidden" name="landing_page" value="">
      <input type="hidden" name="referrer" value="">
      <input type="hidden" name="utm_source" value="">
      <input type="hidden" name="utm_medium" value="">
      <input type="hidden" name="utm_campaign" value="">
      <input type="hidden" name="utm_content" value="">
      <input type="hidden" name="utm_term" value="">
      <div class="h22-offer-status" data-h22-status role="status" tabindex="-1"></div>
      <div class="h22-offer-actions">
        <button class="h22-offer-submit" type="submit">K&uuml;ld&eacute;s</button>
      </div>
    </form>
  </div>
</div>
<script id="harmat-unified-offer-modal-js">
(function () {
  if (window.harmatUnifiedOfferReady) return;
  window.harmatUnifiedOfferReady = true;
  window.harmatOfferLightModalReady = true;
  window.harmatOfferLightModalDisabled = true;

  var endpoint = <?php echo wp_json_encode($endpoint); ?>;
  var thankYouUrl = <?php echo wp_json_encode($thank_you_url); ?>;
  var modal = document.getElementById('h22-offer-modal');
  var form = document.getElementById('h22-offer-form');
  if (!modal || !form) return;

  var fields = {
    building: form.querySelector('[data-h22-building]'),
    floor: form.querySelector('[data-h22-floor]'),
    apartment: form.querySelector('[data-h22-apartment]'),
    summary: modal.querySelector('[data-h22-summary]'),
    status: modal.querySelector('[data-h22-status]'),
    submit: form.querySelector('.h22-offer-submit')
  };

  var TXT = {
    building: '\u00c9p\u00fclet',
    floor: 'Emelet',
    apartment: 'Lak\u00e1s',
    sending: 'K\u00fcld\u00e9s...',
    send: 'K\u00fcld\u00e9s',
    priceOnRequest: '\u00c1r egyeztet\u00e9s alapj\u00e1n',
    success: 'K\u00f6sz\u00f6nj\u00fck, megkaptuk \u00e9rdekl\u0151d\u00e9s\u00e9t.',
    messagePrefix: 'A ',
    messageSuffix: ' lak\u00e1s ir\u00e1nt \u00e9rdekl\u0151d\u00f6m.'
  };

  function removeLegacyPopups() {
    Array.prototype.slice.call(document.querySelectorAll('#harmat-offer-light-modal, .contactform-content[id^="opal-contactform-popup"], .contactform-content[id*="opal-contactform-popup"]')).forEach(function (node) {
      if (node && !node.closest('#h22-offer-modal') && node.parentNode) {
        node.parentNode.removeChild(node);
      }
    });
  }

  function normalize(value) {
    value = String(value || '').trim();
    try {
      value = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch (error) {}
    return value;
  }

  function unique(values) {
    var seen = {};
    return values.map(function (value) { return String(value || '').trim(); }).filter(function (value) {
      if (!value || seen[value]) return false;
      seen[value] = true;
      return true;
    }).sort(function (a, b) {
      return a.localeCompare(b, 'hu', { numeric: true, sensitivity: 'base' });
    });
  }

  function pathOf(url) {
    try {
      return new URL(url, window.location.href).pathname.replace(/\/+$/, '/');
    } catch (error) {
      return '';
    }
  }

  function slugFromHref(url) {
    var path = pathOf(url);
    var match = path.match(/\/property\/([^\/?#]+)/i);
    return match ? match[1] : '';
  }

  function codeFromSlug(url) {
    var slug = slugFromHref(url);
    return slug ? slug.toUpperCase().replace(/-/g, '-') : '';
  }

  function codeFromText(text) {
    var match = String(text || '').toUpperCase().match(/\bA[0-9]+-[A-Z0-9]+-L[0-9]+\b/);
    return match ? match[0] : '';
  }

  function itemCode(item) {
    return String(item && (item.title || item.code || item.apartment || item.apartment_number || item.number || item.name || '') || '').trim();
  }

  function itemUrl(item) {
    return String(item && (item.url || item.permalink || item.link || item.property_url || '') || '').trim();
  }

  function itemBuilding(item) {
    var value = item && (item.building || item.epulet || item.house || item.block || '');
    if (value) return String(value).trim();
    var code = itemCode(item);
    var match = code.match(/^(A[0-9]+)/i);
    return match ? match[1].toUpperCase() : '';
  }

  function itemFloor(item) {
    var value = item && (item.floor || item.emelet || item.level || '');
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim();
    var code = itemCode(item);
    var match = code.match(/^A[0-9]+-([A-Z0-9]+)-L[0-9]+$/i);
    return match ? match[1].toUpperCase() : '';
  }

  function itemArea(item) {
    var value = item && (item.salesArea || item.sales_area || item.area || item.size || '');
    if (value === undefined || value === null || value === '') return '';
    if (typeof value === 'number') return String(value).replace('.', ',') + ' m\u00b2';
    return String(value);
  }

  function itemRooms(item) {
    var rooms = item && (item.rooms || item.room_count || item.szoba || '');
    var bedrooms = item && (item.bedrooms || item.bedroom_count || '');
    if (rooms && bedrooms) return rooms + ' szoba / ' + bedrooms + ' h\u00e1l\u00f3';
    if (rooms) return rooms + ' szoba';
    return '';
  }

  function money(value) {
    if (value === undefined || value === null || value === '' || value === false) return '';
    if (typeof value === 'string' && value.match(/[A-Za-z\u00c0-\u017f]/)) return value;
    var num = Number(String(value).replace(/[^0-9.-]/g, ''));
    if (!isFinite(num) || num <= 0) return '';
    return Math.round(num).toLocaleString('hu-HU') + ' Ft';
  }

  function itemPrice(item) {
    if (!item) return '';
    if (item.hidePrice || item.price_hidden || item.hiddenPrice) return TXT.priceOnRequest;
    return item.priceLabel || item.price_label || item.totalPriceLabel || money(item.price || item.totalPrice || item.total_price || item.brutto || '');
  }

  function itemIsAvailable(item) {
    var status = normalize(item && (item.status || item.sale_status || item.availability || item.statusLabel || '')).toLowerCase();
    if (!status) return true;
    return status === 'current' || status === 'available' || status === 'elerheto' || status === 'elado';
  }

  function collectItems() {
    var pools = [
      window.harmatUnifiedSalesData && window.harmatUnifiedSalesData.items,
      window.harmatUnifiedSalesData && window.harmatUnifiedSalesData.apartments,
      window.harmatSalesFront && window.harmatSalesFront.items,
      window.harmatSalesFront && window.harmatSalesFront.apartments,
      window.harmatOfferApartments
    ];
    var related = document.getElementById('hm-related-offer-units');
    if (related) {
      try {
        var matches = JSON.parse(related.textContent);
        if (Array.isArray(matches)) pools.push(matches);
      } catch (ignore) { /* Keep the native picker when the optional list is incomplete. */ }
    }
    var found = [];
    var seen = Object.create(null);
    var unavailable = Object.create(null);

    pools.forEach(function (pool) {
      if (!pool) return;
      if (!Array.isArray(pool)) pool = Object.keys(pool).map(function (key) { return pool[key]; });
      pool.forEach(function (item) {
        var code = itemCode(item).toUpperCase();
        // Compact copies may omit status. A known reservation or sale always wins.
        if (!itemIsAvailable(item)) {
          unavailable[code] = true;
          return;
        }
        if (!code || seen[code]) return;
        seen[code] = true;
        found.push(item);
      });
    });

    return found.filter(function (item) { return !unavailable[itemCode(item).toUpperCase()]; });
  }

  var items = collectItems();

  function addOption(select, value, label) {
    if (!select) return;
    var option = document.createElement('option');
    option.value = value;
    option.textContent = label || value;
    select.appendChild(option);
  }

  function populateSelects() {
    if (!fields.building || !fields.floor || !fields.apartment) return;
    fields.building.innerHTML = '';
    fields.floor.innerHTML = '';
    fields.apartment.innerHTML = '';
    addOption(fields.building, '', TXT.building);
    addOption(fields.floor, '', TXT.floor);
    addOption(fields.apartment, '', TXT.apartment);
    unique(items.map(itemBuilding)).forEach(function (value) { addOption(fields.building, value, value); });
    unique(items.map(itemFloor)).forEach(function (value) { addOption(fields.floor, value, value); });
    unique(items.map(itemCode)).forEach(function (value) { addOption(fields.apartment, value, value); });
  }

  function findItemByCode(code) {
    code = String(code || '').trim().toUpperCase();
    if (!code) return null;
    return items.find(function (item) { return itemCode(item).toUpperCase() === code; }) || null;
  }

  function findItemByUrl(url) {
    var wanted = pathOf(url);
    if (!wanted) return null;
    return items.find(function (item) { return pathOf(itemUrl(item)) === wanted; }) || null;
  }

  function currentPageItem() {
    var slugCode = codeFromSlug(window.location.href);
    var titleCode = codeFromText(document.title);
    return findItemByUrl(window.location.href) || findItemByCode(slugCode) || findItemByCode(titleCode) || null;
  }

  function triggerItem(trigger) {
    if (!trigger) return currentPageItem();
    var href = trigger.getAttribute('href') || trigger.getAttribute('data-mfp-src') || '';
    // Never infer availability from an old link, its surrounding card or the host page.
    if (href && /\/property\//i.test(href)) return findItemByCode(codeFromSlug(href));
    var holder = trigger.closest('[data-harmat-item-id], [data-apartment-id], [data-id], .hm-lakas-card, .apt-card, .apartment-card, .harmat-front-card, .property, article');
    if (holder && holder.dataset) {
      var holderCode = codeFromText(holder.dataset.apartmentId || holder.dataset.id || holder.dataset.harmatTitle || holder.textContent || '');
      if (holderCode) return findItemByCode(holderCode);
    }
    var textCode = codeFromText(trigger.textContent);
    return textCode ? findItemByCode(textCode) : currentPageItem();
  }

  function setField(name, value) {
    var field = form.querySelector('[name="' + name + '"]');
    if (field) field.value = value || '';
  }

  function selectValue(select, value) {
    if (!select) return;
    value = String(value || '');
    var has = Array.prototype.some.call(select.options, function (option) { return option.value === value; });
    if (value && !has) addOption(select, value, value);
    select.value = value;
  }

  var specials = <?php echo wp_json_encode($specials); ?>;
  var expiresAt = <?php echo $specials ? harmat_hco_end() : 0; ?> * 1000;
  var special = modal.querySelector('.h22-special');
  var summaryItem, expiryTimer;

  function refreshOfferExpiry() {
    if (!special || special.hidden) return;
    clearTimeout(expiryTimer);
    var ms = expiresAt - Date.now();
    if (ms > 0) expiryTimer = setTimeout(refreshOfferExpiry, Math.min(ms, 2147483647));
    else setSummary(summaryItem);
  }
  if (special) {
    window.addEventListener('pageshow', refreshOfferExpiry);
    document.addEventListener('visibilitychange', refreshOfferExpiry);
  }

  function setSummary(item) {
    if (!fields.summary) return;
    summaryItem = item;
    clearTimeout(expiryTimer);
    var row = specials[itemCode(item)];
    var show = !!(special && row && item && Date.now() < expiresAt && item.status === 'current'
      && item.hidePrice === false && itemPrice(item) !== TXT.priceOnRequest
      && item.id === row.id && itemUrl(item) === row.url && item.price === row.price
      && Math.round(item.salesArea * 100) === row.area_hundredths);
    var parts = [];
    if (itemCode(item)) parts.push(itemCode(item));
    if (itemArea(item)) parts.push(itemArea(item));
    if (itemRooms(item)) parts.push(itemRooms(item));
    var total = show ? '' : itemPrice(item);
    fields.summary.querySelector('[data-h22-specs]').textContent = parts.join(' | ');
    fields.summary.querySelector('[data-h22-total]').textContent = total;
    if (special) {
      special.hidden = !show;
      special.querySelector('del').textContent = show ? money(row.price) : '';
      special.querySelector('strong').textContent = show ? money(row.offer) : '';
      if (show) refreshOfferExpiry();
    }
    fields.summary.classList.toggle('is-visible', parts.length > 0 || !!total);
  }

  function applyItem(item) {
    var code = itemCode(item);
    selectValue(fields.building, itemBuilding(item));
    selectValue(fields.floor, itemFloor(item));
    selectValue(fields.apartment, code);
    updatePropertyFields(item);
  }

  function updatePropertyFields(item) {
    var code = itemCode(item);
    setField('selected-area', itemArea(item));
    setField('selected-rooms', itemRooms(item));
    setField('selected-price', itemPrice(item));
    // A generic page is the inquiry source, not a property URL.
    setField('selected-url', itemUrl(item));
    setSummary(item);
    var messageField = form.querySelector('[name="your-message"]');
    if (messageField) {
      var previousAutoMessage = messageField.getAttribute('data-h22-auto-message') || '';
      var nextAutoMessage = code ? TXT.messagePrefix + code + TXT.messageSuffix : '';
      if (!messageField.value || messageField.value === previousAutoMessage) {
        messageField.value = nextAutoMessage;
      }
      messageField.setAttribute('data-h22-auto-message', nextAutoMessage);
    }
  }

  function syncSelectedFromSelects() {
    var item = findItemByCode(fields.apartment && fields.apartment.value);
    if (item) applyItem(item);
    else updatePropertyFields(null);
  }

  function refreshDependentSelects(kind) {
    var building = fields.building.value;
    var floor = fields.floor.value;
    var pool = items.filter(function (item) {
      return (!building || itemBuilding(item) === building) && (!floor || itemFloor(item) === floor);
    });

    if (kind === 'building') {
      fields.floor.innerHTML = '';
      addOption(fields.floor, '', TXT.floor);
      unique(items.filter(function (item) {
        return !building || itemBuilding(item) === building;
      }).map(itemFloor)).forEach(function (value) { addOption(fields.floor, value, value); });
    }

    fields.apartment.innerHTML = '';
    addOption(fields.apartment, '', TXT.apartment);
    unique(pool.map(itemCode)).forEach(function (value) { addOption(fields.apartment, value, value); });
    updatePropertyFields(null);
  }

  function isOfferTrigger(node) {
    if (!node || !node.matches || !node.matches('a, button, [role="button"]')) return false;
    var href = node.getAttribute('href') || node.getAttribute('data-mfp-src') || '';
    var text = normalize(node.textContent || '').toLowerCase();
    if (href.indexOf('#opal-contactform-popup') !== -1) return true;
    if (href.indexOf('/property/') !== -1 && (text.indexOf('ajanlat') !== -1 || text.indexOf('arajanlat') !== -1)) return true;
    if ((text.indexOf('ajanlatot kerek') !== -1 || text.indexOf('arajanlatot kerek') !== -1 || text.indexOf('ajanlatkeres') !== -1) && node.closest('.hm-lakas-card, .apt-card, .apartment-card, .property, article, .elementor-widget-container')) return true;
    return false;
  }

  var dialog = modal.querySelector('.h22-offer-dialog');
  var compact = window.matchMedia('(max-width: 720px)');
  var contact = form.elements;
  var problems = {
    'your-name': ['Kérjük, adja meg a nevét.', '请填写姓名。'],
    contact: ['Adja meg a telefonszámát vagy az e-mail-címét.', '请填写电话或邮箱，任选一项即可。'],
    'your-phone': ['Ellenőrizze a telefonszámot (7–15 számjegy).', '请检查电话号码，应包含 7 至 15 位数字。'],
    'your-email': ['Kérjük, adjon meg érvényes e-mail-címet.', '请输入有效的邮箱地址。'],
    'your-date': ['Válassza a mai napot vagy egy későbbi dátumot.', '请选择今天或之后的日期。'],
    'privacy-acceptance': ['Kérjük, fogadja el az adatkezelési tájékoztatót.', '请阅读并同意隐私声明。'],
    nameUrl: ['A név nem tartalmazhat webcímet.', '姓名中不能包含网址。'],
    expired: ['A munkamenet lejárt. Kérjük, frissítse az oldalt.', '页面已过期，请刷新后重试。'],
    duplicate: ['Nemrég már megkaptuk érdeklődését.', '我们刚刚已收到您的询价，无需重复提交。'],
    limited: ['Kérjük, próbálja újra pár perc múlva.', '提交过于频繁，请稍后再试。'],
    failed: ['Nem sikerült elküldeni az érdeklődést. Kérjük, próbálja újra.', '提交失败，请重试。']
  };
  var invalidField;
  var error = document.createElement('div');
  error.id = 'h22-field-error';
  error.className = 'h22-field-error';
  error.setAttribute('role', 'alert');

  function clearProblem() {
    if (invalidField) {
      invalidField.removeAttribute('aria-invalid');
      invalidField.removeAttribute('aria-errormessage');
      error.remove();
      invalidField = null;
    }
    fields.status.className = 'h22-offer-status';
    fields.status.textContent = '';
  }

  function showProblem(key) {
    clearProblem();
    var fieldName = key === 'contact' ? 'your-phone' : key === 'nameUrl' ? 'your-name' : key;
    invalidField = contact.namedItem(fieldName);
    var notice = fields.status;
    if (invalidField) {
      var section = invalidField.closest('details');
      if (section) section.open = true;
      invalidField.setAttribute('aria-invalid', 'true');
      invalidField.setAttribute('aria-errormessage', error.id);
      var group = invalidField.closest('.h22-offer-field, .h22-offer-privacy');
      if (group.tagName === 'LABEL') group.after(error);
      else group.appendChild(error);
      notice = error;
    }
    notice.textContent = '';
    notice.setAttribute('data-language-protect', '');
    ['hu', 'zh-Hans'].forEach(function (lang, i) {
      var span = document.createElement('span');
      span.lang = lang;
      span.textContent = problems[key][i];
      notice.appendChild(span);
    });
    if (modal.hidden) return;
    var focus = invalidField || notice;
    focus.focus({ preventScroll: true });
    focus.scrollIntoView({ block: 'center', behavior: 'instant' });
  }

  function validate() {
    var phone = contact['your-phone'].value.trim();
    var email = contact['your-email'];
    var date = contact['your-date'];
    if (!contact['your-name'].value.trim()) return 'your-name';
    if (!phone && !email.value.trim()) return 'contact';
    if (phone && (!/^\+?[\d\s().-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, '')))) return 'your-phone';
    if (email.value && (!email.validity.valid || !/@[^@]+\.[^@]+$/.test(email.value))) return 'your-email';
    if (date.validity.badInput || (date.value && (date.value < date.min || !date.validity.valid))) return 'your-date';
    if (!contact['privacy-acceptance'].checked) return 'privacy-acceptance';
    return '';
  }

  function serverProblem(data) {
    switch (data.code) {
      case 'harmat_offer_required': return validate() || 'failed';
      case 'harmat_offer_invalid_phone': return 'your-phone';
      case 'harmat_offer_invalid_email': return 'your-email';
      case 'harmat_offer_antispam_invalid_name': return 'nameUrl';
      case 'harmat_offer_integrity_bad_date': return 'your-date';
      case 'harmat_offer_bad_nonce':
      case 'harmat_offer_integrity_bad_nonce': return 'expired';
      case 'harmat_offer_duplicate_limited': return 'duplicate';
      case 'harmat_offer_rate_limited': return 'limited';
      default: return 'failed';
    }
  }

  function setSubmitting(active) {
    fields.submit.disabled = !!active;
    fields.submit.textContent = active ? TXT.sending : TXT.send;
  }

  function fillTracking() {
    var tracking = captureOfferAttribution();
    var params = new URLSearchParams(window.location.search);
    try { params = new URLSearchParams(new URL(tracking.landing_page).search); } catch (error) {}
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (name) {
      setField(name, params.get(name) || '');
    });
    setField('source_url', window.location.href);
    setField('landing_page', tracking.landing_page);
    setField('referrer', tracking.referrer);
  }

  var offerAttributionKey = 'harmatOfferAttributionV1';
  var offerAttributionPolicy = <?php echo wp_json_encode(function_exists('hm_legal_policy_version_20260601') ? hm_legal_policy_version_20260601() : ''); ?>;
  var offerAttributionParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid'];

  function offerAttributionAllowed() {
    try {
      var match = document.cookie.match(/(?:^|;\s*)harmat_cookie_consent_v1=([^;]*)/);
      var consent = match ? JSON.parse(decodeURIComponent(match[1])) : null;
      return !!(offerAttributionPolicy && consent && consent.policyVersion === offerAttributionPolicy && consent.marketing === true);
    } catch (error) { return false; }
  }

  function offerAttributionUrl(value, landing) {
    try {
      if (!value || typeof value !== 'string') return '';
      var url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) return '';
      if (landing && url.origin !== window.location.origin) return '';
      var clean = new URL(url.origin + url.pathname);
      if (landing) {
        offerAttributionParams.forEach(function (name) {
          var item = (url.searchParams.get(name) || '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180);
          if (item) clean.searchParams.set(name, item);
        });
      }
      return clean.href.length <= 4096 ? clean.href : '';
    } catch (error) { return ''; }
  }

  function captureOfferAttribution() {
    var current = { landing_page: window.location.href, referrer: document.referrer || '' };
    if (!offerAttributionAllowed()) {
      try { window.sessionStorage.removeItem(offerAttributionKey); } catch (error) {}
      return current;
    }
    var landing = offerAttributionUrl(current.landing_page, true);
    if (!landing) return current;
    current = { landing_page: landing, referrer: offerAttributionUrl(current.referrer, false) };
    try {
      var now = Date.now();
      var stored = JSON.parse(window.sessionStorage.getItem(offerAttributionKey) || 'null');
      var valid = stored && stored.version === 1 && typeof stored.last_seen === 'number' &&
        stored.last_seen <= now && now - stored.last_seen <= 30 * 60 * 1000 &&
        typeof stored.referrer === 'string' &&
        offerAttributionUrl(stored.landing_page, true) === stored.landing_page &&
        !!stored.landing_page && offerAttributionUrl(stored.referrer, false) === stored.referrer;
      var selected = valid ? { landing_page: stored.landing_page, referrer: stored.referrer } : current;
      // A new tagged entry replaces the entire previous campaign, never mixing fields.
      var incoming = new URL(current.landing_page).search;
      if (incoming && incoming !== new URL(selected.landing_page).search) selected = current;
      window.sessionStorage.setItem(offerAttributionKey, JSON.stringify({
        version: 1, last_seen: now, landing_page: selected.landing_page, referrer: selected.referrer
      }));
      return selected;
    } catch (error) { return current; }
  }

  captureOfferAttribution();
  window.addEventListener('pageshow', captureOfferAttribution);
  document.addEventListener('click', function (event) {
    var target = event.target && event.target.closest ? event.target.closest('[data-hm-cookie-accept], [data-hm-cookie-necessary], [data-hm-cookie-save]') : null;
    if (target) window.setTimeout(captureOfferAttribution, 0);
  });

  function open(trigger) {
    populateSelects();
    fillTracking();
    clearProblem();
    applyItem(triggerItem(trigger));
    form.querySelector('.h22-offer-unit').open = !compact.matches || !fields.apartment.value;
    form.querySelector('.h22-offer-extra').open = !!contact['your-date'].value;
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('h22-offer-open');
    dialog.scrollTop = 0;
    var target = compact.matches ? modal.querySelector('[data-h22-offer-close]') : contact['your-name'];
    target.focus({ preventScroll: true });
  }

  function close() {
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('h22-offer-open');
  }

  function submit(event) {
    event.preventDefault();
    if (fields.submit.disabled) return;
    clearProblem();

    var validationMessage = validate();
    if (validationMessage) {
      showProblem(validationMessage);
      return;
    }

    fillTracking();
    setSubmitting(true);

    fetch(endpoint, {
      method: 'POST',
      body: new FormData(form),
      credentials: 'same-origin'
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        return { ok: response.ok, data: data };
      });
    }).then(function (result) {
      if (result.ok && result.data && result.data.success && result.data.id > 0) {
        fields.status.removeAttribute('data-language-protect');
        fields.status.className = 'h22-offer-status is-success';
        fields.status.textContent = TXT.success;
        try {
          if (typeof window.harmatTrackConfirmedOffer === 'function') window.harmatTrackConfirmedOffer(result.data);
        } catch (error) {}
        window.setTimeout(function () { window.location.href = thankYouUrl; }, 300);
        return;
      }
      setSubmitting(false);
      showProblem(serverProblem(result.data || {}));
    }).catch(function () {
      setSubmitting(false);
      showProblem('failed');
    });
  }

  window.harmatUnifiedOfferOpen = open;

  modal.addEventListener('click', function (event) {
    if (event.target === modal || event.target.closest('[data-h22-offer-close]')) close();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !modal.hidden) close();
  });
  fields.building.addEventListener('change', function () {
    refreshDependentSelects('building');
  });
  fields.floor.addEventListener('change', function () {
    refreshDependentSelects('floor');
  });
  fields.apartment.addEventListener('change', syncSelectedFromSelects);
  form.addEventListener('input', function (event) {
    var changedContact = invalidField === contact['your-phone'] && !invalidField.value && event.target === contact['your-email'];
    if (event.target === invalidField || changedContact) clearProblem();
  });
  form.addEventListener('submit', submit);

  removeLegacyPopups();
  document.addEventListener('DOMContentLoaded', removeLegacyPopups);
  window.setTimeout(removeLegacyPopups, 600);
  window.setTimeout(removeLegacyPopups, 1800);

  document.addEventListener('click', function (event) {
    var trigger = event.target && event.target.closest ? event.target.closest('a, button, [role="button"]') : null;
    if (!isOfferTrigger(trigger)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    open(trigger);
  }, true);

  if (window.location.hash && window.location.hash.indexOf('#opal-contactform-popup') === 0) {
    window.setTimeout(function () { open(null); }, 450);
  }
})();
</script>
    <?php
}
add_action('wp_footer', 'harmat_unified_offer_modal_footer', 999);
