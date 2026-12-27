<?php
define('ABSPATH', __DIR__);
define('OBJECT', 'OBJECT');
function add_action(...$ignored): void {}
function esc_attr($value): string { return htmlspecialchars($value, ENT_QUOTES, 'UTF-8'); }
function esc_html($value): string { return esc_attr($value); }
function esc_url($value): string { return esc_attr($value); }
function content_url($path): string { return 'https://harmat22.hu/wp-content'.$path; }
function rest_url($path): string { return 'https://harmat22.hu/wp-json/'.$path; }
function wp_unslash($value): string { return stripslashes($value); }
function wp_date($format, $time, $zone): string { return (new DateTimeImmutable('@'.$time))->setTimezone($zone)->format($format); }
function harmat_sai_format_area($area): string { return number_format($area, 2, ',').' m²'; }
function get_permalink($id): string { return 'https://harmat22.hu/property/'.strtolower($GLOBALS['fixture'][$id]['title']).'/'; }
function harmat_sai_property_summary_data($id): array { return $GLOBALS['fixture'][$id]; }
class WP_Post {
    public $post_type = 'property';
    public $post_status = 'publish';
    public $post_password = '';
    public $ID;
}
class WP_REST_Request {
    public function __construct(private $unit, private $origin = 'https://harmat22.hu', private $site = 'same-origin') {}
    public function get_header($header) { return $header === 'origin' ? $this->origin : $this->site; }
    public function get_json_params() { return array('unit' => $this->unit); }
}
class WP_REST_Response {
    public function __construct(public $data, public $status) {}
}
function get_page_by_path($slug, $format, $kind) {
    foreach ($GLOBALS['fixture'] as $id => $row) {
        if (strtolower($row['title']) === $slug) {
            $post = new WP_Post();
            $post->ID = $id;
            return $post;
        }
    }
    return null;
}
function check($ok, $message): void {
    if (!$ok) throw new RuntimeException($message);
}

require $argv[1];
$expected = array(
    'A1-F-L2' => [77940450, 70696831, 52.45],
    'A1-1-L2' => [70995750, 60228000, 57.36],
    'A1-2-L2' => [72143400, 60228000, 57.36],
    'A2-F-L2' => [74585700, 68185000, 52.45],
    'A2-1-L2' => [72143400, 60228000, 57.36],
    'A2-2-L2' => [73290000, 60228000, 57.36],
);
$fixture = array();
foreach ($expected as $code => [$original, $offer, $area]) {
    $fixture[] = array('title' => $code, 'price' => $original, 'sales_area' => $area, 'rooms' => 2.0,
        'status' => 'current', 'hide_price' => false, 'area' => 49.46, 'outdoor' => 15.81);
}
check(!harmat_hco_active(strtotime('2026-12-06T22:59:59Z')), 'Do not show before Budapest start');
check(harmat_hco_active(strtotime('2026-12-06T23:00:00Z')), 'Budapest inclusive start');
check(harmat_hco_active(strtotime('2026-12-31T22:59:59Z')), 'Entire Budapest December 31 included');
check(!harmat_hco_active(strtotime('2026-12-31T23:00:00Z')), 'Ends at Budapest midnight');
$rows = harmat_hco_rows();
$codes = array('A1-F-L2', 'A1-1-L2', 'A1-2-L2');
check(array_keys($rows) === $codes && harmat_hco_rows('A2-F-L2') === array(), 'Only A1 eligible');
foreach ($rows as $code => $row) {
    check(array($row['price'], $row['offer'], $row['area']) === $expected[$code], 'Approved values: '.$code);
}
check(count(array_unique(array_column($rows, 'image'))) === 3, 'Three established A1 renderings');
check(harmat_hco_unit_price(77940450, 5245) === 1485995 && harmat_hco_unit_price(70696831, 5245) === 1347890, 'Ground floor comparable rates');
check(harmat_hco_unit_price(70995750, 5736) === 1237722 && harmat_hco_unit_price(72143400, 5736) === 1257730
    && harmat_hco_unit_price(60228000, 5736) === 1050000, 'Upper floor comparable rates');
