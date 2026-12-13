<?php
// CLI only. Render the changed parts with the public December listing snapshot.
if (PHP_SAPI !== 'cli') exit;
define('ABSPATH', dirname(__DIR__, 2).'/');
define('OBJECT', 'OBJECT');
function add_action() {}
function add_filter() {}
function is_admin() { return false; }
function wp_doing_ajax() { return false; }
function esc_attr($s) { return htmlspecialchars($s); }
function esc_url($s) { return $s; }
function rest_url($s) { return $s; }
function home_url($s) { return $s; }
function wp_date($f) { return date($f); }
function wp_create_nonce() { return 'isolated'; }
function wp_json_encode($v) { return json_encode($v); }
const UNITS = [
    4292 => ['A1-1-L2', 70995750, 57.36],
    4338 => ['A1-2-L2', 72143400, 57.36],
    4175 => ['A1-F-L2', 77940450, 52.45],
];
class WP_Post {
    public $post_type = 'property', $post_status = 'publish', $post_password = '', $ID;
}
function get_page_by_path($slug) {
    foreach (UNITS as $id => $u) {
        if (strtolower($u[0]) !== $slug) continue;
        $post = new WP_Post();
        $post->ID = $id;
        return $post;
    }
}
function get_permalink($id) { return 'https://harmat22.hu/property/'.strtolower(UNITS[$id][0]).'/'; }
function harmat_sai_property_summary_data($id) {
    [$title, $price, $area] = UNITS[$id];
    return ['title'=>$title, 'price'=>$price, 'sales_area'=>$area, 'rooms'=>2,
            'status'=>'current', 'hide_price'=>false];
}
require ABSPATH.'wp-mu-plugins/zz-harmat-home-christmas-offer.php';
require ABSPATH.'wp-mu-plugins/harmat-unified-offer-modal.php';
require ABSPATH.'wp-plugins/harmat-lakaskereso-redesign/harmat-lakaskereso-redesign.php';
ob_start();
harmat_unified_offer_modal_footer();
$fixture = ['modal'=>ob_get_clean(), 'finder'=>harmat_lakas_redesign_js()];
$out = ABSPATH.'outputs/2026-12-13-offer-summary/';
if (!is_dir($out)) mkdir($out, 0700, true);
file_put_contents($out.'stage.json', json_encode($fixture, JSON_THROW_ON_ERROR));
