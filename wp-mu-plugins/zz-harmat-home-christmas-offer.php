<?php
/**
 * Plugin Name: Harmat Home Christmas Offer
 * Description: Time-limited 2026 A1 offer on the homepage and eligible property details. Inventory is read-only.
 * Version: 1.1.0
 */
defined('ABSPATH') || exit;

function harmat_hco_end(): int {
    return (new DateTimeImmutable('2027-01-01 00:00:00', new DateTimeZone('Europe/Budapest')))->getTimestamp();
}

function harmat_hco_active(int $timestamp): bool {
    $start = new DateTimeImmutable('2026-12-07 00:00:00', new DateTimeZone('Europe/Budapest'));
    return $timestamp >= $start->getTimestamp() && $timestamp < harmat_hco_end();
}

function harmat_hco_active_codes(): array {
    return array('A1-F-L2', 'A1-1-L2', 'A1-2-L2');
}

function harmat_hco_rows(?string $only = null): array {
    // Code-specific approved original and promotional gross totals, sales area x100 and gallery artwork.
    $new = '/2026/02/Harmat22_latvany-';
    $old = '/2018/12/eladolakas_';
    $plan = array(
        'A1-F-L2' => array(77940450, 70696831, 5245, $new.'13-1024x576.jpg', 'Nappali nagy ablakokkal és világos kanapéval'),
        'A1-1-L2' => array(70995750, 60228000, 5736, $new.'12-1024x576.jpg', 'A konyha és a nappali látványterve'),
        'A1-2-L2' => array(72143400, 60228000, 5736, $new.'14-1024x576.jpg', 'Hálószoba faburkolattal és nagy üvegajtóval'),
        'A2-F-L2' => array(74585700, 68185000, 5245, $old.'3d6.jpg', 'Nappali és étkező függőlámpákkal'),
        'A2-1-L2' => array(72143400, 60228000, 5736, $new.'15-1024x576.jpg', 'Hálószoba faburkolattal és teraszra néző üvegajtóval'),
        'A2-2-L2' => array(73290000, 60228000, 5736, $old.'3d8.jpg', 'Világos nappali és zöld árnyalatú konyha'),
    );
    $rows = array();
    foreach (harmat_hco_active_codes() as $code) {
        if ($only !== null && $only !== $code) continue;
        [$original, $offer, $area, $image, $alt] = $plan[$code];
        $post = get_page_by_path(strtolower($code), OBJECT, 'property');
        if (!($post instanceof WP_Post) || $post->post_type !== 'property'
            || $post->post_status !== 'publish' || $post->post_password !== '') continue;
        $data = harmat_sai_property_summary_data((int) $post->ID);
        $url = get_permalink($post->ID);
        if (($data['title'] ?? null) !== $code
            || $url !== 'https://harmat22.hu/property/'.strtolower($code).'/'
            || ($data['hide_price'] ?? null) !== false || ($data['price'] ?? null) !== $original
            || (int) round(100 * ($data['sales_area'] ?? 0)) !== $area || ($data['rooms'] ?? null) != 2
            || !in_array($data['status'] ?? null, array('current', 'reserved', 'sold'), true)) continue;
        $rows[$code] = array(
            'id' => (int) $post->ID, 'price' => $data['price'], 'offer' => $offer, 'area' => $data['sales_area'],
            'area_hundredths' => $area,
            'status' => $data['status'], 'url' => $url, 'alt' => $alt,
            'image' => 'https://harmat22.hu/wp-content/uploads'.$image,
        );
    }
    return $rows;
}

function harmat_hco_copy(string $hu, string $zh, string $en, string $class = ''): string {
    return '<span'.($class === '' ? '' : ' class="'.esc_attr($class).'"')
        .' data-hco-zh="'.esc_attr($zh).'" data-hco-en="'.esc_attr($en).'">'.esc_html($hu).'</span>';
}

function harmat_hco_money(int $value): string {
    return implode('&nbsp;', explode(' ', number_format($value, 0, ',', ' '))).'&nbsp;Ft';
}

function harmat_hco_unit_price(int $price, int $area_hundredths): int {
    return intdiv($price * 100 + intdiv($area_hundredths, 2), $area_hundredths);
}

function harmat_hco_area(array $row): string {
    $area = harmat_sai_format_area($row['area']);
    return harmat_hco_copy($area, '销售面积 '.number_format($row['area'], 2, '.', '').' 平方米', $area);
}