$raw = '<html><head></head><body><main id="harmat-home-family"><div class="hhf-apartment-grid" id="hhf-apartment-grid"></div></main></body></html>';
$active = harmat_hco_inject($raw, $rows);
$price_led = in_array('--price-led', $argv, true);
if (in_array('--click-stats', $argv, true)) {
    check(substr_count($active, 'id="hco-click-script"') === 1, 'Isolated homepage click script');
    check(substr_count($active, 'data-hco-click="A1-1-L2"') === 2
        && substr_count($active, 'data-hco-click="A1-2-L2"') === 2
        && substr_count($active, 'data-hco-click="A1-F-L2"') === 2
        && substr_count($active, 'data-hco-click="') === 6, 'One shortcut and one card per unit');
    $wpdb = new class {
        public $options = 'mock_options';
        public $values = array();
        public function prepare($sql, $key) { return array($sql, $key); }
        public function query($args) {
            check(str_contains($args[0], 'ON DUPLICATE KEY UPDATE'), 'Use an atomic counter');
            $this->values[$args[1]] = ($this->values[$args[1]] ?? 0) + 1;
            return 1;
        }
        public function get_var($args) { return $this->values[$args[1]] ?? null; }
    };
    $count = static fn($unit, $time, $origin = 'https://harmat22.hu', $site = 'same-origin') =>
        harmat_hco_record_click(new WP_REST_Request($unit, $origin, $site), strtotime($time))->status;
    $when = '2026-12-08T19:00:00Z';
    $consent_cookie = 'harmat_cookie_consent_v1';
    unset($_COOKIE[$consent_cookie]);
    check($count('A1-1-L2', $when) === 204 && !$wpdb->values, 'Skip without consent');
    $_COOKIE[$consent_cookie] = '{"analytics":false}';
    check($count('A1-1-L2', $when) === 204 && !$wpdb->values, 'Skip denied analytics');
    $_COOKIE[$consent_cookie] = '{"analytics":true}';
    $count('A1-1-L2', $when, 'https://other.invalid');
    $count('A1-1-L2', $when, 'https://harmat22.hu', 'cross-site');
    $count('A2-F-L2', $when);
    $count(array('A1-1-L2'), $when);
    $count('A1-1-L2', '2026-12-31T23:00:00Z');
    check(!$wpdb->values, 'Reject out-of-scope requests and expired dates');
    check($count('A1-1-L2', $when) === 204 && $count('A1-1-L2', $when) === 204
        && $count('A1-2-L2', $when) === 204, 'Accept each consented eligible click');
    $count('A1-2-L2', '2026-12-08T23:00:00Z');
    $fixture[1]['status'] = 'reserved';
    $count('A1-1-L2', $when);
    $fixture[1]['status'] = 'current';
    $count('A1-F-L2', '2026-12-14T12:00:00Z');
    $fixture[0]['status'] = 'reserved';
    $count('A1-F-L2', '2026-12-14T12:01:00Z');
    $fixture[0]['status'] = 'current';
    check(harmat_hco_click_totals('2026-12-08') === array('A1-F-L2'=>null, 'A1-1-L2'=>2, 'A1-2-L2'=>1)
        && harmat_hco_click_totals('2026-12-09') === array('A1-F-L2'=>null, 'A1-1-L2'=>0, 'A1-2-L2'=>1)
        && harmat_hco_click_totals('2026-12-14') === array('A1-F-L2'=>1, 'A1-1-L2'=>0, 'A1-2-L2'=>0),
        'Separate the units and Budapest days; skip a reserved unit');
    unset($_COOKIE[$consent_cookie]);
}
check(substr_count($active, 'class="hco-card"') === 3 && substr_count($active, 'class="hco-offer"') === 6, 'Three totals and three offered rates');
check(strpos($active, '<form') === false && strpos($active, '<iframe') === false, 'No forms or embeds in promotion');
check(substr_count($active, 'id="hco-question-answer"') === 1 && substr_count($active, 'id="hco-qa-style"') === 1,
    'Question and styles inserted once');
check(strpos($active, 'id="hco-question-answer"') < strpos($active, 'class="hco-grid"'), 'Question appears before retained cards');
$with_plans = !in_array('--without-qa-plans', $argv, true);
check(substr_count($active, 'data-plan="') === 3 && substr_count($active, 'class="qa-details"') === 3,
    'All three shortcuts shown');
