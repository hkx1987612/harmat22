<?php
/**
 * Plugin Name: Harmat Lakáskereső Redesign
 * Description: Clean standalone apartment search page for /lakaskereso/ using Harmat Sales Manager data.
 * Version: 1.5.0
 */

if (!defined('ABSPATH')) {
    exit;
}

function harmat_lakas_redesign_is_page() {
    return !is_admin() && is_page('lakaskereso');
}

function harmat_lakas_redesign_should_load_assets() {
    return harmat_lakas_redesign_is_page() || (!is_admin() && is_singular('property'));
}

function harmat_discovery_map() {
    return empty($_GET['hm_home_embed']) && is_page(array('virtualis-lakasvalaszto', 'virtualis-lakasvalaszto-elso-utem',
        'virtualis-lakasvalaszto-a1-epulet','virtualis-lakasvalaszto-a2-epulet',
        'virtualis-lakasvalaszto-a3-epulet','virtualis-lakasvalaszto-a4-epulet'));
}

add_action('wp_enqueue_scripts', static function () {
    if (is_admin() || is_feed() || is_embed() || is_preview()
        || !(harmat_lakas_redesign_should_load_assets() || harmat_discovery_map()
            || is_page(array('epitesi-naplo','harmat-lakopark-kornyeke','elerhetosegeink')))) return;
    wp_enqueue_style('harmat-discovery', plugins_url('discovery.css', __FILE__), array(), '1.0.2');
    wp_enqueue_script('harmat-discovery', plugins_url('discovery.js', __FILE__), array(), '1.0.2', true);
}, 120);

// Use the same public prices and verified plan URLs as detail comparisons.
// The legacy 360 dataset has a different area definition and placeholder prices.
add_action('wp_footer', static function () {
    if (is_admin() || is_feed() || is_embed() || is_preview()
        || !(harmat_lakas_redesign_is_page() || harmat_discovery_map())) return;
    $items = harmat_lakas_redesign_items();
    $season = harmat_lakas_offer_active();
    if ($season) $items = harmat_lakas_offer_items($items, harmat_hco_rows());
    $rows = harmat_lakas_comparison_rows($items);
    echo '<script id="hd-stock" type="application/json" data-valid-until="'.($season ? (int)harmat_hco_end() : 0).'">'
        .wp_json_encode($rows, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT).'</script>';
}, 19);

add_filter('body_class', function ($classes) {
    if (harmat_lakas_redesign_is_page()) {
        $classes[] = 'harmat-lakas-redesign-page';
    }
    return $classes;
});

add_filter('the_content', function ($content) {
    if (!harmat_lakas_redesign_is_page() || !in_the_loop() || !is_main_query()) {
        return $content;
    }

    return harmat_lakas_redesign_render();
}, 20);

add_action('wp_enqueue_scripts', function () {
    if (!harmat_lakas_redesign_should_load_assets()) {
        return;
    }

    wp_register_style('harmat-lakas-redesign', false, array(), '1.3.0');
    wp_enqueue_style('harmat-lakas-redesign');
    wp_add_inline_style('harmat-lakas-redesign', harmat_lakas_redesign_css());
    wp_enqueue_style('harmat-apartment-tools', plugins_url('apartment-tools.css', __FILE__), array('harmat-lakas-redesign'), '1.4.0');
    wp_enqueue_script('harmat-apartment-tools', plugins_url('apartment-tools.js', __FILE__), array(), '1.5.0', true);

    if (harmat_lakas_redesign_is_page()) {
        wp_register_script('harmat-lakas-redesign', false, array(), '1.3.0', true);
        wp_enqueue_script('harmat-lakas-redesign');
        wp_add_inline_script('harmat-lakas-redesign', harmat_lakas_redesign_js());
    }
}, 90);

add_action('wp_footer', function () {
    if (is_admin() || !is_singular('property')) {
        return;
    }

    echo harmat_lakas_redesign_render_related();
}, 20);


function harmat_lakas_redesign_cache_key() {
    return 'harmat_lakas_redesign_markup_v20';
}

function harmat_lakas_redesign_clear_cache() {
    delete_transient(harmat_lakas_redesign_cache_key());
    delete_transient('harmat_lakas_redesign_markup_v19');
    delete_transient('harmat_lakas_redesign_markup_v18');
    delete_transient('harmat_lakas_redesign_markup_v16');
    delete_transient('harmat_lakas_redesign_markup_v15');
    delete_transient('harmat_lakas_redesign_markup_v14');
    delete_transient('harmat_lakas_redesign_markup_v13');
    delete_transient('harmat_lakas_redesign_markup_v12');
    delete_transient('harmat_lakas_redesign_markup_v11');
}

function harmat_lakas_redesign_queue_cache_warm() {
    if (!wp_next_scheduled('harmat_lakas_redesign_warm_cache')) {
        wp_schedule_single_event(time() + 10, 'harmat_lakas_redesign_warm_cache');
    }
}

function harmat_lakas_redesign_invalidate_property_cache($post_id) {
    if (get_post_type((int) $post_id) !== 'property') {
        return;
    }

    harmat_lakas_redesign_clear_cache();
    harmat_lakas_redesign_queue_cache_warm();
}

add_action('save_post_property', function ($post_id, $post, $update) {
    if (wp_is_post_revision($post_id) || wp_is_post_autosave($post_id)) {
        return;
    }

    harmat_lakas_redesign_invalidate_property_cache($post_id);
}, 20, 3);

function harmat_lakas_redesign_invalidate_property_meta($meta_id, $post_id, $meta_key) {
    if (
        !preg_match('/^(property_|propeerty_|_harmat_)/', (string) $meta_key)
        && $meta_key !== '_thumbnail_id'
    ) {
        return;
    }

    harmat_lakas_redesign_invalidate_property_cache($post_id);
}
add_action('added_post_meta', 'harmat_lakas_redesign_invalidate_property_meta', 20, 4);
add_action('updated_post_meta', 'harmat_lakas_redesign_invalidate_property_meta', 20, 4);
add_action('deleted_post_meta', 'harmat_lakas_redesign_invalidate_property_meta', 20, 4);

add_action('harmat_lakas_redesign_warm_cache', function () {
    harmat_lakas_redesign_clear_cache();
    harmat_lakas_redesign_render();
});

function harmat_lakas_redesign_items() {
    global $harmat_sales_manager;
    if (!$harmat_sales_manager || !method_exists($harmat_sales_manager, 'frontend_sales_data')) {
        return array();
    }

    $items = $harmat_sales_manager->frontend_sales_data();
    return is_array($items) ? $items : array();
}

function harmat_lakas_redesign_area($value) {
    $number = (float) $value;
    if (!$number) {
        return '-';
    }
    return number_format_i18n($number, 2) . ' m²';
}

function harmat_lakas_redesign_money($value, $hide = false) {
    $number = (int) $value;
    if ($hide || !$number) {
        return 'Ár egyeztetés alapján';
    }
    return number_format_i18n($number, 0) . ' Ft';
}

function harmat_lakas_redesign_public_sqm_price($item) {
    if (!empty($item['hidePrice'])) {
        return 0;
    }

    $sqm_price = isset($item['sqmPrice']) ? (int) $item['sqmPrice'] : 0;
    if ($sqm_price > 0) {
        return $sqm_price;
    }

    $price = isset($item['price']) ? (int) $item['price'] : 0;
    $area = isset($item['salesArea']) ? (float) $item['salesArea'] : 0.0;
    return ($price > 0 && $area > 0) ? (int) round($price / $area) : 0;
}

function harmat_lakas_redesign_sqm_money($item, $hide = false) {
    $sqm_price = $hide ? 0 : harmat_lakas_redesign_public_sqm_price($item);
    if (!$sqm_price) {
        return 'Érdeklődjön árainkról';
    }
    return number_format_i18n($sqm_price, 0) . ' Ft / m²';
}

function harmat_lakas_redesign_public_sqm_range($items) {
    $values = array();
    foreach ($items as $item) {
        $sqm_price = harmat_lakas_redesign_public_sqm_price($item);
        if ($sqm_price > 0) {
            $values[] = $sqm_price;
        }
    }

    if (!$values) {
        return array('min' => 0, 'max' => 0, 'step' => 50000);
    }

    $step = 50000;
    $min = (int) floor(min($values) / $step) * $step;
    $max = (int) ceil(max($values) / $step) * $step;
    if ($max <= $min) {
        $max = $min + $step;
    }

    return array('min' => $min, 'max' => $max, 'step' => $step);
}

function harmat_lakas_redesign_image($item, $index) {
    $post_id = isset($item['id']) ? (int) $item['id'] : 0;
    if ($post_id) {
        $thumb = get_the_post_thumbnail_url($post_id, 'large');
        if ($thumb) {
            return $thumb;
        }
    }

    $fallbacks = array(
        '/wp-content/uploads/2026/02/Harmat22_latvany-3-400x225.jpg',
        '/wp-content/uploads/2026/02/Harmat22_latvany-4-400x225.jpg',
        '/wp-content/uploads/2026/02/Harmat22_latvany-8-400x225.jpg',
        '/wp-content/uploads/2026/02/Harmat22_latvany-10-400x225.jpg',
        '/wp-content/uploads/2026/02/Harmat22_latvany-19-400x225.jpg',
    );

    return home_url($fallbacks[$index % count($fallbacks)]);
}

function harmat_lakas_redesign_unique($items, $key) {
    $values = array();
    foreach ($items as $item) {
        $value = isset($item[$key]) ? (string) $item[$key] : '';
        if ($value !== '') {
            $values[$value] = true;
        }
    }
    $values = array_keys($values);
    if ($key === 'floor') {
        usort($values, function ($a, $b) {
            $rank = function ($value) {
                $value = trim((string) $value);
                if (strcasecmp($value, 'Fsz') === 0) {
                    return -1;
                }
                if (is_numeric($value)) {
                    return (int) $value;
                }
                return 1000;
            };

            $rank_a = $rank($a);
            $rank_b = $rank($b);
            if ($rank_a === $rank_b) {
                return strcasecmp((string) $a, (string) $b);
            }

            return $rank_a <=> $rank_b;
        });
        return array_values($values);
    }

    natcasesort($values);
    return array_values($values);
}