function harmat_hco_price_rows(array $row): string {
    $sale = $row['status'] === 'current';
    $area = $row['area_hundredths'];
    $labels = array(
        'original-total' => array('Eredeti bruttó vételár', '原含税总价', 'Original gross total'),
        'offer-total' => array('Karácsonyi bruttó vételár', '圣诞含税特惠总价', 'Christmas gross total'),
        'original-unit' => array('Eredeti bruttó négyzetméterár', '原含税单价', 'Original gross price per m²'),
        'offer-unit' => array('Karácsonyi bruttó négyzetméterár', '圣诞含税特惠单价', 'Christmas gross price per m²'),
    );
    $values = array(
        'original-total' => $row['price'],
        'offer-total' => $sale ? $row['offer'] : null,
        'original-unit' => harmat_hco_unit_price($row['price'], $area),
        'offer-unit' => $sale ? harmat_hco_unit_price($row['offer'], $area) : null,
    );
    $markup = '<dl class="hco-compare">';
    foreach ($values as $kind => $price) {
        if ($price === null) continue;
        $offer = strpos($kind, 'offer-') === 0;
        $unit = substr($kind, -4) === 'unit';
        $amount = harmat_hco_money($price).($unit ? '/m²' : '');
        $markup .= '<div class="hco-row" data-hco-price="'.esc_attr($kind).'"><dt>'
            .harmat_hco_copy(...$labels[$kind]).'</dt><dd'.($offer ? ' class="hco-offer"' : '').'>'
            .($sale && !$offer ? '<del>'.$amount.'</del>' : $amount).'</dd></div>';
    }
    return $markup.'</dl>';
}

function harmat_hco_terms(): string {
    $date = '<time datetime="2026-12-31">'.harmat_hco_copy('2026. december 31.', '2026年12月31日（含）', '31 December 2026').'</time>';
    return '<p class="hco-terms">'.harmat_hco_copy('A kedvezményhez a foglalást legkésőbb', '', 'To qualify, complete the reservation by')
        .' <strong>'.$date.'</strong> '.harmat_hco_copy('napján véglegesíteni kell.', '前完成认购，即可享受圣诞特惠。', 'inclusive.')
        .' '.harmat_hco_copy('Az érdeklődés elküldése önmagában nem minősül foglalásnak.',
            '仅提交询价不锁价。', 'Sending an inquiry does not count as a reservation.').'</p>';
}

function harmat_hco_markup(array $rows): string {
    $available = array_filter($rows, static function ($row) { return $row['status'] === 'current'; });
    if (!$available) return '';
    $min = min(array_column($available, 'offer'));
    $count = count($available);
    $heading = harmat_hco_copy('Karácsonyi lakásajánlat', '圣诞购房特惠', 'Christmas apartment offer');
    $lead = harmat_hco_copy('A1 épület · '.$count.' kiválasztott új építésű lakás Kőbányán',
        '布达佩斯第十区（Kőbánya）A1 栋 '.$count.' 套精选新房', 'Building A1 · '.$count.' selected new-build apartments in Kőbánya');
    $start = harmat_hco_copy('Bruttó', '含税总价', 'Gross from').' <strong>'.harmat_hco_money($min)
        .'</strong>'.harmat_hco_copy('-tól', '起', '');
    $markup = '<section id="harmat-christmas-offer" aria-labelledby="hco-title" data-language-protect="" lang="hu">'
        .'<div class="hco-intro"><h3 id="hco-title">'.$heading.'</h3><p>'.$lead.'</p><p class="hco-start">'.$start
        .'</p></div>'.harmat_hco_terms().'<div class="hco-grid">';
    foreach ($rows as $code => $row) {
        $status = array(
            'current' => array('Elérhető', '在售', 'Available'),
            'reserved' => array('Foglalva', '已预订', 'Reserved'),
            'sold' => array('Eladva', '已售出', 'Sold'),
        )[$row['status']];
        $floor = array(
            'F' => array('Földszint', '地面层', 'Ground floor'),
            '1' => array('1. emelet', '地面以上第 1 层', '1st floor'),
            '2' => array('2. emelet', '地面以上第 2 层', '2nd floor'),
        )[explode('-', $code)[1]];
        $sale = $row['status'] === 'current';
        $markup .= '<article class="hco-card" data-unit="'.esc_attr($code).'" data-status="'.esc_attr($row['status']).'">'
            .'<figure><img src="'.esc_url($row['image']).'" width="640" height="360" alt="'.esc_attr($row['alt'])
            .'" loading="lazy" decoding="async"><figcaption>'.harmat_hco_copy('Belső látványterv · illusztráció',
                '室内效果图 · 仅供参考', 'Interior rendering · illustration').'</figcaption></figure>'
            .'<div class="hco-card-content"><div class="hco-row"><h4>'.esc_html($code).'</h4>'
            .harmat_hco_copy($status[0], $status[1], $status[2], 'hco-status').'</div><p class="hco-facts">'
            .harmat_hco_copy(...$floor).' · '.harmat_hco_copy('2 szoba', '一室一厅', '2 rooms').' · '
            .harmat_hco_area($row).'</p>'.harmat_hco_price_rows($row);
        if ($sale) {
            $markup .= '<p class="hco-saving">'.harmat_hco_copy('Megtakarítás:', '节省：', 'Save:')
                .' '.harmat_hco_money($row['price'] - $row['offer']).'</p>';
        }
        $markup .= '<a class="hco-detail" href="'.esc_url($row['url']).'">'
            .harmat_hco_copy('Lakás adatlapja', '查看房源详情', 'Apartment details')
            .'<span aria-hidden="true">→</span></a></div></article>';
    }
    return $markup.'</div></section>';
}