check(substr_count($active, 'data-plan-full=""') === ($with_plans ? 2 : 0), 'Question zoom link visibility');
foreach (array('A1-1-L2', 'A1-2-L2') as $unit) {
    check(substr_count($active, '/uploads/2026/05/'.$unit.'-cn-floorplan-display.jpg') === ($with_plans ? 2 : 0),
        'Question image and zoom visibility: '.$unit);
    check(strpos($active, 'class="qa-details" href="'.$rows[$unit]['url'].'"') !== false, 'Question detail link: '.$unit);
}
check(substr_count($active, '<img ') === ($with_plans ? 5 : 3)
    && substr_count($active, 'floorplan-display.jpg') === ($with_plans ? 4 : 0)
    && strpos($active, '.pdf') === false, 'Original interior images retained with no other plans or PDF changes');
if ($price_led) {
    check(preg_match('~<h3 id="hco-title">(.*?)</h3>~s', $active, $head)
        && str_contains($head[1], '3 új építésű lakás Kőbányán')
        && str_contains($head[1], '布达佩斯第十区 3 套特惠新房')
        && !str_contains($head[1], 'Ft/m²'), 'Three homes, not a single shared rate');
    $hero = str_replace('<div class="hhf-apartment-grid"', '<section class="hhf-hero" id="hhf-kezdolap"></section><div class="hhf-apartment-grid"', $raw);
    $linked = harmat_hco_inject($hero, $rows);
    check(substr_count($linked, 'id="hco-jump" href="#harmat-christmas-offer"') === 1
        && str_contains($linked, 'Karácsonyi ajánlat · 3 lakás')
        && str_contains($linked, '圣诞特惠 · 3 套可售')
        && substr_count($linked, harmat_hco_start_price(60228000)) === 2
        && substr_count($linked, 'class="qa-price"') === 3
        && strpos($linked, 'data-unit="A1-2-L2"') < strpos($linked, 'data-unit="A1-F-L2"'), 'Compact pair before separate ground-floor offer');
    $reserved = $rows;
    $reserved['A1-1-L2']['status'] = 'reserved';
    check(!str_contains(harmat_hco_inject($hero, $reserved), 'id="hco-jump"'), 'Never announce an unavailable pair');
    foreach (array('reserved', 'sold', 'missing') as $state) {
        $changed = $rows;
        if ($state === 'missing') unset($changed['A1-F-L2']);
        else $changed['A1-F-L2']['status'] = $state;
        $two = harmat_hco_inject($hero, $changed);
        check(str_contains($two, '圣诞特惠 · 2 套可售') && str_contains($two, '2 új építésű lakás Kőbányán')
            && substr_count($two, 'data-plan="') === 2 && !str_contains($two, 'data-hco-click="A1-F-L2"')
            && !str_contains($two, harmat_hco_money(70696831)), 'Ground floor is not on offer: '.$state);
    }
    $ground_only = harmat_hco_inject($hero, array('A1-F-L2'=>$rows['A1-F-L2']));
    check(str_contains($ground_only, harmat_hco_start_price(70696831))
        && !str_contains($ground_only, '万福林') && !str_contains($ground_only, harmat_hco_money(60228000)),
        'Ground floor never inherits the balcony offer');
    $readable = str_replace("\u{00a0}", ' ', $active);
    check(str_contains($active, '1,1 millió Ft/m² alatt') && str_contains($active, '57,36 m²-es értékesítési terület')
        && str_contains($readable, '每平方米含税价为 105 万福林，低于 110 万福林') && str_contains($readable, '销售计价面积为 57.36 ㎡')
        && str_contains($readable, '首层 A1-F-L2 的销售计价面积为 52.45 ㎡')
        && str_contains($active, harmat_hco_money(1347890).'/m²'), 'Separate rates and sale area basis');
    foreach ($codes as $unit) {
        check(preg_match('~<a class="qa-details" href="'.preg_quote($rows[$unit]['url'], '~').'"[^>]*>(.*?)</a>~s', $active, $link)
            && str_contains($link[0], 'data-hco-click="'.$unit.'"') && str_contains($link[1], '查看 '.$unit.' 详情')
            && str_contains($link[1], $unit.' adatlapja') && str_contains($link[1], harmat_hco_money($expected[$unit][1])),
            'Correct shortcut, total and tracking: '.$unit);
    }
} else {
    check(strpos($active, '在布达佩斯第十区，6,022.8万福林能买到怎样的带阳台新房？') !== false
        && strpos($active, 'Milyen erkélyes új lakást lehet kapni Budapest X. kerületében bruttó 60 228 000 Ft-ért?') !== false,
        'Approved hook in HU and ZH');
}
$changes = array('status' => 'reserved', 'offer' => 60228001, 'interior_hundredths' => 4947, 'outdoor_hundredths' => 1580);
if ($price_led) $changes['area_hundredths'] = 5737;
foreach ($changes as $field => $value) {
    $changed = $rows;
    $changed['A1-1-L2'][$field] = $value;
    $fallback = harmat_hco_inject($raw, $changed);
    check(!str_contains($fallback, 'id="hco-question-answer"') && !str_contains($fallback, 'class="hco-intro hco-featured"'),
        'Suppress claims when '.$field.' changes');
}
check(!str_contains(harmat_hco_inject($raw, array_diff_key($rows, array('A1-2-L2' => true))), 'id="hco-question-answer"'),
    'Suppress claims when listing is missing');