function harmat_lakas_redesign_outdoor_label($title) {
    return in_array($title, array('A1-1-L2', 'A1-2-L2'), true) ? 'Erkély' : 'Terasz / kert';
}

function harmat_lakas_redesign_card_markup($item, $index = 0) {
    $status = isset($item['status']) ? (string) $item['status'] : 'current';
    $title = isset($item['title']) ? (string) $item['title'] : '';
    $building = isset($item['building']) ? (string) $item['building'] : '';
    $floor = isset($item['floor']) ? (string) $item['floor'] : '';
    $rooms_value = isset($item['rooms']) ? (string) $item['rooms'] : '';
    $area = $item['salesArea'] ?? 0;
    $net = $item['b_area'] ?? 0;
    $terrace = $item['terrace'] ?? 0;
    $hide_price = !empty($item['hidePrice']);
    $price = harmat_lakas_redesign_money($item['price'] ?? 0, $hide_price);
    $sqm_price = harmat_lakas_redesign_public_sqm_price($item);
    $sqm_price_label = harmat_lakas_redesign_sqm_money($item, $hide_price);
    $url = !empty($item['url']) ? $item['url'] : '#';

    ob_start();
    ?>
    <article class="hm-lakas-card hm-status-<?php echo esc_attr($status); ?>"
        data-card
        data-status="<?php echo esc_attr($status); ?>"
        data-query="<?php echo esc_attr(strtolower($title)); ?>"
        data-building="<?php echo esc_attr($building); ?>"
        data-floor="<?php echo esc_attr($floor); ?>"
        data-rooms="<?php echo esc_attr($rooms_value); ?>"
        data-price-hidden="<?php echo esc_attr($hide_price ? '1' : '0'); ?>"
        data-price="<?php echo esc_attr($hide_price ? '' : (int) ($item['price'] ?? 0)); ?>"
        data-sqm-price="<?php echo esc_attr($sqm_price ?: ''); ?>">
        <a class="hm-lakas-media" href="<?php echo esc_url($url); ?>">
            <img src="<?php echo esc_url($item['offerImage'] ?? $item['relatedPlan'] ?? harmat_lakas_redesign_image($item, $index)); ?>" alt="<?php echo esc_attr($title ?: 'Harmat Lakópark lakás'); ?>" loading="lazy" decoding="async">
            <?php if (isset($item['offerImage'])) : ?>
            <span class="hm-sale-caption" data-language-protect data-offer-label="image">Látványterv</span>
            <?php endif; ?>
            <span class="hm-lakas-badge"><?php echo esc_html($title);
            if (isset($item['offerImage']) && in_array($floor, array('Fsz','1','2'), true)) : ?>
                <span class="hm-offer-floor" data-language-protect data-floor-zh="<?php echo esc_attr($floor === 'Fsz' ? '地面层' : '地面以上第 '.$floor.' 层'); ?>"><?php echo esc_html($floor === 'Fsz' ? 'Földszint' : $floor.'. emelet'); ?></span>
            <?php endif; ?></span>
            <span class="hm-lakas-status"><?php echo esc_html($item['statusLabel'] ?? 'Elérhető'); ?></span>
        </a>
        <div class="hm-lakas-body">
            <?php if (isset($item['regularPrice'])) : ?>
            <div class="hm-sale-price" data-language-protect
                 data-regular="<?php echo (int) $item['regularPrice']; ?>" data-regular-sqm="<?php echo (int) $item['regularSqm']; ?>">
                <b data-offer-label="sale">Karácsonyi bruttó vételár</b>
                <strong><?php echo esc_html($price); ?></strong>
                <span><?php echo esc_html($sqm_price_label); ?></span>
                <div><span data-offer-label="original">Eredeti bruttó ár</span>
                <s><?php echo esc_html(harmat_lakas_redesign_money($item['regularPrice'])); ?></s>
                <s><?php echo esc_html(number_format_i18n($item['regularSqm'],0).' Ft / m²'); ?></s></div>
            </div>
            <?php endif; ?>
            <div class="hm-lakas-price">
                <small>Árinformáció</small>
                <strong><?php echo esc_html(isset($item['regularPrice']) ? harmat_lakas_redesign_money($item['regularPrice']) : $price); ?></strong>
                <span><?php echo esc_html(isset($item['regularSqm']) ? number_format_i18n($item['regularSqm'],0).' Ft / m²' : $sqm_price_label); ?></span>
            </div>
            <div class="hm-lakas-facts">
                <div><small>Épület</small><strong><?php echo esc_html($building ?: '-'); ?></strong></div>
                <div><small>Emelet</small><strong<?php if (array_key_exists('relatedPlan', $item)) echo ' data-language-protect'; ?>><?php echo esc_html($floor ?: '-'); ?></strong></div>
                <div data-fact="rooms"><small>Szoba</small><strong><?php echo esc_html($rooms_value ?: '-'); ?></strong></div>
                <div data-fact="sales"><small>Értékesítési terület</small><strong><?php echo esc_html(harmat_lakas_redesign_area($area)); ?></strong></div>
                <div data-fact="inside"><small>Belső alapterület</small><strong><?php echo esc_html(harmat_lakas_redesign_area($net)); ?></strong></div>
                <div data-fact="outdoor" data-outdoor-label="<?php echo esc_attr(harmat_lakas_redesign_outdoor_label($title)); ?>"><small><?php echo esc_html(harmat_lakas_redesign_outdoor_label($title)); ?></small><strong><?php echo esc_html(harmat_lakas_redesign_area($terrace)); ?></strong></div>
            </div>
            <div class="hm-lakas-actions">
                <a href="<?php echo esc_url($url); ?>">Megnézem</a>
                <?php if (($item['status'] ?? '') === 'current') : ?>
                <a href="<?php echo esc_url($url); ?>#opal-contactform-popup" class="hm-lakas-outline">Ajánlatot kérek</a>
                <?php else : ?>
                <a class="hm-lakas-outline" data-language-protect href="<?php echo esc_url(home_url('/lakaskereso/?status=current&rooms='.(int) $rooms_value)); ?>"><span lang="hu">Hasonló lakások</span><span lang="zh-Hans">相似在售房源</span></a>
                <?php endif; ?>
            </div>
        </div>
    </article>
    <?php
    return ob_get_clean();
}

// Prefer similar usable space and comparable public totals, never a hidden or unavailable substitute.
function harmat_lakas_similar($items, $current) {
    $rooms = (int) ($current['rooms'] ?? 0);
    $area = (float) ($current['b_area'] ?? 0);
    $price = empty($current['hidePrice']) ? (int) ($current['price'] ?? 0) : 0;
    if (!$rooms || $area <= 0) return array();
    $ranked = array();
    foreach ($items as $item) {
        $code = $item['title'] ?? '';
        if (!$code || empty($item['id']) || $item['id'] == $current['id'] || $code === $current['title']
            || ($item['status'] ?? '') !== 'current' || ($item['hidePrice'] ?? true) !== false
            || ($item['url'] ?? '') !== home_url('/property/'.strtolower($code).'/')
            || (int) ($item['rooms'] ?? 0) !== $rooms || ($item['price'] ?? 0) <= 0) continue;
        $area_gap = abs((float) ($item['b_area'] ?? 0) - $area) / $area;
        $price_gap = $price > 0 ? abs($item['price'] - $price) / $price : 0;
        if ($price_gap > 0.20 || $area_gap > 0.25) continue;
        $ranked[$code] = array('item' => $item, 'rank' => array(
            2 * $price_gap + $area_gap, $item['building'] !== $current['building'], $code,
        ));
    }
    usort($ranked, static function ($a, $b) { return $a['rank'] <=> $b['rank']; });
    return array_slice(array_column($ranked, 'item'), 0, 3);
}

// Reuse the public, offer-adjusted list already loaded for recommendations.
// Whitelist the comparison fields; never serialize a sales record.
function harmat_lakas_comparison_rows($items) {
    $rows = array();
    $uploads = function_exists('wp_get_upload_dir') ? wp_get_upload_dir() : array();
    foreach ($items as $item) {
        $code = strtolower($item['title'] ?? '');
        if (($item['status'] ?? '') !== 'current' || !preg_match('/^a\d+-(?:f|\d+)-l\d+$/D', $code)
            || ($item['url'] ?? '') !== home_url('/property/'.$code.'/')) continue;
        $row = array(
            'building' => (string) ($item['building'] ?? '-'),
            'floor' => (string) ($item['floor'] ?? '-'),
            'rooms' => (string) ($item['rooms'] ?? '-'),
            'inside' => harmat_lakas_redesign_area($item['b_area'] ?? 0),
            'outdoor' => harmat_lakas_redesign_area($item['terrace'] ?? 0),
            'sales' => harmat_lakas_redesign_area($item['salesArea'] ?? 0),
        );
        // Only use the apartment's existing display image, never a generic thumbnail or a PDF.
        $plan = '/2026/05/'.strtoupper($code).'-cn-floorplan-display.jpg';
        if (!empty($uploads['basedir']) && !empty($uploads['baseurl']) && is_file($uploads['basedir'].$plan)) {
            $row['plan'] = $uploads['baseurl'].$plan;
        }
        if (($item['hidePrice'] ?? true) === false && ($item['price'] ?? 0) > 0) {
            $row['price'] = (int) $item['price'];
            $row['sqmPrice'] = harmat_lakas_redesign_public_sqm_price($item);
            if (isset($item['regularPrice'], $item['regularSqm'])) {
                $row['regular'] = (int) $item['regularPrice'];
                $row['regularSqm'] = (int) $item['regularSqm'];
            }
        }
        $rows[$code] = $row;
    }
    return $rows;
}