function harmat_hco_detail(string $html, string $code, array $row): string {
    if ($row['status'] !== 'current' || !in_array($code, harmat_hco_active_codes(), true)
        || substr_count($html, '</head>') !== 1 || strpos($html, 'id="harmat-christmas-detail"') !== false) return $html;
    $start = '<dl class="harmat-property-hero-grid">';
    $end = '</dl><div class="harmat-property-hero-actions">';
    $hero = '<section class="harmat-property-hero harmat-property-hero-current"';
    if (substr_count($html, $start) !== 1 || substr_count($html, $hero) !== 1) return $html;
    $pos = strpos($html, $start);
    $end_pos = strpos($html, $end, $pos);
    $hero_pos = strpos($html, $hero);
    if ($end_pos === false || $hero_pos >= $pos
        || !str_contains(substr($html, $hero_pos, $pos - $hero_pos), '<h1>'.esc_html($code).'</h1>')) return $html;

    // Keep the native figures intact and hide their duplicate presentation only while the offer is visible.
    $legacy = $code === 'A1-F-L2';
    $native_area = $legacy ? 4946 : $row['area_hundredths'];
    $native_unit = harmat_hco_unit_price($row['price'], $native_area);
    $facts = substr($html, $pos, $end_pos - $pos);
    $cell = static function ($class, $label, $value) {
        return '<div class="'.$class.'"><dt>'.$label.'</dt><dd>'.esc_html($value).'</dd></div>';
    };
    $money = static fn($price) => number_format($price, 0, ',', ' ').' Ft';
    $old_cells = array(
        $cell('highlight', 'Árinformáció', $money($row['price'])),
        $cell('', 'Egységár', $money($native_unit).' / m²'),
    );
    if ($legacy) $old_cells[] = $cell('', 'Eladási terület', harmat_sai_format_area($native_area / 100));
    foreach ($old_cells as $old) {
        if (substr_count($facts, $old) !== 1) return $html;
        $facts = str_replace($old, str_replace('<div ', '<div data-hco-native-price ', $old), $facts);
    }

    $section = '<section id="harmat-christmas-detail" class="hco-detail-wrap" data-language-protect="" lang="hu" aria-labelledby="hco-detail-title">'
        .'<h2 id="hco-detail-title">'.harmat_hco_copy('Karácsonyi lakásajánlat', '圣诞购房特惠', 'Christmas apartment offer').'</h2>'
        .'<p class="hco-area-basis">'.harmat_hco_copy('Négyzetméterár az értékesítési terület alapján:',
            '单价按销售面积计算：', 'Unit prices based on sales area:').' '.harmat_hco_area($row).'</p>'
        .harmat_hco_price_rows($row);
    if ($legacy) {
        $section .= '<p class="hco-legacy">'.harmat_hco_copy('Eredeti ár a 49,46 m²-es belső alapterületre vetítve:',
            '原价按室内面积 49.46 平方米折算：', 'Original rate using 49.46 m² of internal area:')
            .' '.harmat_hco_money($native_unit).'/m²</p>';
    }
    $section .= harmat_hco_terms().'</section>';
    $updated = substr_replace($html, $section.$facts, $pos, $end_pos - $pos);
    return str_replace('</head>', harmat_hco_resources().'</head>', $updated);
}