check(strpos($active, 'datetime="2026-12-31"') !== false && strpos($active, '243&nbsp;619') !== false, 'Deadline and approved savings');
check(substr_count($active, 'datetime="2026-12-31"') === 1 && strpos($active, '2026年12月31日（含）') !== false
    && strpos($active, '须在当天或之前完成认购，提交询价不算认购。') !== false, 'Inclusive Chinese reservation deadline');
check(substr_count($active, 'data-hco-zh="一室一厅"') === 3 && substr_count($active, '销售面积 52.45 平方米') === 1
    && substr_count($active, '销售面积 57.36 平方米') === 2, 'Chinese rooms and sale-area labels');
foreach (array('地面层', '地面以上第 1 层', '地面以上第 2 层') as $floor) {
    check(substr_count($active, 'data-hco-zh="'.$floor.'"') === 2, 'Chinese floor labels');
}
check(harmat_hco_inject($active, $rows) === $active, 'Cannot insert a second campaign');
$other = str_replace('harmat-home-family', 'secondary-route', $raw);
check(harmat_hco_inject($other, $rows) === $other, 'No injection on secondary routes');
$drift = str_replace('hhf-apartment-grid', 'new-grid', $raw);
check(harmat_hco_inject($drift, $rows) === $drift, 'Missing anchor is safe');