function harmat_lakas_redesign_render_related() {
    $items = harmat_lakas_redesign_items();
    if (!$items) {
        return '';
    }

    $season = harmat_lakas_offer_active();
    if ($season) $items = harmat_lakas_offer_items($items, harmat_hco_rows());
    $current_id = get_queried_object_id();
    $current = null;
    foreach ($items as $item) {
        if (!empty($item['id']) && (int) $item['id'] === (int) $current_id) {
            $current = $item;
            break;
        }
    }

    if (!$current) return '';
    $related = harmat_lakas_similar($items, $current);
    $comparison = harmat_lakas_comparison_rows($items);
    // The detail page normally loads just one unit into the picker. Add only its public matches.
    $offer_units = array();
    foreach ($related as $i=>$item) {
        $related[$i]['relatedPlan'] = $comparison[strtolower($item['title'])]['plan'] ?? null;
        $unit = array_intersect_key($item, array_flip(array(
            'id', 'title', 'url', 'status', 'building', 'floor', 'rooms', 'bedrooms', 'salesArea', 'hidePrice',
        )));
        // The modal applies the live promotion separately, including its expiry and eligibility checks.
        $unit['price'] = $item['regularPrice'] ?? $item['price'];
        $offer_units[] = $unit;
    }
    $until = $season ? (int) harmat_hco_end() : 0;
    ob_start();
    ?>
    <script type="application/json" id="hl-compare-data" data-valid-until="<?php echo $until; ?>"><?php echo wp_json_encode($comparison, JSON_HEX_TAG | JSON_HEX_AMP); ?></script>
    <?php if ($offer_units) : ?>
    <script type="application/json" id="hm-related-offer-units"><?php echo wp_json_encode($offer_units, JSON_HEX_TAG | JSON_HEX_AMP); ?></script>
    <?php endif; ?>
    <section id="hm-lakas-related-source" class="hm-lakas-page hm-lakas-related-section" data-related-until="<?php echo $until; ?>">
        <?php // Keep the literal heading for the site's related-apartment output filter, including empty grids. ?>
        <div class="hm-lakas-match-head" data-language-protect<?php if (!$related) echo ' hidden'; ?>>
            <h2><span lang="hu">Hasonló lakások</span><span lang="zh-Hans">相似在售房源</span></h2>
            <p><span lang="hu">Azonos szobaszám, hasonló belső alapterület.</span><span lang="zh-Hans">房间数相同，室内面积相近。</span></p>
        </div>
        <?php if ($related) : ?>
        <div class="hm-lakas-grid">
            <?php foreach ($related as $index => $item) : ?>
                <?php echo harmat_lakas_redesign_card_markup($item, $index); ?>
            <?php endforeach; ?>
        </div>
        <?php endif; ?>
    </section>
    <script>
    (function(){
      var source=document.getElementById("hm-lakas-related-source");
      if(!source) return;
      var empty=!source.querySelector("[data-card]");
      var headings=Array.prototype.slice.call(document.querySelectorAll("h1,h2,h3,.elementor-heading-title"));
      var heading=headings.find(function(node){ return !source.contains(node)&&/Hasonl/i.test((node.textContent||"").trim()); });
      if(!heading) { if(empty) source.remove(); return; }
      var headingSection=heading.closest(".e-con.e-parent, .elementor-section, section, .elementor-element");
      var gridSection=headingSection ? headingSection.nextElementSibling : null;
      if(headingSection && headingSection.parentNode){
        headingSection.parentNode.insertBefore(source, headingSection);
      }
      var sourceTop=source.getBoundingClientRect().top + window.scrollY;
      if(empty) source.remove();
      var oldLoop=Array.prototype.slice.call(document.querySelectorAll(".elementor-widget-loop-grid")).find(function(node){
        return node.getBoundingClientRect().top + window.scrollY > sourceTop;
      });
      if(headingSection) headingSection.remove();
      if(gridSection && gridSection.querySelector(".elementor-widget-loop-grid")) gridSection.remove();
      if(oldLoop) {
        var oldLoopSection=oldLoop.closest(".e-con.e-parent, .elementor-section, section, .elementor-element");
        if(oldLoopSection) oldLoopSection.remove();
      }
    })();
    </script>
    <?php
    return ob_get_clean();
}

function harmat_lakas_offer_active() {
    return function_exists('harmat_hco_active') && function_exists('harmat_hco_rows')
        && function_exists('harmat_hco_unit_price') && function_exists('harmat_hco_end')
        && function_exists('harmat_sai_property_summary_data') && harmat_hco_active(time());
}