function harmat_hco_resources(): string {
    $asset = esc_url(content_url('/mu-plugins/harmat-home-christmas-offer/garland.webp'));
    $end = harmat_hco_end() * 1000;
    return '<style id="hco-style">#harmat-christmas-offer .hco-intro::before{background-image:url("'.$asset.'")}'
        . <<<'HCO'
#harmat-christmas-offer{margin:0 0 32px;color:#143b34;scroll-margin-top:94px}
#harmat-christmas-offer .hco-intro{position:relative;isolation:isolate;display:grid;align-content:center;min-height:204px;padding:26px 20%;background:#f6f0e5;border-block:1px solid #d5c3a6;text-align:center}
#harmat-christmas-offer .hco-intro::before{content:"";position:absolute;z-index:-1;inset:0 0 auto;height:118px;background-repeat:no-repeat;background-position:center top;background-size:100% auto;opacity:.66;filter:saturate(.67);mask-image:linear-gradient(#000 12%,transparent);pointer-events:none}
#harmat-home-family #harmat-christmas-offer h3{margin:0;font-size:37px;line-height:1.13}
#harmat-christmas-offer p{margin:0}
#harmat-christmas-offer .hco-intro p{margin:8px 0 0}
#harmat-christmas-offer .hco-start{color:#7d272a}
#harmat-christmas-offer .hco-start strong{font-size:30px;font-variant-numeric:tabular-nums}
#harmat-christmas-offer .hco-terms{padding:10px 14px;border-inline-start:3px solid #a47737;margin:0 0 18px;font-size:14px;line-height:1.5;color:#543c19;background:#f7edda}
#harmat-christmas-offer .hco-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
#harmat-christmas-offer .hco-card{display:flex;flex-direction:column;min-width:0;background:#fff;border:1px solid #d7dfd8;border-radius:8px}
#harmat-christmas-offer figure{margin:0}
#harmat-christmas-offer figure img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:7px 7px 0 0;background:#f7f8f5}
#harmat-home-family #harmat-christmas-offer figcaption{padding:5px 16px;border-bottom:1px solid #d7dfd8;background:none;color:#4b5e58;font-size:12px}
#harmat-christmas-offer .hco-card-content{flex:1;display:flex;flex-direction:column;gap:8px;padding:14px 16px}
#harmat-christmas-offer .hco-row{display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;justify-content:space-between}
#harmat-christmas-offer h4{margin:0;padding:0;color:#143b34;font-size:21px;line-height:1.25}
#harmat-christmas-offer .hco-status{display:inline-flex;align-items:center;gap:6px;color:#745118;font-size:13px;font-weight:650}
#harmat-christmas-offer [data-status=current] .hco-status{color:#236043}
#harmat-christmas-offer .hco-status::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
#harmat-christmas-offer .hco-facts,#harmat-christmas-offer dt,#harmat-christmas-offer del{color:#4b5e58;font-size:14px}
#harmat-christmas-offer dl{display:grid;gap:3px;margin:0;font-variant-numeric:tabular-nums}
#harmat-christmas-offer dd{margin:0;white-space:nowrap}
#harmat-christmas-offer .hco-offer{font-size:21px;font-weight:750}
#harmat-christmas-offer .hco-saving{color:#745118;font-size:14px}
#harmat-christmas-offer .hco-detail{display:flex;justify-content:space-between;align-items:center;min-height:44px;margin-top:auto;border-top:1px solid #d7dfd8;color:#143b34;font-weight:650;text-decoration:underline;text-underline-offset:3px}
#harmat-christmas-offer [data-hco-price$="-unit"] dd{font-size:15px}
#harmat-christmas-offer [data-hco-price="original-unit"]{padding-top:7px;border-top:1px solid #d7dfd8}
#harmat-christmas-detail{margin:0 0 16px;padding:14px 16px;background:#fff;border:1px solid #e3d8c6;border-radius:6px;color:#143b34}
#harmat-christmas-detail + .harmat-property-hero-grid > [data-hco-native-price]{display:none}
#harmat-christmas-detail h2{margin:0 0 7px;padding:0;font-size:23px;line-height:1.2;color:#143b34}
#harmat-christmas-detail .hco-area-basis,#harmat-christmas-detail .hco-legacy{margin:0 0 10px;color:#4b5e58;font-size:13px;line-height:1.5}
#harmat-christmas-detail dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 20px;margin:0 0 10px}
#harmat-christmas-detail .hco-row{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:2px 8px;min-width:0;padding:7px 0;border-bottom:1px solid #e1e6e1}
#harmat-christmas-detail dt{color:#4b5e58;font-size:14px}
#harmat-christmas-detail dd{margin:0;color:#41544b;font-variant-numeric:tabular-nums;white-space:nowrap}
#harmat-christmas-detail .hco-offer{color:#143b34;font-weight:750}
#harmat-christmas-detail .hco-terms{margin:0;padding:8px 10px;background:#f7edda;border-inline-start:3px solid #a47737;font-size:14px;line-height:1.5;color:#543c19}
@media(max-width:860px){#harmat-christmas-offer .hco-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){#harmat-christmas-detail dl{grid-template-columns:minmax(0,1fr)}}
@media(max-width:580px){
 #harmat-christmas-offer .hco-grid{grid-template-columns:minmax(0,1fr);gap:12px}
 #harmat-christmas-offer .hco-intro{min-height:182px;padding:25px 12% 18px}
 #harmat-christmas-offer .hco-intro::before{height:78px}
 #harmat-home-family #harmat-christmas-offer h3{font-size:25px}
 #harmat-christmas-offer .hco-start strong{font-size:21px}
 #harmat-christmas-offer .hco-offer{font-size:19px}
}
</style>
HCO
        .'<script id="hco-script">(()=>{const end='.$end.';'
        . <<<'HCO'
function bind(){
 const section=document.getElementById("harmat-christmas-offer")||document.getElementById("harmat-christmas-detail");if(!section)return;
 const labels=[...section.querySelectorAll("[data-hco-zh]")].map(el=>[el,el.textContent]);
 const html=document.documentElement;
 let applied;
 const sync=()=>{
   if(Date.now()>=end){section.remove();observer.disconnect();return}
   const lang=(html.getAttribute("data-harmat-language")||html.lang||"hu").toLowerCase();
   const key=lang.startsWith("zh")?"zh":lang.startsWith("en")?"en":"hu";
   // The public language observer also reacts to our text changes.
   if(key===applied)return;
   applied=key;
   section.lang=key==="zh"?"zh-Hans":key;
   labels.forEach(([el,hu])=>{el.textContent=key==="hu"?hu:el.getAttribute("data-hco-"+key)});
 };
 const observer=new MutationObserver(sync);
 observer.observe(html,{attributes:true,attributeFilter:["data-harmat-language","lang"]});
 sync();window.addEventListener("pageshow",sync);document.addEventListener("visibilitychange",sync);
 const expires=Math.max(0,end-Date.now());
 if(expires<2147483647)setTimeout(sync,expires);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind,{once:true});else bind();
})();</script>
HCO;
}