foreach ($codes as $code) {
    $row = $rows[$code];
    $ground = $code === 'A1-F-L2';
    $current_price = ' Az aktuális vételár '.number_format($row['price'], 0, ',', ' ').' Ft.';
    $outdoor = $ground ? '' : ' A lakáshoz 15,81 m²-es terasz / erkély kapcsolódik.';
    $overview = '<section class="harmat-search-summary" data-harmat-property-search-summary="1"><h2>'.$code
        .' lakás röviden</h2><p>Az '.$code.' lakás elérhető.'.$outdoor.$current_price.'</p></section>';
    $old_unit = $ground ? '1 575 828' : ($code === 'A1-1-L2' ? '1 237 722' : '1 257 730');
    $detail = '<html><head></head><body><section class="harmat-property-hero harmat-property-hero-current"><h1>'.$code
        .'</h1><dl class="harmat-property-hero-grid"><div class="highlight"><dt>Árinformáció</dt><dd>'
        .number_format($row['price'], 0, ',', ' ').' Ft</dd></div><div class=""><dt>Egységár</dt><dd>'.$old_unit
        .' Ft / m²</dd></div><div class=""><dt>Eladási terület</dt><dd>'.($ground ? '49,46' : '57,36')
        .' m²</dd></div></dl><div class="harmat-property-hero-actions"><a href="#unaltered">Quote</a></div></section>'
        .$overview.'<aside><p>Az '.$code.' lakás elérhető.'.$current_price.'</p></aside></body></html>';
    $addition = harmat_hco_detail($detail, $code, $row);
    check(substr_count($addition, 'id="harmat-christmas-detail"') === 1, 'Eligible details: '.$code);
    check(strpos($addition, 'hco-qa-style') === false && strpos($addition, 'hco-question-answer') === false,
        'Question does not affect details');
    check(substr_count($addition, 'data-hco-native-price') === ($ground ? 4 : 3)
        && strpos($addition, '<dd>'.$old_unit.' Ft / m²</dd>') !== false
        && strpos($addition, '<a href="#unaltered">Quote</a>') !== false, 'Native cells and actions preserved');
    check(strpos($addition, 'data-hco-price="offer-unit"') !== false
        && (strpos($addition, '原价按室内面积') !== false) === $ground, 'Comparable unit prices and separate ground floor reference');
    $expected_overview = str_replace(array($current_price, 'terasz / erkély kapcsolódik.'), array('', 'erkély tartozik.'), $overview);
    check(str_contains($addition, $expected_overview), 'Promoted detail drops duplicate price and names confirmed balcony');
    check(substr_count($addition, $current_price) === 1 && str_contains($addition, '<aside>'), 'Matching text outside the public overview untouched');
    $unexpected_summary = str_replace($overview, str_replace($current_price,
        ' Az aktuális vételár 1 Ft.', $overview), $detail);
    check(str_contains(harmat_hco_detail($unexpected_summary, $code, $row), 'Az aktuális vételár 1 Ft.'), 'Refuse an unexpected summary price');
    check(harmat_hco_detail($addition, $code, $row) === $addition, 'Detail does not duplicate');
    if ($ground) {
        $relabeled = str_replace('<dt>Eladási terület</dt>', '<dt>Értékesítési terület</dt>', $detail);
        $relabeled_offer = harmat_hco_detail($relabeled, $code, $row);
        check(str_contains($relabeled_offer, 'data-hco-native-price class=""><dt>Értékesítési terület</dt><dd>49,46 m²</dd>'),
            'Legacy ground floor number stays protected after a label-only change');
        $sales = str_replace(array('49,46', '1 575 828'), array('52,45', '1 485 995'), $relabeled);
        $sales_offer = harmat_hco_detail($sales, $code, $row);
        check(str_contains($sales_offer, 'data-hco-native-price class=""><dt>Értékesítési terület</dt><dd>52,45 m²</dd>'),
            'Sales basis supported on updated hero');
        check(strstr($sales_offer, '<dl ', true) === strstr($relabeled_offer, '<dl ', true), 'Identical promotion and indoor reference');
        $mixed = str_replace('49,46', '52,45', $relabeled);
        check(harmat_hco_detail($mixed, $code, $row) === $mixed, 'Reject mixed area and rate');
    }
    check(harmat_hco_detail($detail, 'A2-F-L2', $row) === $detail, 'A2 detail untouched');
    check(harmat_hco_detail($detail, $code, array_replace($row, array('status'=>'reserved'))) === $detail, 'Reserved detail shows no promo');
    $drift = str_replace($old_unit, 'different', $detail);
    check(harmat_hco_detail($drift, $code, $row) === $drift, 'Unexpected native values fail closed');
}

$fixture[0]['status'] = 'reserved';
$fixture[1]['status'] = 'sold';
$limited = harmat_hco_inject($raw, harmat_hco_rows());
check(substr_count($limited, 'class="hco-card"') === 3 && substr_count($limited, 'class="hco-offer"') === 2, 'Do not offer reserved or sold homes');
check(strpos($limited, 'hco-question-answer') === false && strpos($limited, '前完成认购') !== false,
    'Unqualified question omitted, regular terms and cards retained');
check(strpos($limited, '>Foglalva<') !== false && strpos($limited, '>Eladva<') !== false, 'Current public inventory states');
$booked = $rows;
foreach ($codes as $code) $booked[$code]['status'] = 'reserved';
$home = str_replace('<div class="hhf-apartment-grid"', '<section class="hhf-hero" id="hhf-kezdolap"></section><div class="hhf-apartment-grid"', $raw);
$reference = harmat_hco_inject($home, $booked);
check(substr_count($reference, 'data-status="reserved"') === 3 && substr_count($reference, '>Foglalva<') === 3
    && substr_count($reference, 'data-hco-zh="已预订"') === 3, 'All three reserved homes remain visible');
