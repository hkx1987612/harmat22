<?php
/**
 * Plugin Name: Harmat Home Christmas Offer
 * Description: Time-limited 2026 A1 offer on the homepage and eligible property details. Inventory is read-only.
 * Version: 1.3.3
 */
defined('ABSPATH') || exit;

const HARMAT_HCO_BALCONY_UNITS = array('A1-1-L2', 'A1-2-L2');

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
            'interior_hundredths' => (int) round(100 * ($data['area'] ?? 0)),
            'outdoor_hundredths' => (int) round(100 * ($data['outdoor'] ?? 0)),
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

function harmat_hco_price_rows(array $row, bool $reference = false): string {
    $compare = $row['status'] === 'current' || ($reference && $row['status'] === 'reserved');
    $area = $row['area_hundredths'];
    $labels = array(
        'original-total' => array('Eredeti bruttó vételár', '原含税总价', 'Original gross total'),
        'offer-total' => array('Karácsonyi bruttó vételár', '圣诞含税特惠总价', 'Christmas gross total'),
        'original-unit' => array('Eredeti bruttó négyzetméterár', '原含税单价', 'Original gross price per m²'),
        'offer-unit' => array('Karácsonyi bruttó négyzetméterár', '圣诞含税特惠单价', 'Christmas gross price per m²'),
    );
    $values = array(
        'original-total' => $row['price'],
        'offer-total' => $compare ? $row['offer'] : null,
        'original-unit' => harmat_hco_unit_price($row['price'], $area),
        'offer-unit' => $compare ? harmat_hco_unit_price($row['offer'], $area) : null,
    );
    $markup = '<dl class="hco-compare">';
    foreach ($values as $kind => $price) {
        if ($price === null) continue;
        $offer = strpos($kind, 'offer-') === 0;
        $unit = substr($kind, -4) === 'unit';
        $amount = harmat_hco_money($price).($unit ? '/m²' : '');
        $markup .= '<div class="hco-row" data-hco-price="'.esc_attr($kind).'"><dt>'
            .harmat_hco_copy(...$labels[$kind]).'</dt><dd'.($offer ? ' class="'.($reference ? 'hco-reference-price' : 'hco-offer').'"' : '').'>'
            .($compare && !$offer ? '<del>'.$amount.'</del>' : $amount).'</dd></div>';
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

function harmat_hco_featured_codes(array $rows): array {
    $codes = HARMAT_HCO_BALCONY_UNITS;
    foreach ($codes as $code) {
        $row = $rows[$code] ?? array();
        if (($row['status'] ?? '') !== 'current' || ($row['offer'] ?? 0) !== 60228000
            || ($row['area_hundredths'] ?? 0) !== 5736 || ($row['interior_hundredths'] ?? 0) !== 4946
            || ($row['outdoor_hundredths'] ?? 0) !== 1581) return array();
    }
    if (($rows['A1-F-L2']['status'] ?? '') === 'current') $codes[] = 'A1-F-L2';
    return $codes;
}

function harmat_hco_floor(string $code, string $class = ''): string {
    [$hu, $zh, $en] = array(
        'F' => array('Földszint', '地面层', 'Ground floor'),
        '1' => array('1. emelet', '地面以上第 1 层', '1st floor'),
        '2' => array('2. emelet', '地面以上第 2 层', '2nd floor'),
    )[explode('-', $code)[1]];
    return harmat_hco_copy($hu, $zh, $en, $class);
}

function harmat_hco_start_price(int $min): string {
    return harmat_hco_copy('Bruttó', '含税总价', 'Gross from').' <span class="hco-from"><strong>'.harmat_hco_money($min)
        .'</strong>'.harmat_hco_copy('-tól', '起', '').'</span>';
}

function harmat_hco_featured_offer(array $rows, array $codes): string {
    $basis = harmat_hco_copy(
        "A1-1-L2 és A1-2-L2: két erkélyes lakás 1,1 millió Ft/m² alatt. A bruttó ár az 57,36 m²-es értékesítési terület alapján 1\u{00a0}050\u{00a0}000\u{00a0}Ft/m².",
        "A1-1-L2 和 A1-2-L2 每平方米含税价为 105\u{00a0}万福林，低于 110\u{00a0}万福林。每套的销售计价面积为 57.36\u{00a0}㎡。",
        'The two apartments with balconies, A1-1-L2 and A1-2-L2, are under HUF 1.1 million per m²: HUF 1,050,000 per m² including tax, based on a sales area of 57.36 m² each.'
    );
    $answer = harmat_hco_copy(
        "Mindkét lakásban egy nappali és egy hálószoba van. A belső alapterület 49,46\u{00a0}m², az erkély 15,81\u{00a0}m².",
        "两套都是一室一厅，室内面积各 49.46\u{00a0}㎡，另有 15.81\u{00a0}㎡阳台。",
        'Both apartments have one bedroom and a separate living room, with 49.46 m² of indoor space and a 15.81 m² balcony each.'
    );
    $ground = '';
    if (in_array('A1-F-L2', $codes, true)) {
        $row = $rows['A1-F-L2'];
        $rate = harmat_hco_unit_price($row['offer'], $row['area_hundredths']);
        $ground = '<span class="qa-ground">'.harmat_hco_copy(
            'A1-F-L2: földszinti lakás, '.harmat_sai_format_area($row['area']).' értékesítési területtel. Bruttó négyzetméterár: ',
            '首层 A1-F-L2 的销售计价面积为 '.number_format($row['area'], 2, '.', '')."\u{00a0}㎡，含税单价为 ",
            'A1-F-L2: ground floor, '.number_format($row['area'], 2, '.', '').' m² sales area. Gross price: '
        ).'<span class="qa-rate">'.harmat_hco_money($rate).'/m²</span>'.harmat_hco_copy('.', '。', '.').'</span>';
    }
    $date = harmat_hco_copy('2026. december 31.', '2026年12月31日（含）', '31 December 2026');
    $terms = harmat_hco_copy('A karácsonyi árhoz a foglalást legkésőbb', '圣诞特惠截止：', 'To qualify, complete the reservation by')
        .' <strong><time datetime="2026-12-31">'.$date.'</time></strong> '
        .harmat_hco_copy('napján véglegesíteni kell. Az érdeklődés elküldése önmagában nem minősül foglalásnak.',
            '须在当天或之前完成认购，提交询价不算认购。',
            'inclusive. Sending an inquiry does not count as a reservation.');
    $markup = '<div id="hco-question-answer"><p class="qa-answer">'.$basis.' '.$answer.$ground.'</p>'
        .'<p class="hco-terms">'.$terms.'</p><div class="qa-plans" data-count="'.count($codes).'">';
    foreach ($codes as $code) {
        $details = harmat_hco_copy($code.' adatlapja', '查看 '.$code.' 详情', 'View '.$code.' details');
        $markup .= '<a class="qa-details" href="'.esc_url($rows[$code]['url']).'" data-plan="'.esc_attr($code).'"'
            .harmat_hco_click_attr($code).'><span class="qa-unit">'.$details.harmat_hco_floor($code, 'qa-floor').'</span>'
            .'<strong class="qa-price">'.harmat_hco_money($rows[$code]['offer']).'</strong><span aria-hidden="true">→</span></a>';
    }
    return $markup.'</div></div>';
}

function harmat_hco_qa_styles(): string {
    return <<<'CSS'
<style id="hco-qa-style">
#harmat-home-family #hco-jump{display:flex;align-items:center;justify-content:center;gap:14px;min-height:46px;padding:9px 14px;background:#143b34;color:#fff;font-size:15px;line-height:1.4;text-align:center;text-decoration:none}
#hco-jump>span:first-child{display:flex;align-items:baseline;justify-content:center;flex-wrap:wrap;gap:2px 14px}
#hco-jump strong{font-weight:700;color:#ffdfa3;font-variant-numeric:tabular-nums}
#hco-jump [aria-hidden]{font-size:19px;color:#ffdfa3}
#hco-jump:hover strong,#hco-question-answer .qa-details:hover .qa-unit>span:first-child{text-decoration:underline;text-underline-offset:3px}
#harmat-christmas-offer #hco-question-answer{padding:16px 0}
#harmat-home-family #harmat-christmas-offer .hco-featured #hco-title{font-size:31px;line-height:1.24;text-wrap:balance}
#harmat-christmas-offer .hco-from,#hco-jump .hco-from{display:inline-block;white-space:nowrap}
#harmat-christmas-offer .hco-featured .hco-from strong{display:inline}
#harmat-christmas-offer:lang(zh) .hco-from strong,#hco-jump:lang(zh) .hco-from strong{margin-inline-end:4px}
#hco-question-answer .qa-rate{white-space:nowrap}
#hco-question-answer .qa-ground{display:block;margin-top:6px}
#harmat-christmas-offer .hco-intro .hco-kicker{margin:0 0 6px;font-size:14px;font-weight:650}
#harmat-christmas-offer .qa-answer{color:#40574e;margin-bottom:12px;text-wrap:pretty}
#harmat-christmas-offer #hco-question-answer .hco-terms{margin-bottom:12px}
#hco-question-answer .qa-plans{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
#hco-question-answer .qa-plans[data-count="2"]{grid-template-columns:repeat(2,minmax(0,1fr))}
#hco-question-answer .qa-details{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:8px;padding:10px 14px;min-height:48px;color:#143b34;border:1px solid #b2c7ba;border-radius:6px;background:#f2f7f4;font-size:16px;line-height:1.35;font-weight:650;text-decoration:none}
#hco-question-answer .qa-unit{display:grid;gap:2px}
#hco-question-answer .qa-price{font-variant-numeric:tabular-nums;color:#7d272a}
#hco-question-answer .qa-floor{color:#405c51;font-size:14px;font-weight:500}
#hco-question-answer [aria-hidden]{font-size:20px}
#hco-question-answer a:focus-visible,#hco-jump:focus-visible{outline:3px solid #c49040;outline-offset:-3px}
@media(max-width:1120px){
 #hco-question-answer .qa-plans[data-count]{grid-template-columns:1fr;gap:8px}
}
@media(max-width:760px){
 #harmat-home-family #hco-jump{gap:6px;padding:8px 12px;font-size:14px}
 #harmat-home-family #harmat-christmas-offer .hco-featured #hco-title{font-size:23px}
 #harmat-home-family #harmat-christmas-offer:lang(zh) .hco-featured #hco-title{font-size:21px}
 #hco-question-answer .qa-details{gap:6px;padding:9px;font-size:14px}
 #hco-question-answer .qa-floor{font-size:13px}
 #hco-question-answer [aria-hidden]{font-size:16px}
}
@media(max-width:380px){
 #harmat-home-family #harmat-christmas-offer:lang(zh) .hco-featured #hco-title{font-size:18px}
 #harmat-home-family #harmat-christmas-offer .hco-featured #hco-title{font-size:20px}
 #hco-question-answer .qa-details{padding:8px;font-size:13px}
 #hco-question-answer [aria-hidden]{display:none}
}
</style>
CSS;
}

function harmat_hco_all_reserved(array $rows): bool {
    $codes = harmat_hco_active_codes();
    if (count($rows) !== count($codes)) return false;
    foreach ($codes as $code) {
        if (($rows[$code]['status'] ?? '') !== 'reserved') return false;
    }
    return true;
}

// Never infer a reservation from a missing, hidden or sold listing.
function harmat_hco_single_available(array $rows): string {
    $codes = harmat_hco_active_codes();
    if (count($codes) !== 3 || count($rows) !== 3) return '';
    $available = '';
    foreach ($codes as $code) {
        $status = $rows[$code]['status'] ?? '';
        if ($status === 'reserved') continue;
        if ($status !== 'current' || $available !== '') return '';
        $available = $code;
    }
    return $available;
}

function harmat_hco_markup(array $rows): string {
    $available = array_filter($rows, static function ($row) { return $row['status'] === 'current'; });
    $reference = harmat_hco_all_reserved($rows);
    if (!$available && !$reference) return '';
    $heading = harmat_hco_copy('Karácsonyi lakásajánlat', '圣诞购房特惠', 'Christmas apartment offer');
    $featured = harmat_hco_featured_codes($rows);
    $single = harmat_hco_single_available($rows);
    $count = count($available);
    $start = $available ? '<p class="hco-start">'.harmat_hco_start_price(min(array_column($available, 'offer'))).'</p>' : '';
    if ($reference) {
        $title = harmat_hco_copy('Mindhárom lakás foglalt', '三套特惠房源均已预订', 'All three apartments are reserved');
        $notice = '<p class="hco-terms"><strong>'.harmat_hco_copy('Fontos:', '特别说明：', 'Please note:').'</strong> '
            .harmat_hco_copy('A feltüntetett kedvezményes árak tájékoztató jellegűek. Ezekre a lakásokra már nem fogadunk új foglalást.',
                '以下特惠价仅供参考，这三套房源不再接受认购。',
                'The promotional prices below are for reference only. These apartments are no longer available to reserve.').'</p>';
    } elseif ($single !== '') {
        $title = harmat_hco_copy('1 lakás elérhető, 2 már foglalt', '1 套可售，2 套已预订', '1 apartment available, 2 reserved');
        $start = '<p class="hco-start">'.esc_html($single).' · '.harmat_hco_copy('Bruttó vételár', '含税总价', 'Gross price')
            .' <strong class="hco-from">'.harmat_hco_money($rows[$single]['offer']).'</strong></p>';
        $notice = harmat_hco_terms();
    } elseif ($featured) {
        $title = harmat_hco_copy($count.' új építésű lakás Kőbányán', '布达佩斯第十区 '.$count.' 套特惠新房',
            $count.' new apartments in Budapest District X');
        $notice = harmat_hco_featured_offer($rows, $featured);
    } else {
        $lead = harmat_hco_copy('A1 épület · '.$count.' kiválasztott új építésű lakás Kőbányán',
            '布达佩斯第十区（Kőbánya）A1 栋 '.$count.' 套精选新房', 'Building A1 · '.$count.' selected new-build apartments in Kőbánya');
        $notice = harmat_hco_terms();
    }
    if ($reference || $featured || $single !== '') {
        $intro = '<div class="hco-intro hco-featured"><p class="hco-kicker">'.$heading.'</p>'
            .'<h3 id="hco-title">'.$title.'</h3>'.$start.'</div>';
    } else {
        $intro = '<div class="hco-intro"><h3 id="hco-title">'.$heading.'</h3><p>'.$lead.'</p>'.$start.'</div>';
    }
    $markup = '<section id="harmat-christmas-offer" aria-labelledby="hco-title" data-language-protect="" lang="hu"'
        .($single !== '' ? ' data-hco-single' : '')
        .($reference ? ' data-hco-reference' : ' data-hco-click-endpoint="'.esc_url(rest_url('harmat-christmas/v1/click')).'"').'>'
        .$intro.$notice.'<div class="hco-grid">';
    // Keep the advertised pair together ahead of the separately priced ground floor.
    if ($featured) $rows = array_replace(array_fill_keys($featured, null), $rows);
    foreach ($rows as $code => $row) {
        $status = array(
            'current' => array('Elérhető', '可售', 'Available'),
            'reserved' => array('Foglalva', '已预订', 'Reserved'),
            'sold' => array('Eladva', '已售出', 'Sold'),
        )[$row['status']];
        $sale = $row['status'] === 'current';
        $markup .= '<article class="hco-card" data-unit="'.esc_attr($code).'" data-status="'.esc_attr($row['status']).'">'
            .'<figure><img src="'.esc_url($row['image']).'" width="640" height="360" alt="'.esc_attr($row['alt'])
            .'" loading="lazy" decoding="async"><figcaption>'.harmat_hco_copy('Belső látványterv · illusztráció',
                '室内效果图 · 仅供参考', 'Interior rendering · illustration').'</figcaption></figure>'
            .'<div class="hco-card-content"><div class="hco-row"><h4>'.esc_html($code).'</h4>'
            .harmat_hco_copy($status[0], $status[1], $status[2], 'hco-status').'</div><p class="hco-facts">'
            .harmat_hco_floor($code).' · '.harmat_hco_copy('2 szoba', '一室一厅', '2 rooms').' · '
            .harmat_hco_area($row).'</p>'.harmat_hco_price_rows($row, $reference || ($single !== '' && !$sale));
        if ($sale) {
            $markup .= '<p class="hco-saving">'.harmat_hco_copy('Megtakarítás:', '节省：', 'Save:')
                .' '.harmat_hco_money($row['price'] - $row['offer']).'</p>';
        } elseif ($single !== '') {
            $markup .= '<p class="hco-note">'.harmat_hco_copy('Tájékoztató árak. Új foglalást nem fogadunk.',
                '特惠价仅供参考，不再接受认购。', 'Prices for reference only. No new reservations.').'</p>';
        }
        $markup .= '<a class="hco-detail" href="'.esc_url($row['url']).'"'.($sale ? harmat_hco_click_attr($code) : '').'>'
            .harmat_hco_copy('Lakás adatlapja', '查看房源详情', 'Apartment details')
            .'<span aria-hidden="true">→</span></a></div></article>';
    }
    return $markup.'</div></section>';
}

function harmat_hco_click_attr(string $code): string {
    return in_array($code, harmat_hco_active_codes(), true) ? ' data-hco-click="'.esc_attr($code).'"' : '';
}

function harmat_hco_click_key(string $day, string $code): string {
    return 'harmat_hco_click_'.$day.'_'.$code;
}

function harmat_hco_click_totals(string $day): array {
    global $wpdb;
    $totals = array();
    foreach (harmat_hco_active_codes() as $code) {
        $value = $wpdb->get_var($wpdb->prepare("SELECT option_value FROM {$wpdb->options} WHERE option_name = %s",
            harmat_hco_click_key($day, $code)));
        // Earlier counters excluded the ground floor. Missing observations are not measured zeros.
        $totals[$code] = $code === 'A1-F-L2' && $value === null ? null : (int) $value;
    }
    return $totals;
}

function harmat_hco_record_click(WP_REST_Request $request, ?int $timestamp = null): WP_REST_Response {
    $now = $timestamp ?? time();
    $consent = $_COOKIE['harmat_cookie_consent_v1'] ?? '';
    $consent = is_string($consent) ? json_decode(wp_unslash($consent), true) : null;
    if (!harmat_hco_active($now) || ($consent['analytics'] ?? null) !== true
        || $request->get_header('origin') !== 'https://harmat22.hu'
        || !in_array($request->get_header('sec-fetch-site'), array(null, '', 'same-origin'), true)) {
        return new WP_REST_Response(null, 204);
    }
    $code = $request->get_json_params()['unit'] ?? null;
    if (!in_array($code, harmat_hco_active_codes(), true) || !function_exists('harmat_sai_property_summary_data')) {
        return new WP_REST_Response(null, 204);
    }
    $rows = harmat_hco_rows($code);
    if (($rows[$code]['status'] ?? '') !== 'current') return new WP_REST_Response(null, 204);

    global $wpdb;
    $day = wp_date('Y-m-d', $now, new DateTimeZone('Europe/Budapest'));
    // Keep counters atomic across concurrent clicks, without storing a visit or any identifier.
    $ok = $wpdb->query($wpdb->prepare("INSERT INTO {$wpdb->options} (option_name, option_value, autoload)
        VALUES (%s, '1', 'no') ON DUPLICATE KEY UPDATE option_value = CAST(option_value AS UNSIGNED) + 1",
        harmat_hco_click_key($day, $code)));
    return new WP_REST_Response(null, $ok === false ? 503 : 204);
}

function harmat_hco_click_resources(): string {
    return <<<'HCO'
<script id="hco-click-script">(()=>{
function bind(){
 const section=document.getElementById('harmat-christmas-offer');
 if(!section?.dataset.hcoClickEndpoint)return;
 const endpoint=new URL(section.dataset.hcoClickEndpoint,location.href);
 if(endpoint.origin!==location.origin)return;
 const prefix='harmat_cookie_consent_v1=';
 const track=event=>{
   if(!event.isTrusted||event.defaultPrevented||event.button!==(event.type==='auxclick'?1:0)
     ||navigator.doNotTrack==='1'||window.doNotTrack==='1')return;
   const link=event.target.closest?.('a[data-hco-click]');
   if(!link||!section.contains(link))return;
   const consent=document.cookie.split(/;\s*/).find(part=>part.startsWith(prefix));
   try{if(!consent||JSON.parse(decodeURIComponent(consent.slice(prefix.length)))?.analytics!==true)return;}
   catch{return;}
   fetch(endpoint.href,{method:'POST',credentials:'same-origin',keepalive:true,
     headers:{'Content-Type':'application/json'},body:JSON.stringify({unit:link.dataset.hcoClick})}).catch(()=>{});
 };
 section.addEventListener('click',track);
 section.addEventListener('auxclick',track);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();</script>
HCO;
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
    $facts = substr($html, $pos, $end_pos - $pos);
    $cell = static function ($class, $label, $value) {
        return '<div class="'.$class.'"><dt>'.$label.'</dt><dd>'.esc_html($value).'</dd></div>';
    };
    $money = static fn($price) => number_format($price, 0, ',', ' ').' Ft';
    // During a cache refresh either the original indoor basis or the sales basis can be present.
    $native_area = $row['area_hundredths'];
    if ($legacy) {
        $indoor = harmat_sai_format_area(49.46);
        foreach (array('Értékesítési terület', 'Eladási terület') as $label) {
            if (str_contains($facts, $cell('', $label, $indoor))) $native_area = 4946;
        }
    }
    $native_unit = harmat_hco_unit_price($row['price'], $native_area);
    $old_cells = array(
        $cell('highlight', 'Árinformáció', $money($row['price'])),
        $cell('', 'Egységár', $money($native_unit).' / m²'),
    );
    if ($legacy) {
        $formatted = harmat_sai_format_area($native_area / 100);
        $area_cells = array($cell('', 'Értékesítési terület', $formatted), $cell('', 'Eladási terület', $formatted));
        $matching = array_values(array_filter($area_cells, static fn($area_cell) => str_contains($facts, $area_cell)));
        if (count($matching) !== 1) return $html;
        $old_cells[] = $matching[0];
    }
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
            .' '.harmat_hco_money(harmat_hco_unit_price($row['price'], 4946)).'/m²</p>';
    }
    $section .= harmat_hco_terms().'</section>';
    $updated = substr_replace($html, $section.$facts, $pos, $end_pos - $pos);
    // The promotion already displays both prices. Keep the matching overview factual but price-neutral.
    $summary = '~(<section class="harmat-search-summary"[^>]*>\s*<h2[^>]*>[^<]*</h2>\s*<p>)(Az '
        .preg_quote(esc_html($code), '~').' [^<]*)(</p>)~u';
    $updated = preg_replace_callback($summary, static function ($match) use ($code, $money, $row) {
        $copy = $match[2];
        $duplicate = ' Az aktuális vételár '.esc_html($money($row['price'])).'.';
        if (str_ends_with($copy, $duplicate)) $copy = substr($copy, 0, -strlen($duplicate));
        if (in_array($code, HARMAT_HCO_BALCONY_UNITS, true) && ($row['outdoor_hundredths'] ?? 0) === 1581) {
            $copy = str_replace('15,81 m²-es terasz / erkély kapcsolódik.', '15,81 m²-es erkély tartozik.', $copy);
        }
        return $match[1].$copy.$match[3];
    }, $updated, 1) ?? $updated;
    return str_replace('</head>', harmat_hco_resources().'</head>', $updated);
}

function harmat_hco_resources(): string {
    $asset = esc_url(content_url('/mu-plugins/harmat-home-christmas-offer/garland.webp'));
    $end = harmat_hco_end() * 1000;
    return '<style id="hco-style">#harmat-christmas-offer .hco-intro::before{--hco-garland:url("'.$asset.'")}'
        . <<<'HCO'
#harmat-christmas-offer{margin:0 0 32px;color:#143b34;scroll-margin-top:94px}
#harmat-christmas-offer .hco-intro{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr);align-content:center;min-height:188px;padding:22px 18%;background:#f6f0e5;border-block:1px solid #d5c3a6;text-align:center}
#harmat-christmas-offer .hco-intro::before{content:"";position:absolute;z-index:-1;inset:0 0 auto;height:118px;pointer-events:none;
 background:linear-gradient(90deg,transparent 3%,#f6f0e5 18%,#f6f0e5 82%,transparent 97%),
 linear-gradient(transparent 8%,#f6f0e5),var(--hco-garland) center top/100% auto no-repeat;opacity:.74}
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
#harmat-christmas-offer .hco-facts > span{display:inline-block}
#harmat-christmas-offer .hco-row{display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;justify-content:space-between}
#harmat-christmas-offer h4{margin:0;padding:0;color:#143b34;font-size:21px;line-height:1.25}
#harmat-christmas-offer .hco-status{display:inline-flex;align-items:center;gap:6px;color:#745118;font-size:13px;font-weight:650}
#harmat-christmas-offer [data-status=current] .hco-status{color:#236043}
#harmat-christmas-offer .hco-status::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
#harmat-christmas-offer .hco-facts,#harmat-christmas-offer dt,#harmat-christmas-offer del{color:#4b5e58;font-size:14px}
#harmat-christmas-offer dl{display:grid;gap:3px;margin:0;font-variant-numeric:tabular-nums}
#harmat-christmas-offer:is([data-hco-reference],[data-hco-single]) .hco-compare{margin-top:auto}
#harmat-christmas-offer:is([data-hco-reference],[data-hco-single]) .hco-detail{margin-top:0}
#harmat-christmas-offer .hco-note{color:#4b5e58;font-size:14px}
#harmat-christmas-offer .hco-reference-price{color:#4b5e58;font-size:21px;font-weight:650}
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
@media(max-width:760px){
 #harmat-christmas-offer .hco-intro{min-height:0;padding:16px 10px}
 #harmat-christmas-offer .hco-intro::before{height:48px}
 #harmat-christmas-offer .hco-start strong{display:block;font-size:23px}
}
@media(max-width:580px){
 #harmat-christmas-offer .hco-grid{grid-template-columns:minmax(0,1fr);gap:12px}
 #harmat-home-family #harmat-christmas-offer h3{font-size:25px}
 #harmat-christmas-offer .hco-offer,#harmat-christmas-offer .hco-reference-price{font-size:19px}
}
</style>
HCO
        .'<script id="hco-script">(()=>{const end='.$end.';'
        . <<<'HCO'
function bind(){
 const section=document.getElementById("harmat-christmas-offer")||document.getElementById("harmat-christmas-detail");if(!section)return;
 const jump=document.getElementById("hco-jump");
 const labels=[section,jump].filter(Boolean).flatMap(root=>Array.from(root.querySelectorAll("[data-hco-zh]"),el=>[el,el.textContent]));
 const html=document.documentElement;
 let applied;
 const sync=()=>{
   if(Date.now()>=end){section.remove();if(jump)jump.remove();observer.disconnect();return}
   const lang=(html.getAttribute("data-harmat-language")||html.lang||"hu").toLowerCase();
   const key=lang.startsWith("zh")?"zh":lang.startsWith("en")?"en":"hu";
   // The public language observer also reacts to our text changes.
   if(key===applied)return;
   applied=key;
   section.lang=key==="zh"?"zh-Hans":key;
   if(jump)jump.lang=section.lang;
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
    $reference = harmat_hco_all_reserved($rows);
    $single = harmat_hco_single_available($rows);
    $styles = $reference || $single !== '' || strpos($promo, 'id="hco-question-answer"') !== false ? harmat_hco_qa_styles() : '';
    $hero = '<section class="hhf-hero" id="hhf-kezdolap"';
    if ($styles !== '' && substr_count($html, $hero) === 1 && strpos($html, 'id="hco-jump"') === false) {
        if ($reference) {
            $label = harmat_hco_copy('Karácsonyi ajánlat · Mindhárom lakás foglalt', '圣诞特惠 · 三套均已预订', 'Christmas offer · All three reserved');
            $value = '<strong>'.harmat_hco_copy('Árak megtekintése', '查看特惠价', 'View prices').'</strong>';
        } elseif ($single !== '') {
            $label = harmat_hco_copy('Karácsonyi ajánlat · 1 lakás elérhető, 2 már foglalt',
                '圣诞特惠 · 1 套可售，2 套已预订', 'Christmas offer · 1 apartment available, 2 reserved');
            $value = '<strong>'.esc_html($single).' · '.harmat_hco_money($rows[$single]['offer']).'</strong>';
        } else {
            $featured = harmat_hco_featured_codes($rows);
            $count = count($featured);
            $label = harmat_hco_copy('Karácsonyi ajánlat · '.$count.' lakás', '圣诞特惠 · '.$count.' 套可售', 'Christmas offer · '.$count.' apartments');
            $value = harmat_hco_start_price(min(array_column(array_intersect_key($rows, array_flip($featured)), 'offer')));
        }
        $jump = '<a id="hco-jump" href="#harmat-christmas-offer" data-language-protect="" lang="hu"><span>'
            .$label.'<span>'.$value.'</span></span><span aria-hidden="true">↓</span></a>';
        $html = str_replace($hero, $jump.$hero, $html);
    }
    $clicks = $reference ? '' : harmat_hco_click_resources();
    return str_replace(array('</head>', $anchor), array(harmat_hco_resources().$styles.$clicks.'</head>', $promo.$anchor), $html);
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
add_action('rest_api_init', static function () {
    register_rest_route('harmat-christmas/v1', '/click', array(
        'methods' => 'POST', 'callback' => 'harmat_hco_record_click', 'permission_callback' => '__return_true',
    ));
});