function harmat_hco_inject(string $html, array $rows): string {
    $anchor = '<div class="hhf-apartment-grid" id="hhf-apartment-grid">';
    $promo = harmat_hco_markup($rows);
    if ($promo === '' || substr_count($html, $anchor) !== 1 || substr_count($html, '</head>') !== 1
        || strpos($html, 'id="harmat-home-family"') === false || strpos($html, 'id="harmat-christmas-offer"') !== false) return $html;
    return str_replace(array('</head>', $anchor), array(harmat_hco_resources().'</head>', $promo.$anchor), $html);
}

function harmat_hco_boot(): void {
    if (!harmat_hco_active(time()) || !function_exists('harmat_sai_property_summary_data')) return;
    $home = function_exists('harmat_home_family_context') && harmat_home_family_context();
    $code = null;
    if ($home) {
        if (!is_readable(__DIR__.'/harmat-home-christmas-offer/garland.webp')) return;
    } elseif (is_singular('property') && function_exists('harmat_internal_language_scope') && harmat_internal_language_scope()) {
        $post = get_queried_object();
        $code = strtoupper($post->post_name);
        if (!in_array($code, harmat_hco_active_codes(), true)) return;
    } else {
        return;
    }
    $rows = harmat_hco_rows($code);
    if (!$rows || ($code !== null && (!isset($rows[$code]) || $rows[$code]['status'] !== 'current'
        || $rows[$code]['id'] !== get_queried_object_id()))) return;
    // Avoid serving stale stock or a discount after midnight on pages with a promotion.
    if (!defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE', true);
    nocache_headers();
    add_action('template_redirect', 'nocache_headers', 999999);
    $intact = true;
    ob_start(static function ($html, $phase) use (&$intact, $rows, $code) {
        if (!($phase & PHP_OUTPUT_HANDLER_FINAL) || ($phase & (PHP_OUTPUT_HANDLER_CLEAN | PHP_OUTPUT_HANDLER_FLUSH))) {
            $intact = false;
        }
        if (!$intact) return $html;
        return $code === null ? harmat_hco_inject($html, $rows) : harmat_hco_detail($html, $code, $rows[$code]);
    });
}
add_action('template_redirect', 'harmat_hco_boot', -4100);
