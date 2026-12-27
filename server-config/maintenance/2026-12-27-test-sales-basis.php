<?php
// CLI only: no WP bootstrap, writes, HTTP requests or customer data.
if (PHP_SAPI !== 'cli' || defined('ABSPATH')) exit(1);
define('ABSPATH', __DIR__);
function add_action() {}
function add_filter() {}
function is_singular($type) { return $type === 'property'; }
function get_queried_object_id() { return $GLOBALS['id']; }
function get_the_title($id) { return $GLOBALS['meta']['title']; }
function get_post_meta($id, $key, $single) { return $GLOBALS['meta'][$key] ?? ''; }
function esc_html($s) { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }
function esc_url($s) { return esc_html($s); }
function esc_attr($s) { return esc_html($s); }
function home_url($path) { return 'https://harmat22.hu'.$path; }
$plugin = dirname(__DIR__, 2).'/wp-mu-plugins/harmat-migrated-snippets.php';
if (isset($argv[1]) && $argv[1] === '--fixture') {
    require $plugin;
    $output = array();
    foreach (json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR) as $id=>$meta) {
        $output[$meta['title']] = hm_migrated_property_hero_html('/test.pdf');
    }
    echo json_encode($output, JSON_THROW_ON_ERROR);
    exit;
}
require $plugin;
$id = 101;
function check_area($overrides, $expected, $rate) {
    global $meta;
    $meta = $overrides + array('title'=>'A1-1-L4', 'property_price'=>'71211000',
        'property_building_area'=>'52.93', 'property_land_area'=>'5.77',
        'property_address_street_number'=>'1', '_harmat_sales_area'=>'55.82');
    $html = hm_migrated_property_hero_html('/test.pdf');
    if (!str_contains($html, '<dd>'.$expected.' m²</dd>') ||
        ($rate ? !str_contains($html, '<dd>'.$rate.' Ft / m²</dd>') : str_contains($html, ' Ft')) ||
        !str_contains($html, 'href="/test.pdf"') || !str_contains($html, '#opal-contactform-popup')) {
        throw new RuntimeException('Unexpected area, unit price, visibility or link');
    }
}
check_area([], '55,82', '1 275 726');
check_area(['title'=>'A1-F-L5', 'property_building_area'=>'97.28','property_address_street_number'=>'F',
    'property_land_area'=>'119.66','_harmat_sales_area'=>'100.58','property_price'=>'134308650'], '100,58', '1 335 342');
foreach (['', 0, 'bad', -1, false, '1e500'] as $invalid) {
    check_area(['_harmat_sales_area'=>$invalid], '55,81', '1 275 954');
}
check_area(['property_under_offer'=>1], '55,81', '1 275 954');
check_area(['property_status'=>'sold'], '55,81', '1 275 954');
check_area(['_harmat_hide_front_price'=>'yes'], '55,82', null);
check_area(['property_price_display'=>'no'], '55,82', null);
echo "Public sales area, fallback, inactive and hidden prices passed.\n";