add_action('template_redirect', function () {
    if (!harmat_lakas_redesign_is_page() || !harmat_lakas_offer_active()) return;
    if (!defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE', true);
    nocache_headers();
}, -4100);

// Apply verified public offers to a local display copy, never to inventory.
function harmat_lakas_offer_items(array $items, array $rows): array {
    foreach ($items as $index => $item) {
        $row = $rows[$item['title'] ?? ''] ?? null;
        if (!$row || ($row['status'] ?? '') !== 'current' || ($item['status'] ?? '') !== 'current'
            || ($item['hidePrice'] ?? true) !== false || ($item['id'] ?? 0) !== $row['id']
            || ($item['url'] ?? '') !== $row['url'] || ($item['price'] ?? 0) !== $row['price']
            || $row['offer'] <= 0 || $row['offer'] >= $row['price'] || $row['area_hundredths'] <= 0
            || (int) round(100 * ($item['salesArea'] ?? 0)) !== $row['area_hundredths']) continue;
        $items[$index]['regularPrice'] = $item['price'];
        $items[$index]['offerImage'] = $row['image'];
        $items[$index]['regularSqm'] = harmat_lakas_redesign_public_sqm_price($item);
        $items[$index]['price'] = $row['offer'];
        $items[$index]['sqmPrice'] = harmat_hco_unit_price($row['offer'], $row['area_hundredths']);
    }
    return $items;
}

// Shared by the homepage links and finder controls. Bounds are in millions of HUF.
function harmat_lakas_budgets() {
    return array(
        array('', '50', '50 M Ft-ig', '5,000 万以内'),
        array('50', '70', '50–70 M Ft', '5,000–7,000 万'),
        array('70', '90', '70–90 M Ft', '7,000–9,000 万'),
        array('90', '', '90 M Ft felett', '超过 9,000 万'),
    );
}

// A stable first look across room counts, shared by the homepage and finder.
// Price filters and explicit sorts still operate on the unmodified public rows.
function harmat_lakas_varied_order(array $items): array {
    // Keep original positions as keys: the card image fallback uses this index.
    $items = array_values($items);
    $by_room = $rest = [];
    foreach ($items as $key => $item) {
        if (($item['status'] ?? 'current') !== 'current' || !empty($item['hidePrice'])
            || ($item['price'] ?? 0) <= 0 || empty($item['rooms']) || empty($item['salesArea'])) {
            $rest[$key] = $item;
            continue;
        }
        $by_room[(int)$item['rooms']][$key] = $item;
    }
    $ranked = [];
    foreach ($by_room as $group) {
        uasort($group, static function ($a, $b) {
            return ($a['price'] <=> $b['price']) ?: strnatcmp($a['title'], $b['title']);
        });
        // Show one of each approximate size before its near-identical alternatives.
        $seen = $rounds = [];
        foreach ($group as $key => $item) {
            $area = (int)round($item['salesArea']);
            $round = $seen[$area] ?? 0;
            $rounds[$round][$key] = $item;
            $seen[$area] = $round + 1;
        }
        // Spread larger groups across the list instead of leaving a tail of one layout.
        $index = 0;
        foreach ($rounds as $round) {
            foreach ($round as $key => $item) {
                $ranked[$key] = [$index++ / count($group), $item['price'], $item['title']];
            }
        }
    }
    asort($ranked);
    foreach ($ranked as $key => $rank) $ranked[$key] = $items[$key];
    return $ranked + $rest;
}

function harmat_lakas_redesign_render() {
    $season = harmat_lakas_offer_active();
    $cached_markup = $season ? false : get_transient(harmat_lakas_redesign_cache_key());
    if (is_string($cached_markup) && $cached_markup !== '') {
        return $cached_markup;
    }

    $items = harmat_lakas_redesign_items();
    if (!$items) {
        return '<section class="hm-lakas-page"><div class="hm-lakas-empty">Jelenleg nincs megjeleníthető lakás.</div></section>';
    }

    $regular_range = harmat_lakas_redesign_public_sqm_range($items);
    if ($season) $items = harmat_lakas_offer_items($items, harmat_hco_rows());
    $has_offers = $season && array_column($items, 'regularPrice');
    $buildings = harmat_lakas_redesign_unique($items, 'building');
    $floors = harmat_lakas_redesign_unique($items, 'floor');
    $rooms = harmat_lakas_redesign_unique($items, 'rooms');
    $sqm_range = harmat_lakas_redesign_public_sqm_range($items);

    ob_start();
    ?>
    <section class="hm-lakas-page" data-hm-lakas-page data-finder-version="2">
        <div class="hm-lakas-hero">
            <p>Harmat Lakópark</p>
            <h1>Lakáskereső</h1>
            <div class="hm-lakas-quick" data-language-protect>
            <?php foreach (harmat_lakas_budgets() as [$min, $max, $hu, $zh]) : ?>
                <button type="button" data-min="<?php echo esc_attr($min); ?>" data-max="<?php echo esc_attr($max); ?>" aria-pressed="false"><span lang="hu"><?php echo esc_html($hu); ?></span><span lang="zh-Hans"><?php echo esc_html($zh); ?></span></button>
            <?php endforeach; ?>
            </div>
        </div>
        <div class="hm-lakas-toolbar" id="hm-filter-panel" data-hm-filter data-sqm-active="0">
            <div class="hm-lakas-tabs" role="group" aria-label="Státusz">
                <button type="button" data-status="all">Mind</button>
                <button type="button" class="is-active" data-status="current">Elérhető</button>
                <button type="button" data-status="reserved">Foglalva</button>
                <button type="button" data-status="sold">Eladva</button>
            </div>
            <label class="hm-lakas-query">
                <span>Lakás száma</span>
                <input type="search" data-filter="query" maxlength="40" placeholder="A1-F-L1">
            </label>
            <label>
                <span>Épület</span>
                <select data-filter="building">
                    <option value="">Mind</option>
                    <?php foreach ($buildings as $value) : ?>
                        <option value="<?php echo esc_attr($value); ?>"><?php echo esc_html($value); ?></option>
                    <?php endforeach; ?>
                </select>
            </label>
            <label>
                <span>Emelet</span>
                <select data-filter="floor">
                    <option value="">Mind</option>
                    <?php foreach ($floors as $value) : ?>
                        <option value="<?php echo esc_attr($value); ?>"><?php echo esc_html($value); ?></option>
                    <?php endforeach; ?>
                </select>
            </label>
            <label>
                <span>Szoba</span>
                <select data-filter="rooms">
                    <option value="">Mind</option>
                    <?php foreach ($rooms as $value) : ?>
                        <option value="<?php echo esc_attr($value); ?>"><?php echo esc_html($value); ?> szoba</option>
                    <?php endforeach; ?>
                </select>
            </label>
            <fieldset class="hm-lakas-budget" data-language-protect>
                <legend data-budget-copy="title">Teljes vételár (millió Ft)</legend>
                <label><span data-budget-copy="min">Min. ár (M Ft)</span><input type="number" min="0" step="any" inputmode="decimal" data-filter="budgetMin" aria-label="Minimum vételár, millió forint"></label>
                <label><span data-budget-copy="max">Max. ár (M Ft)</span><input type="number" min="0" step="any" inputmode="decimal" data-filter="budgetMax" aria-label="Maximum vételár, millió forint"></label>
                <span class="hm-lakas-budget-error" data-budget-copy="error" data-budget-error role="status" hidden>Az alsó határ nem lehet nagyobb a felsőnél.</span>
            </fieldset>
            <label class="hm-lakas-sort-field" data-language-protect>
                <span data-budget-copy="sort">Rendezés</span>
                <select data-filter="sort">
                    <option value="" data-budget-copy="recommended">Ajánlott sorrend</option>
                    <option value="price-asc" data-budget-copy="ascending">Ár szerint növekvő</option>
                    <option value="price-desc" data-budget-copy="descending">Ár szerint csökkenő</option>
                </select>
            </label>
            <div class="hm-lakas-range-field" data-sqm-range>
                <span>Négyzetméterár (Ft/m²)</span>
                <div class="hm-lakas-range-box">
                    <strong data-sqm-summary>Mind</strong>
                    <div class="hm-lakas-range-slider" data-range-slider>
                        <span class="hm-lakas-range-track"></span>
                        <span class="hm-lakas-range-fill" data-range-fill></span>
                        <input type="range" data-filter="sqmMin" min="<?php echo esc_attr($sqm_range['min']); ?>" max="<?php echo esc_attr($sqm_range['max']); ?>" step="<?php echo esc_attr($sqm_range['step']); ?>" value="<?php echo esc_attr($sqm_range['min']); ?>" data-default="<?php echo esc_attr($sqm_range['min']); ?>" aria-label="m² ár alsó határ">
                        <input type="range" data-filter="sqmMax" min="<?php echo esc_attr($sqm_range['min']); ?>" max="<?php echo esc_attr($sqm_range['max']); ?>" step="<?php echo esc_attr($sqm_range['step']); ?>" value="<?php echo esc_attr($sqm_range['max']); ?>" data-default="<?php echo esc_attr($sqm_range['max']); ?>" aria-label="m² ár felső határ">
                    </div>
                </div>
            </div>
            <button type="button" class="hm-lakas-reset" data-reset>Alaphelyzet</button>
        </div>

        <?php if ($has_offers) : ?>
        <div class="hm-offer-tools" data-language-protect data-offer-end="<?php echo (int) harmat_hco_end(); ?>"
             data-regular-min="<?php echo (int) $regular_range['min']; ?>" data-regular-max="<?php echo (int) $regular_range['max']; ?>">
            <label><input type="checkbox" data-offers-only autocomplete="off">
                <span data-offer-label="only">Csak a karácsonyi ajánlatok</span></label>
            <span data-offer-label="terms">A szűrés és a rendezés a kedvezményes árat követi. A foglalást 2026. december 31-ig kell véglegesíteni. Az érdeklődés nem foglalás.</span>
        </div>
        <?php endif; ?>
        <div class="hm-lakas-resultbar" data-language-protect>
            <span role="status"><strong data-count><?php echo esc_html(count($items)); ?></strong>
                <span lang="hu">találat</span><span lang="zh-Hans">套房源</span></span>
            <button type="button" data-more aria-expanded="false" aria-controls="hm-filter-panel">
                <span lang="hu">Szűrők</span><span lang="zh-Hans">筛选条件</span><span data-filter-total hidden></span>
            </button>
        </div>

        <div class="hm-lakas-grid">
            <?php foreach (harmat_lakas_varied_order($items) as $index => $item) : ?>
                <?php echo harmat_lakas_redesign_card_markup($item, $index); ?>
            <?php endforeach; ?>
        </div>
        <div class="hm-lakas-empty" data-empty data-language-protect>
            <span lang="hu">Nincs a szűrésnek megfelelő lakás.</span><span lang="zh-Hans">没有符合这些条件的房源。</span>
            <button type="button" data-clear-search><span lang="hu">Összes elérhető lakás</span><span lang="zh-Hans">查看全部在售房源</span></button>
        </div>
        <?php if (function_exists('harmat_keyword_search_intro')) echo harmat_keyword_search_intro(); ?>
    </section>
    <?php
    $markup = ob_get_clean();
    if (!$season) set_transient(harmat_lakas_redesign_cache_key(), $markup, 30 * MINUTE_IN_SECONDS);
    return $markup;
}

function harmat_lakas_redesign_css() {
    return '
    body.harmat-lakas-redesign-page .site-content{background:#fbf4e8}
    .hm-lakas-page{width:min(1320px,calc(100% - 44px));margin:0 auto;padding:56px 0 76px;color:#253137;font-family:Montserrat,Arial,sans-serif}
    .hm-lakas-page,.hm-lakas-page *{box-sizing:border-box}
    .hm-lakas-related-section{padding-top:62px}
    .hm-lakas-match-head{margin-bottom:24px}
    .hm-lakas-match-head h2{margin:0;color:#253137;font-family:"Marcellus SC",Georgia,serif;font-size:26px;font-weight:400;line-height:1.15;letter-spacing:0;text-transform:none}
    .hm-lakas-hero{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 18px;align-items:center;margin-bottom:18px}
    .hm-lakas-hero p{grid-column:1;grid-row:1;margin:0;color:#a8762d;font-size:12px;font-weight:900;letter-spacing:.22em;text-transform:uppercase}
    .hm-lakas-hero h1{grid-column:1;grid-row:2;margin:0;padding:0!important;color:#253137;font-family:"Marcellus SC",Georgia,serif;font-size:50px;font-weight:400;line-height:.98;letter-spacing:.04em;text-transform:uppercase}
    .hm-lakas-toolbar{display:grid;gap:14px;align-items:end;margin-bottom:14px;padding:18px;border:1px solid #d6e0d9;background:#f6f9f6}
    .hm-lakas-tabs{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px}
    .hm-lakas-tabs button,.hm-lakas-reset{min-height:38px;padding:0 18px;border:1px solid rgba(168,118,45,.34);background:#fff;color:#8c621f;font-size:11px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}
    .hm-lakas-tabs button{border-radius:999px}
    .hm-lakas-tabs button.is-active{background:#253137;border-color:#253137;color:#fff}
    .hm-lakas-tabs button[data-status="current"].is-active{background:#1f7a4d;border-color:#1f7a4d}
    .hm-lakas-tabs button[data-status="reserved"].is-active{background:#b77a24;border-color:#b77a24}
    .hm-lakas-tabs button[data-status="sold"].is-active{background:#69727d;border-color:#69727d}
    .hm-lakas-toolbar label{display:grid;gap:7px;margin:0;color:#80561b;font-size:11px;font-weight:900;letter-spacing:.08em;text-transform:uppercase}
    .hm-lakas-toolbar input,.hm-lakas-toolbar select{width:100%;height:46px;border:1px solid rgba(168,118,45,.35);background:#fff;color:#253137;padding:0 13px;font-size:14px;outline:none}
    .hm-lakas-toolbar input:focus,.hm-lakas-toolbar select:focus{border-color:#a8762d;box-shadow:0 0 0 3px rgba(168,118,45,.12)}
    .hm-lakas-range-field{display:grid;gap:7px;margin:0;color:#80561b;font-size:11px;font-weight:900;letter-spacing:.08em;text-transform:uppercase}
    .hm-lakas-range-box{height:46px;display:grid;grid-template-rows:18px 1fr;gap:3px;border:1px solid rgba(168,118,45,.35);background:#fff;padding:5px 13px 7px}
    .hm-lakas-range-box strong{display:block;min-width:0;color:#253137;font-size:12px;font-weight:900;letter-spacing:0;line-height:18px;text-align:center;text-transform:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .hm-lakas-range-slider{position:relative;height:18px}
    .hm-lakas-range-track,.hm-lakas-range-fill{position:absolute;left:0;right:0;top:50%;height:4px;border-radius:999px;transform:translateY(-50%)}
    .hm-lakas-range-track{background:#ead8b8}
    .hm-lakas-range-fill{background:#a8762d}
    .hm-lakas-range-slider input[type=range]{position:absolute;left:0;top:-13px;width:100%;height:44px;margin:0;padding:0;border:0;background:transparent;box-shadow:none;pointer-events:none;-webkit-appearance:none;appearance:none}
    .hm-lakas-range-slider input[type=range]:focus{box-shadow:none}
    .hm-lakas-range-slider input[type=range][data-filter="sqmMin"]{z-index:3}
    .hm-lakas-range-slider input[type=range][data-filter="sqmMax"]{z-index:4}
    .hm-lakas-range-slider input[type=range]::-webkit-slider-runnable-track{height:4px;background:transparent}
    .hm-lakas-range-slider input[type=range]::-moz-range-track{height:4px;background:transparent}
    .hm-lakas-range-slider input[type=range]::-webkit-slider-thumb{width:18px;height:18px;margin-top:-7px;border:3px solid #fff;border-radius:999px;background:#a8762d;box-shadow:0 4px 12px rgba(37,49,55,.24);cursor:pointer;pointer-events:auto;-webkit-appearance:none;appearance:none}
    .hm-lakas-range-slider input[type=range]::-moz-range-thumb{width:18px;height:18px;border:3px solid #fff;border-radius:999px;background:#a8762d;box-shadow:0 4px 12px rgba(37,49,55,.24);cursor:pointer;pointer-events:auto}
    .hm-lakas-reset{height:46px;background:#4f4c49;color:#d5aa6f;border-color:#4f4c49}
    body.harmat-lakas-redesign-page .hm-lakas-budget{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:0;padding:0;border:0;min-width:0;letter-spacing:0}
    body.harmat-lakas-redesign-page .hm-lakas-budget legend{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    body.harmat-lakas-redesign-page .hm-lakas-budget label{min-width:0;letter-spacing:0}
    body.harmat-lakas-redesign-page .hm-lakas-budget input{min-width:0;font-size:16px}
    body.harmat-lakas-redesign-page .hm-lakas-budget-error{grid-column:1/-1;color:#a02d29;font-size:13px;line-height:1.5}
    body.harmat-lakas-redesign-page .hm-lakas-budget-error[hidden]{display:none}
    .hm-lakas-resultbar{display:flex;align-items:center;gap:8px;margin:0 0 20px;color:#687078;font-size:14px}
    body.harmat-lakas-redesign-page .hm-lakas-resultbar[hidden]{display:none}
    .hm-lakas-resultbar strong{min-width:44px;height:30px;display:inline-flex;align-items:center;justify-content:center;border-radius:999px;background:#a8762d;color:#fff}
    .hm-lakas-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
    .hm-lakas-card{border:1px solid rgba(168,118,45,.18);background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 18px 42px rgba(31,35,37,.08)}
    .hm-lakas-card.is-hidden,.hm-sale-price+.hm-lakas-price{display:none!important}
    .hm-offer-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;padding:14px 18px;margin:0 0 20px;background:#eef4eb;border-block:1px solid #ccdccc;color:#28493b;font:15px/1.5 "Segoe UI","Microsoft YaHei",sans-serif}
    .hm-lakas-page .hm-offer-tools label{display:flex;align-items:center;gap:10px;margin:0;font:inherit;font-weight:650;color:inherit;letter-spacing:0;text-transform:none;cursor:pointer;min-height:36px}
    .hm-offer-tools input[type=checkbox]{appearance:auto;width:19px;height:19px;accent-color:#225847;cursor:pointer;margin:0}
    .hm-offer-tools>span{flex:1 1 420px;font-size:14px}
    .hm-sale-price{margin:0 0 14px;padding:12px 14px;background:#f1f5ee;color:#214c3f;font:15px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;border-left:3px solid #245946}
    .hm-sale-price strong{display:block;color:#19483c;font-size:23px}
    .hm-sale-price div{display:flex;flex-wrap:wrap;gap:2px 10px;border-top:1px solid #d5e0d4;margin-top:8px;padding-top:7px;font-size:13px;color:#516258}
    .hm-sale-price s{white-space:nowrap}
    .hm-sale-caption{position:absolute;bottom:0;right:0;background:#142620cc;color:#fff;padding:3px 9px;font:13px/1.5 "Segoe UI","Microsoft YaHei",sans-serif}
    .hm-lakas-media{position:relative;display:block;height:220px;background:#efe7da;overflow:hidden;text-decoration:none}
    .hm-lakas-media img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .35s ease}
    .hm-lakas-card:hover .hm-lakas-media img{transform:scale(1.035)}
    .hm-lakas-badge,.hm-lakas-status{position:absolute;top:14px;z-index:2;display:inline-flex;align-items:center;min-height:32px;padding:0 12px;border-radius:999px;color:#fff;font-size:11px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;box-shadow:0 12px 26px rgba(18,24,26,.18)}
    .hm-lakas-badge{left:14px;background:#253137}
    .hm-lakas-status{right:14px;background:#1f7a4d}
    .hm-status-reserved .hm-lakas-status{background:#b77a24}
    .hm-status-sold .hm-lakas-status{background:#69727d}
    .hm-status-sold{filter:grayscale(.15);opacity:.82}
    .hm-lakas-body{padding:18px}
    .hm-lakas-price{margin-bottom:14px;padding:13px 14px;border-left:3px solid #a8762d;background:#fff8ed}
    .hm-lakas-price small,.hm-lakas-facts small{display:block;margin-bottom:5px;color:#80561b;font-family:"Marcellus SC",Georgia,serif;font-size:11px;line-height:1.1;text-transform:uppercase}
    .hm-lakas-price strong{display:block;color:#253137;font-size:18px;line-height:1.25}
    .hm-lakas-price span{display:block;margin-top:5px;color:#687078;font-size:12px;font-weight:800;line-height:1.25}
    .hm-lakas-facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid rgba(168,118,45,.16);border-radius:6px;overflow:hidden}
    .hm-lakas-facts div{min-width:0;padding:12px;border-right:1px solid rgba(168,118,45,.13);border-bottom:1px solid rgba(168,118,45,.13);background:#fffdf8}
    .hm-lakas-facts div:nth-child(3n){border-right:0}
    .hm-lakas-facts div:nth-last-child(-n+3){border-bottom:0}
    .hm-lakas-facts strong{display:block;color:#253137;font-size:15px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .hm-lakas-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px}
    .hm-lakas-actions a{min-height:42px;display:inline-flex;align-items:center;justify-content:center;background:#a8762d;color:#fff;text-decoration:none;font-size:12px;font-weight:900;letter-spacing:.12em;text-transform:uppercase}
    .hm-lakas-actions .hm-lakas-outline{background:#fff;border:1px solid #a8762d;color:#a8762d}
    .hm-lakas-empty{display:none;margin:28px 0 0;padding:24px;border:1px solid rgba(168,118,45,.2);background:#fff;text-align:center;color:#687078}
    .hm-lakas-empty.is-visible{display:block}
    .hm-lakas-empty button{display:block;margin:14px auto 0;padding:12px 18px;font:inherit;letter-spacing:0;text-transform:none;color:#fff;background:#19483b;border:0;border-radius:5px;cursor:pointer}
    @media(max-width:1120px){.hm-lakas-toolbar{grid-template-columns:repeat(2,minmax(0,1fr))}.hm-lakas-range-field{grid-column:1/-1}.hm-lakas-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.hm-lakas-reset{grid-column:auto}.hm-lakas-hero{grid-template-columns:1fr}.hm-lakas-hero p,.hm-lakas-hero h1,.hm-lakas-construction-link{grid-column:1;grid-row:auto}.hm-lakas-construction-link{justify-self:start;margin-top:8px}}
    @media(max-width:680px){.hm-lakas-page{width:calc(100% - 24px);padding:34px 0 56px}.hm-lakas-hero{min-width:0;width:100%;max-width:100%;padding:24px 18px}.hm-lakas-hero h1{font-size:38px}.hm-lakas-construction-link{width:100%;justify-content:flex-start;white-space:normal}.hm-lakas-construction-mark{width:44px;height:44px}.hm-lakas-construction-label{flex:1;min-width:0;text-align:center}.hm-lakas-toolbar{grid-template-columns:1fr;padding:16px}.hm-lakas-range-field{grid-column:1;grid-template-columns:1fr}.hm-lakas-grid{grid-template-columns:1fr}.hm-lakas-media{height:238px}.hm-lakas-facts{grid-template-columns:repeat(2,minmax(0,1fr))}.hm-lakas-facts div:nth-child(n){border-right:1px solid rgba(168,118,45,.13);border-bottom:1px solid rgba(168,118,45,.13)}.hm-lakas-facts div:nth-child(2n){border-right:0}.hm-lakas-actions{grid-template-columns:1fr}}

    [data-hm-lakas-page]{padding:32px 0 106px;font-family:"Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
    [data-hm-lakas-page] .hm-lakas-hero h1{font-size:34px;line-height:1.15;letter-spacing:0;text-transform:none;color:#173c34}
    [data-hm-lakas-page] .hm-lakas-hero p{letter-spacing:0;font-size:14px;font-weight:650}
    [data-hm-lakas-page] .hm-lakas-toolbar :is(label,.hm-lakas-range-field){color:#354e45}
    [data-hm-lakas-page] .hm-lakas-toolbar :is(select,input:not([type=range]),.hm-lakas-range-box,.hm-lakas-tabs button:not(.is-active)){border-color:#b9ccc2;color:#1b3d34;border-radius:4px}
    [data-hm-lakas-page] .hm-lakas-toolbar .hm-lakas-range-box{min-width:0}
    [data-hm-lakas-page] .hm-lakas-toolbar :is(label,.hm-lakas-range-field,button){font-family:inherit;font-weight:600;letter-spacing:0;text-transform:none;font-size:14px;min-width:0}
    [data-hm-lakas-page] .hm-lakas-toolbar :is(select,input:not([type=range])){min-width:0;border-radius:4px;padding:0 10px;font:400 16px "Segoe UI","Microsoft YaHei",sans-serif}
    [data-hm-lakas-page] .hm-lakas-toolbar button{min-height:42px;border-radius:5px}
    [data-hm-lakas-page] .hm-lakas-toolbar .hm-lakas-reset{color:#254d40;background:#eff4ed;border-color:#aec6b7}
    [data-hm-lakas-page] .hm-lakas-reset:hover{background:#dbe9df}
    [data-hm-lakas-page] .hm-lakas-card{box-shadow:0 4px 14px #2e39270a;scroll-margin-block:110px 94px}
    [data-hm-lakas-page] .hm-lakas-card:not(.is-hidden):not(.hm-smart-hidden):not(.hm-lakas-page-hidden){display:flex;flex-direction:column}
    [data-hm-lakas-page] .hm-lakas-body{display:flex;flex:1;flex-direction:column;padding:16px}
    [data-hm-lakas-page] .hm-lakas-media{height:auto;aspect-ratio:16/9}
    [data-hm-lakas-page] :is(.hm-lakas-badge,.hm-lakas-status){border-radius:4px;letter-spacing:0;text-transform:none;font:650 14px/1.35 "Segoe UI","Microsoft YaHei",sans-serif;box-shadow:none;padding:5px 10px}
    [data-hm-lakas-page] .hm-lakas-badge{background:#123a32f2}
    .hm-offer-floor{padding-left:8px;margin-left:8px;border-left:1px solid #ffffff85}
    [data-hm-lakas-page] .hm-lakas-facts{margin-bottom:14px}
    [data-hm-lakas-page] .hm-lakas-facts div{display:flex;flex-direction:column;justify-content:space-between;padding:10px 8px}
    [data-hm-lakas-page] :is(.hm-lakas-facts,.hm-lakas-price) small{letter-spacing:0;text-transform:none;font:500 14px/1.25 "Segoe UI","Microsoft YaHei",sans-serif;color:#595947;overflow-wrap:anywhere}
    [data-hm-lakas-page] .hm-lakas-facts strong{font:650 16px/1.35 "Segoe UI","Microsoft YaHei",sans-serif;white-space:normal;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
    [data-hm-lakas-page] .hm-lakas-price strong{font-size:21px}
    [data-hm-lakas-page] .hm-lakas-price span{font-size:14px;font-weight:500}
    [data-hm-lakas-page] .hm-lakas-actions{margin-top:auto;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    [data-hm-lakas-page] .hm-lakas-actions a{letter-spacing:0;text-transform:none;font:600 15px/1.25 "Segoe UI","Microsoft YaHei",sans-serif;min-height:44px;background:#225646;color:white;border-radius:5px;padding:8px 4px;text-align:center;scroll-margin-block:115px 92px}
    [data-hm-lakas-page] .hm-lakas-actions .hm-lakas-outline{color:#205544;background:#fff;border:1px solid #80a493}
    [data-hm-lakas-page] .hm-lakas-actions a:hover{background:#163f34;color:white}
    [data-hm-lakas-page] :is(button,a,input,select):focus-visible{outline:2px solid #996322;outline-offset:2px}
    @media(min-width:681px){
      [data-hm-lakas-page] .hm-lakas-toolbar{grid-template-columns:repeat(6,minmax(0,1fr));align-items:start}
      [data-hm-lakas-page] .hm-lakas-toolbar > label{grid-column:span 2}
      [data-hm-lakas-page] .hm-lakas-toolbar > :is(.hm-lakas-tabs,.hm-lakas-query,.hm-lakas-budget,.hm-lakas-sort-field,.hm-lakas-range-field,.hm-lakas-reset){grid-column:span 3}
      [data-hm-lakas-page] .hm-lakas-toolbar :is(.hm-lakas-tabs,.hm-lakas-reset){align-self:end}
      [data-hm-lakas-page] .hm-lakas-tabs{gap:4px}
      [data-hm-lakas-page] .hm-lakas-tabs button{flex:1;padding:0 3px;min-height:46px}
    }
    @media(min-width:1121px){
      [data-hm-lakas-page] .hm-lakas-toolbar{grid-template-columns:repeat(12,minmax(0,1fr))}
      [data-hm-lakas-page] .hm-lakas-toolbar > :is(.hm-lakas-tabs,.hm-lakas-budget){grid-column:span 4}
      [data-hm-lakas-page] .hm-lakas-toolbar > :is(.hm-lakas-query,.hm-lakas-reset){grid-column:span 2}
      [data-hm-lakas-page] .hm-lakas-quick{grid-column:2;grid-row:1/3}
    }
    @media(max-width:680px){
      [data-hm-lakas-page]{padding:18px 0 110px}
      [data-hm-lakas-page] .hm-lakas-hero h1{font-size:27px}
      [data-hm-lakas-page] .hm-lakas-toolbar{grid-template-columns:repeat(2,minmax(0,1fr));padding:12px;gap:12px 8px}
      [data-hm-lakas-page] .hm-lakas-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
      [data-hm-lakas-page] .hm-lakas-tabs button{font-size:13px;padding:0 2px}
      [data-hm-lakas-page] .hm-lakas-toolbar :is(.hm-lakas-sort-field,.hm-lakas-range-field,.hm-lakas-reset){grid-column:1/-1}
      [data-hm-lakas-page] .hm-offer-tools{padding:10px 13px;gap:4px;margin-bottom:12px}
      [data-hm-lakas-page] .hm-lakas-body{padding:12px}
      [data-hm-lakas-page] .hm-lakas-badge{left:10px;top:10px}
      [data-hm-lakas-page] .hm-lakas-status{right:10px;top:10px}
      [data-hm-lakas-page] :is(.hm-lakas-badge,.hm-lakas-status){font-size:13px;padding:4px 7px}
      [data-hm-lakas-page] .hm-sale-price{padding:9px 10px}
      [data-hm-lakas-page] .hm-sale-price div{gap:3px 9px}
    }
    @media(max-width:359px){
      [data-hm-lakas-page] .hm-lakas-tabs{grid-template-columns:1fr 1fr}
      [data-hm-lakas-page] .hm-lakas-actions a{font-size:14px}
    }
    html[data-harmat-language="zh-Hans"] .hm-lakas-page [data-language-protect] > span[lang="hu"],
    html:not([data-harmat-language="zh-Hans"]) .hm-lakas-page [data-language-protect] > span[lang="zh-Hans"],
    html[data-harmat-language="zh-Hans"] .hm-lakas-page :is(.hm-lakas-quick,.hm-lakas-resultbar,.hm-lakas-empty) span[lang="hu"],
    html:not([data-harmat-language="zh-Hans"]) .hm-lakas-page :is(.hm-lakas-quick,.hm-lakas-resultbar,.hm-lakas-empty) span[lang="zh-Hans"]{display:none}
    .hm-lakas-quick{display:flex;gap:8px}
    [data-hm-lakas-page] :is(.hm-lakas-quick,.hm-lakas-resultbar) button{
      margin:0;padding:8px 16px;min-height:42px;border:1px solid #b6c8c0;background:#fff;color:#19483b;border-radius:5px;
      font:600 15px/1.3 "Segoe UI","Microsoft YaHei",sans-serif;letter-spacing:0;text-transform:none;white-space:normal;cursor:pointer}
    [data-hm-lakas-page] .hm-lakas-quick button:is(:hover,[aria-pressed=true]){background:#19483b;color:#fff}
    [data-hm-lakas-page] .hm-lakas-resultbar{justify-content:space-between;color:#294a40;margin:0 0 12px}
    [data-hm-lakas-page] .hm-lakas-resultbar strong{min-width:auto;height:auto;background:none;color:#19483b;font-size:17px}
    [data-hm-lakas-page] .hm-lakas-resultbar button{display:none}
    [data-hm-lakas-page] .harmat-keyword-intro{margin:24px 0}
    @media(max-width:680px){
      .hm-lakas-quick{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:8px}
      [data-hm-lakas-page] .hm-lakas-quick button{padding:7px 2px;font-size:13px}
      [data-hm-lakas-page][data-filters-open="false"] .hm-lakas-toolbar > :not(.hm-lakas-tabs){display:none}
      [data-hm-lakas-page][data-filters-open="false"] .hm-lakas-toolbar{padding:0;border:none;background:none;box-shadow:none;margin-bottom:10px}
      [data-hm-lakas-page][data-filters-open] .hm-lakas-resultbar button{display:flex;gap:9px;align-items:center;font-size:14px}
      [data-hm-lakas-page] .hm-lakas-resultbar button::after{content:"";width:7px;height:7px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg) translateY(-2px)}
      [data-hm-lakas-page] .hm-lakas-resultbar button[aria-expanded=true]::after{transform:rotate(225deg)}
      [data-hm-lakas-page] .hm-lakas-hero{margin-bottom:12px;padding:0;border:0;background:none}
      [data-hm-lakas-page] .hm-lakas-hero p{display:none}
      [data-hm-lakas-page] .hm-lakas-actions{order:-1;margin:0 0 12px}
      [data-hm-lakas-page] :is(.hm-lakas-price,.hm-sale-price){order:-2;margin-bottom:10px}
      [data-hm-lakas-page] .hm-lakas-toolbar{scroll-margin-top:94px}
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .property_loop,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-section-wrap,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property > .elementor {
        border-radius:8px!important;
        overflow:hidden!important;
        background:#fff!important;
        border:1px solid rgba(168,118,45,.18)!important;
        box-shadow:0 18px 42px rgba(31,35,37,.08)!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property {
        background:transparent!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property img {
        width:100%!important;
        height:220px!important;
        object-fit:cover!important;
        display:block!important;
        transition:transform .35s ease!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property:hover img {
        transform:scale(1.035)!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-image,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-image .elementor-widget-container {
        margin:0!important;
        line-height:0!important;
        overflow:hidden!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-heading.elementor-absolute,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-heading[class*="elementor-absolute"] {
        top:14px!important;
        left:14px!important;
        right:auto!important;
        z-index:8!important;
        width:auto!important;
        max-width:calc(100% - 28px)!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-heading.elementor-absolute .elementor-heading-title,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-heading[class*="elementor-absolute"] .elementor-heading-title {
        min-height:32px!important;
        display:inline-flex!important;
        align-items:center!important;
        padding:0 12px!important;
        border-radius:999px!important;
        background:#253137!important;
        color:#fff!important;
        font-family:Montserrat,Arial,sans-serif!important;
        font-size:11px!important;
        font-weight:900!important;
        letter-spacing:.08em!important;
        line-height:1!important;
        text-transform:uppercase!important;
        box-shadow:0 12px 26px rgba(18,24,26,.18)!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .e-grid.e-con-full,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-container .e-grid {
        width:calc(100% - 36px)!important;
        margin:16px 18px 0!important;
        display:grid!important;
        grid-template-columns:repeat(3,minmax(0,1fr))!important;
        gap:0!important;
        border:1px solid rgba(168,118,45,.16)!important;
        border-radius:6px!important;
        overflow:hidden!important;
        background:#fffdf8!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .e-grid.e-con-full > *,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-container .e-grid > * {
        min-width:0!important;
        padding:12px!important;
        border-right:1px solid rgba(168,118,45,.13)!important;
        border-bottom:1px solid rgba(168,118,45,.13)!important;
        background:transparent!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .e-grid.e-con-full > *:nth-child(3n),
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-container .e-grid > *:nth-child(3n) {
        border-right:0!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property h6 {
        margin:0 0 5px!important;
        color:#a8762d!important;
        font-family:"Marcellus SC",Georgia,serif!important;
        font-size:11px!important;
        line-height:1.1!important;
        text-transform:uppercase!important;
        white-space:nowrap!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property p {
        margin:0!important;
        color:#253137!important;
        font-family:Montserrat,Arial,sans-serif!important;
        font-size:14px!important;
        font-weight:600!important;
        line-height:1.25!important;
        white-space:nowrap!important;
        overflow:hidden!important;
        text-overflow:ellipsis!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-button-wrapper,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .more-link-wrap,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .property-box-button {
        display:flex!important;
        justify-content:center!important;
        margin:18px 18px 22px!important;
    }
    body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-button,
    body.single-property .elementor-widget-loop-grid .e-loop-item.property a.elementor-button {
        min-height:42px!important;
        padding:0 24px!important;
        display:inline-flex!important;
        align-items:center!important;
        justify-content:center!important;
        border:0!important;
        border-radius:0!important;
        background:#a8762d!important;
        color:#fff!important;
        font-family:Montserrat,Arial,sans-serif!important;
        font-size:12px!important;
        font-weight:900!important;
        letter-spacing:.12em!important;
        text-transform:uppercase!important;
        box-shadow:none!important;
    }
    @media(max-width:680px){
      body.single-property .elementor-widget-loop-grid .e-loop-item.property img{height:238px!important}
      body.single-property .elementor-widget-loop-grid .e-loop-item.property .e-grid.e-con-full,
      body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-container .e-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}
      body.single-property .elementor-widget-loop-grid .e-loop-item.property .e-grid.e-con-full > *:nth-child(n),
      body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-container .e-grid > *:nth-child(n){border-right:1px solid rgba(168,118,45,.13)!important;border-bottom:1px solid rgba(168,118,45,.13)!important}
      body.single-property .elementor-widget-loop-grid .e-loop-item.property .e-grid.e-con-full > *:nth-child(2n),
      body.single-property .elementor-widget-loop-grid .e-loop-item.property .elementor-widget-container .e-grid > *:nth-child(2n){border-right:0!important}
    }
    ';
}

function harmat_lakas_redesign_js() {
    return '
    (function(){
      var page=document.querySelector("[data-hm-lakas-page]");
      if(!page) return;
      var cards=Array.prototype.slice.call(page.querySelectorAll("[data-card]"));
      var filters=page.querySelector("[data-hm-filter]");
      var count=page.querySelector("[data-count]");
      var empty=page.querySelector("[data-empty]");
      var grid=page.querySelector(".hm-lakas-grid");
      var lastSort=null;
      cards.forEach(function(card,index){card.dataset.originalOrder=String(index);});
      var quick=page.querySelector(".hm-lakas-quick");
      var more=page.querySelector("[data-more]");
      function defaults(){
        return {status:"current",query:"",building:"",floor:"",rooms:"",sqmMin:"",sqmMax:"",sqmActive:false,sort:"",budgetMin:"",budgetMax:"",budgetOpen:""};
      }
      var state=defaults();
      function expand(open){
        page.dataset.filtersOpen=String(open);
        more.setAttribute("aria-expanded",String(open));
      }
      more.addEventListener("click",function(){
        var open=page.dataset.filtersOpen!=="true";
        expand(open);
        syncUrl();
        if(open) filters.scrollIntoView({block:"start"});
      });
      quick.addEventListener("click",function(event){
        var button=event.target.closest("[data-max]");
        if(!button) return;
        var clear=button.getAttribute("aria-pressed")==="true";
        state.budgetMin=rangeField("budgetMin").value=clear?"":button.dataset.min;
        state.budgetMax=rangeField("budgetMax").value=clear?"":button.dataset.max;
        state.budgetOpen=state.budgetMin?"1":"";
        apply();
      });
      var budgetLanguage=null;
      var offers=page.querySelector("[data-offer-end]");
      var only=page.querySelector("[data-offers-only]");
      if(only) only.addEventListener("change",refreshOffers);
      function refreshOffers(){
        apply();
        document.dispatchEvent(new Event("harmat:search-offers"));
      }
      // Only public filter choices go in the URL. Keep the rest on this history entry.
      function finderSelection(){
        return {
          query:state.query, open:page.dataset.filtersOpen==="true",
          range:state.sqmActive?[state.sqmMin,state.sqmMax]:null,
          offerEnd:only&&only.checked?offers.dataset.offerEnd:null
        };
      }
      function restoreFinder(){
        var saved=history.state&&history.state.harmatFinder;
        if(!saved) return;
        if(only) only.checked=saved.offerEnd===offers.dataset.offerEnd;
        if(typeof saved.query==="string") state.query=rangeField("query").value=saved.query;
        if(Array.isArray(saved.range)&&saved.range.length===2){
          rangeField("sqmMin").value=saved.range[0];
          rangeField("sqmMax").value=saved.range[1];
          syncRangeState("sqmMin");
        }
        expand(saved.open===true);
      }
      var offerCopy={
        hu:{image:"Látványterv",only:"Csak a karácsonyi ajánlatok",sale:"Karácsonyi bruttó vételár",original:"Eredeti bruttó ár",terms:"A szűrés és a rendezés a kedvezményes árat követi. A foglalást 2026. december 31-ig kell véglegesíteni. Az érdeklődés nem foglalás."},
        zh:{image:"效果图",only:"只看圣诞特惠",sale:"圣诞特惠含税总价",original:"原含税价格",terms:"特惠房源按特惠价筛选和排序。须于 2026 年 12 月 31 日或之前完成认购。提交询价不等于认购。"}
      };
      var budgetCopy={
        hu:{sort:"Rendezés",recommended:"Ajánlott sorrend",ascending:"Ár szerint növekvő",descending:"Ár szerint csökkenő",
            title:"Teljes vételár (millió Ft)",min:"Min. ár (M Ft)",max:"Max. ár (M Ft)",error:"Az alsó határ nem lehet nagyobb a felsőnél.",minLabel:"Minimum vételár, millió forint",maxLabel:"Maximum vételár, millió forint"},
        zh:{sort:"排序",recommended:"推荐排序",ascending:"总价从低到高",descending:"总价从高到低",
            title:"房屋总价（百万福林）",min:"最低价（百万福林）",max:"最高价（百万福林）",error:"最低总价不能高于最高总价。",minLabel:"最低总价，单位百万福林",maxLabel:"最高总价，单位百万福林"}
      };
      function syncBudgetLanguage(){
        var next=document.documentElement.getAttribute("data-harmat-language")==="zh-Hans"?"zh":"hu";
        if(next===budgetLanguage) return;
        budgetLanguage=next;
        var copy=budgetCopy[next];
        page.querySelectorAll("[data-floor-zh]").forEach(function(node){
          if(!node.dataset.floorHu) node.dataset.floorHu=node.textContent;
          node.textContent=next==="zh"?node.dataset.floorZh:node.dataset.floorHu;
        });
        page.querySelectorAll("[data-offer-label]").forEach(function(node){
          node.textContent=offerCopy[next][node.dataset.offerLabel];
        });
        page.querySelectorAll("[data-budget-copy]").forEach(function(node){node.textContent=copy[node.dataset.budgetCopy];});
        syncMinimumLabel();
        filters.querySelector("[data-filter=budgetMax]").setAttribute("aria-label",copy.maxLabel);
      }
      function syncMinimumLabel(){
        var copy=budgetCopy[budgetLanguage];
        var label=state.budgetOpen?(budgetLanguage==="zh"?"高于（百万福林）":"E fölött (M Ft)"):copy.min;
        var node=filters.querySelector("[data-budget-copy=min]");
        if(node.textContent!==label) node.textContent=label;
        rangeField("budgetMin").setAttribute("aria-label",state.budgetOpen?label:copy.minLabel);
      }
      syncBudgetLanguage();
      new MutationObserver(syncBudgetLanguage).observe(document.documentElement,{attributes:true,attributeFilter:["data-harmat-language"]});
      function budgetValue(value){
        var number=Number(value);
        return value!==""&&Number.isFinite(number)&&number>=0?Math.round(number*1000000):null;
      }
      function numberValue(value){
        return parseInt(String(value||"").replace(/[^0-9]/g,""),10)||0;
      }
      function money(value){
        return new Intl.NumberFormat("hu-HU").format(numberValue(value));
      }
      function rangeField(name){
        return filters.querySelector("[data-filter="+name+"]");
      }
      function syncRangeFill(){
        var minField=rangeField("sqmMin");
        var maxField=rangeField("sqmMax");
        var fill=filters.querySelector("[data-range-fill]");
        if(!minField||!maxField||!fill) return;
        var low=numberValue(minField.min);
        var high=numberValue(minField.max);
        var span=Math.max(high-low,1);
        var minValue=numberValue(minField.value);
        var maxValue=numberValue(maxField.value);
        fill.style.left=Math.max(0,Math.min(100,((minValue-low)/span)*100))+"%";
        fill.style.right=Math.max(0,Math.min(100,(100-((maxValue-low)/span)*100)))+"%";
      }
      function syncRangeLabels(){
        var summary=filters.querySelector("[data-sqm-summary]");
        if(summary) summary.textContent=state.sqmActive?(money(state.sqmMin)+" - "+money(state.sqmMax)+" Ft/m²"):"Mind";
        filters.dataset.sqmActive=state.sqmActive?"1":"0";
        syncRangeFill();
      }
      function resetRange(){
        var minField=rangeField("sqmMin");
        var maxField=rangeField("sqmMax");
        if(minField) minField.value=minField.dataset.default||minField.min||"";
        if(maxField) maxField.value=maxField.dataset.default||maxField.max||"";
        state.sqmMin=minField?minField.value:"";
        state.sqmMax=maxField?maxField.value:"";
        state.sqmActive=false;
        syncRangeLabels();
      }
      function applyUrlState(){
        var params=new URLSearchParams(window.location.search||"");
        if(["all","current","reserved","sold"].includes(params.get("status"))) state.status=params.get("status");
        ["rooms","building","floor","sort","budgetMin","budgetMax"].forEach(function(key){
          var value=params.get(key), field=rangeField(key);
          if(value!==null && (field.options ? Array.from(field.options).some(function(o){return o.value===value;}) :
              /^\d{1,6}(?:\.\d{1,6})?$/.test(value))) state[key]=value;
          field.value=state[key];
        });
        if(params.get("budgetOpen")==="1"&&state.budgetMin&&Array.from(quick.children).some(function(button){
          return button.dataset.min===state.budgetMin&&button.dataset.max===state.budgetMax;
        })) state.budgetOpen="1";
        expand(false);
      }
      function syncUrl(){
        var url=new URL(location.href), initial=defaults();
        ["status","rooms","building","floor","sort","budgetMin","budgetMax","budgetOpen"].forEach(function(key){
          if(state[key]===initial[key]) url.searchParams.delete(key);
          else url.searchParams.set(key,state[key]);
        });
        var entry=Object.assign({},history.state);
        var selection=finderSelection();
        if(url.href===location.href&&JSON.stringify(entry.harmatFinder)===JSON.stringify(selection)) return;
        entry.harmatFinder=selection;
        try{history.replaceState(entry,"",url);}catch(e){}
      }
      function matchesQuery(card,q){
        if(!q) return true;
        q=q.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
        var rooms=q.match(/^([1-5])(?:\s*(?:szoba|szobas|rooms?|室|间))?$/);
        if(rooms) return card.dataset.rooms===rooms[1];
        if(/^(fsz|fs|foldszint|foldszinti|地面层|底层)$/.test(q)) return /^(fsz|foldszint)$/i.test(card.dataset.floor);
        var code=q.replace(/[^a-z0-9]/g,"");
        return !!code && (card.dataset.query||"").replace(/[^a-z0-9]/g,"").indexOf(code)!==-1;
      }
      function syncRangeState(changedName){
        var minField=rangeField("sqmMin");
        var maxField=rangeField("sqmMax");
        if(!minField||!maxField) return;
        var minValue=numberValue(minField.value);
        var maxValue=numberValue(maxField.value);
        if(minValue>maxValue){
          if(changedName==="sqmMin"){
            maxValue=minValue;
            maxField.value=String(maxValue);
          }else{
            minValue=maxValue;
            minField.value=String(minValue);
          }
        }
        state.sqmMin=String(minValue);
        state.sqmMax=String(maxValue);
        state.sqmActive=true;
        syncRangeLabels();
      }
      function cardSqm(card){
        return numberValue(card.dataset.sqmPrice);
      }
      function cardPrice(card){
        return numberValue(card.dataset.price);
      }
      function isPriceKnown(card){
        return card.dataset.priceHidden!=="1"&&cardSqm(card)>0;
      }
      function isTotalPriceKnown(card){
        return card.dataset.priceHidden!=="1"&&cardPrice(card)>0;
      }
      function sortCards(){
        // A text field can fire change on pointerdown. Moving the pressed link cancels the click.
        if(!grid || lastSort===state.sort) return;
        lastSort=state.sort;
        var sorted=cards.slice();
        sorted.sort(function(a,b){
          if(state.sort==="price-asc"||state.sort==="price-desc"){
            var ap=isTotalPriceKnown(a);
            var bp=isTotalPriceKnown(b);
            if(ap!==bp) return ap?-1:1;
            if(ap&&bp){
              var priceDelta=cardPrice(a)-cardPrice(b);
              if(priceDelta!==0) return state.sort==="price-asc"?priceDelta:-priceDelta;
            }
          }
          if(state.sort==="sqm-asc"||state.sort==="sqm-desc"){
            var ak=isPriceKnown(a);
            var bk=isPriceKnown(b);
            if(ak!==bk) return ak?-1:1;
            if(ak&&bk){
              var delta=cardSqm(a)-cardSqm(b);
              if(delta!==0) return state.sort==="sqm-asc"?delta:-delta;
            }
          }
          return numberValue(a.dataset.originalOrder)-numberValue(b.dataset.originalOrder);
        });
        sorted.forEach(function(card){grid.appendChild(card);});
      }
      function apply(){
        var visible=0;
        var minSqm=numberValue(state.sqmMin);
        var maxSqm=numberValue(state.sqmMax);
        var minBudget=budgetValue(state.budgetMin);
        var maxBudget=budgetValue(state.budgetMax);
        // Quick tiers exclude the lower bound. Custom minimum prices are inclusive.
        if(state.budgetOpen&&minBudget!==null) minBudget++;
        syncMinimumLabel();
        filters.querySelector("[data-budget-error]").hidden=!(minBudget!==null&&maxBudget!==null&&minBudget>maxBudget);
        cards.forEach(function(card){
          var sqm=cardSqm(card);
          var priceOk=true;
          if(state.sqmActive&&(minSqm||maxSqm)){
            priceOk=isPriceKnown(card)&&(!minSqm||sqm>=minSqm)&&(!maxSqm||sqm<=maxSqm);
          }
          var ok=(!only||!only.checked||card.querySelector(".hm-sale-price"))&&
            (state.status==="all"||card.dataset.status===state.status)&&
            matchesQuery(card,state.query)&&
            (!state.building||card.dataset.building===state.building)&&
            (!state.floor||card.dataset.floor===state.floor)&&
            (!state.rooms||card.dataset.rooms===state.rooms)&&
            priceOk&&((minBudget===null&&maxBudget===null)||(isTotalPriceKnown(card)&&
              (minBudget===null||cardPrice(card)>=minBudget)&&(maxBudget===null||cardPrice(card)<=maxBudget)));
          card.classList.toggle("is-hidden",!ok);
          if(ok) visible++;
        });
        sortCards();
        if(count) count.textContent=visible;
        if(empty) empty.classList.toggle("is-visible",visible===0);
        filters.querySelectorAll("[data-status]").forEach(function(btn){
          btn.classList.toggle("is-active",btn.dataset.status===state.status);
          btn.setAttribute("aria-pressed",String(btn.dataset.status===state.status));
        });
        var preset=false;
        quick.querySelectorAll("[data-max]").forEach(function(btn){
          var active=btn.dataset.max===state.budgetMax&&btn.dataset.min===state.budgetMin&&(!state.budgetMin||!!state.budgetOpen);
          btn.setAttribute("aria-pressed",String(active));
          preset=preset||active;
        });
        var selected=[state.query,state.building,state.floor,state.rooms,state.sqmActive,state.sort,
          !preset&&(state.budgetMin||state.budgetMax)].filter(Boolean).length;
        var total=more.querySelector("[data-filter-total]");
        total.textContent=selected?"("+selected+")":"";
        total.hidden=!selected;
        syncUrl();
        page.dispatchEvent(new Event("harmat:filtered"));
      }
      empty.querySelector("[data-clear-search]").addEventListener("click",function(){
        expand(false);
        filters.querySelector("[data-reset]").click();
        var first=grid.querySelector("[data-card]:not(.is-hidden) .hm-lakas-media");
        if(first) first.focus({preventScroll:true});
        page.querySelector(".hm-lakas-resultbar").scrollIntoView({block:"center"});
      });
      filters.addEventListener("click",function(e){
        var status=e.target.closest("[data-status]");
        if(status){state.status=status.dataset.status||"all";apply();return;}
        if(e.target.closest("[data-reset]")){
          if(only) only.checked=false;
          state=defaults();
          filters.querySelectorAll("[data-filter]").forEach(function(field){
            if(field.type==="range") return;
            field.value=state[field.dataset.filter];
          });
          resetRange();
          apply();
        }
      });
      function updateFilter(e){
        var field=e.target.closest("[data-filter]");
        if(!field) return;
        var key=field.dataset.filter;
        var value=(field.value||"").trim();
        if(key==="query") value=value.toLowerCase();
        if(state[key]===value) return;
        if(key==="budgetMin"||key==="budgetMax") state.budgetOpen="";
        if(key==="sqmMin"||key==="sqmMax") syncRangeState(key);
        else state[key]=value;
        apply();
      }
      filters.addEventListener("input",updateFilter);
      filters.addEventListener("change",updateFilter);
      function expireOffers(){
        if(!offers) return;
        var remaining=Number(offers.dataset.offerEnd)*1000-Date.now();
        clearTimeout(expireOffers.timer);
        if(remaining>0){
          expireOffers.timer=setTimeout(expireOffers,Math.min(remaining,2147483647));
          return;
        }
        cards.forEach(function(card){
          var promo=card.querySelector(".hm-sale-price");
          if(!promo) return;
          card.dataset.price=promo.dataset.regular;
          card.dataset.sqmPrice=promo.dataset.regularSqm;
          promo.remove();
        });
        var lo=rangeField("sqmMin"),hi=rangeField("sqmMax");
        [lo,hi].forEach(function(field){
          field.min=offers.dataset.regularMin;
          field.max=offers.dataset.regularMax;
        });
        lo.dataset.default=lo.min;
        hi.dataset.default=hi.max;
        offers.remove();
        only=offers=null;
        lastSort=null;
        if(state.sqmActive) syncRangeState("sqmMin"); else resetRange();
        refreshOffers();
      }
      window.addEventListener("pagehide",syncUrl);
      if(offers){
        window.addEventListener("pageshow",expireOffers);
        document.addEventListener("visibilitychange",expireOffers);
        expireOffers();
      }
      resetRange();
      applyUrlState();
      restoreFinder();
      apply();
    })();
    ';
}