check(str_contains($reference, 'Mindhárom lakás foglalt') && str_contains($reference, '三套特惠房源均已预订')
    && str_contains($reference, '特别说明') && str_contains($reference, '特惠价仅供参考')
    && str_contains($reference, '圣诞特惠 · 三套均已预订') && str_contains($reference, '查看特惠价')
    && str_contains($reference, 'tájékoztató jellegűek'), 'Both languages identify reference prices');
foreach ($booked as $code => $row) {
    check(preg_match('~<article class="hco-card" data-unit="'.$code.'".*?</article>~s', $reference, $card) === 1,
        'Booked card present: '.$code);
    foreach (array('price', 'offer') as $key) {
        check(str_contains($card[0], harmat_hco_money($row[$key]))
            && str_contains($card[0], harmat_hco_money(harmat_hco_unit_price($row[$key], $row['area_hundredths'])).'/m²'),
            'Correct total and unit price: '.$code);
    }
    check(str_contains($card[0], 'href="'.$row['url'].'"'), 'Keep the direct link: '.$code);
}
foreach (array('data-hco-click=', 'id="hco-click-script"', 'class="hco-start"', 'class="hco-saving"',
    'id="hco-question-answer"', '套可售', '前完成认购', 'data-status="current"') as $marker) {
    check(!str_contains($reference, $marker), 'No active offer marker in the reserved view: '.$marker);
}
$missing = $booked;
unset($missing['A1-F-L2']);
check(harmat_hco_inject($home, $missing) === $home, 'Never infer three reservations from incomplete inventory');
$mixed = $booked;
$mixed['A1-F-L2']['status'] = 'sold';
check(harmat_hco_inject($home, $mixed) === $home, 'A sale is not a reservation');
foreach ($codes as $code) {
    $reopened = $booked;
    $reopened[$code]['status'] = 'current';
    $resumed = harmat_hco_inject($home, $reopened);
    check(str_contains($resumed, '1 套可售，2 套已预订') && str_contains($resumed, '1 lakás elérhető, 2 már foglalt')
        && str_contains($resumed, '<strong>'.$code.' · '.harmat_hco_money($reopened[$code]['offer']).'</strong>')
        && !str_contains($resumed, '三套均已预订') && !str_contains($resumed, 'Mindhárom lakás foglalt')
        && !str_contains($resumed, '低于 110') && !str_contains($resumed, 'data-hco-zh="起"')
        && substr_count($resumed, 'data-hco-zh="可售"') === 1 && substr_count($resumed, 'data-hco-zh="已预订"') === 2,
        'Single available unit and its exact price: '.$code);
    check(substr_count($resumed, 'class="hco-offer"') === 2 && substr_count($resumed, 'class="hco-reference-price"') === 4
        && substr_count($resumed, 'class="hco-note"') === 2 && substr_count($resumed, 'class="hco-saving"') === 1
        && substr_count($resumed, 'data-hco-click="') === 1 && str_contains($resumed, 'data-hco-click="'.$code.'"'),
        'Only the available unit is promoted: '.$code);
    if ($code === 'A1-F-L2') $groundOnly = $resumed;
    $another = $code === 'A1-F-L2' ? 'A1-1-L2' : 'A1-F-L2';
    $reopened[$another]['status'] = 'sold';
    check(harmat_hco_single_available($reopened) === '', 'Sold is not reserved');
    unset($reopened[$another]);
    check(harmat_hco_single_available($reopened) === '', 'Partial data is not a reservation');
}
if (in_array('--render-ground-only', $argv, true)) { echo $groundOnly; exit; }
if (in_array('--render-reserved', $argv, true)) { echo $reference; exit; }
$fixture[0]['price']--;
$fixture[1]['sales_area']++;
$fixture[2]['hide_price'] = true;
check(harmat_hco_rows() === array(), 'Hidden and changed price or area do not leak');
check(harmat_hco_inject($raw, harmat_hco_rows()) === $raw, 'No campaign when none can be reserved');
echo in_array('--render-fixture', $argv, true) ? ($linked ?? $active)
    : "Christmas offer: window, approved totals, inventory states, content boundary and fallback passed.\n";
