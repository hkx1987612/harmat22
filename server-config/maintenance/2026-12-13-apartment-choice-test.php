<?php
// Offline regression: run with php, not under WordPress.
if (PHP_SAPI !== 'cli' || defined('ABSPATH')) exit(1);
define('ABSPATH', dirname(__DIR__,2).'/');
function add_action() {}
function add_filter() {}
function home_url($path) { return 'https://harmat22.hu'.$path; }
function esc_attr($s) { return htmlspecialchars($s); }
function esc_html($s) { return htmlspecialchars($s); }
function esc_url($s) { return htmlspecialchars($s); }
function wp_json_encode($value,$flags=0) { return json_encode($value,$flags | JSON_THROW_ON_ERROR); }
function number_format_i18n($v, $d=0) { return number_format($v,$d,',',' '); }
function get_queried_object_id() { return 1; }
function get_the_post_thumbnail_url() { return false; }
require ABSPATH.'wp-mu-plugins/harmat-public-audit-polish.php';
require ABSPATH.'wp-plugins/harmat-lakaskereso-redesign/harmat-lakaskereso-redesign.php';

function unit($id, $changes=[]) {
    $slug = 'a1-'.$id.'-l2';
    return $changes + [
        'id'=>$id, 'title'=>strtoupper($slug), 'url'=>home_url('/property/'.$slug.'/'),
        'floor'=>$id, 'rooms'=>2, 'building'=>'A1', 'status'=>'current', 'hidePrice'=>false,
        'b_area'=>50, 'salesArea'=>55, 'terrace'=>10, 'price'=>60000000, 'sqmPrice'=>1090909,
    ];
}
$harmat_sales_manager = new class {
    public $rows;
    function frontend_sales_data() { return $this->rows; }
};
$_SERVER['REQUEST_URI']='/property/a1-1-l2/';
$base=[unit(1), unit(2,['hidePrice'=>true]), unit(3,['status'=>'sold']),
    unit(4,['status'=>'reserved']), unit(5,['rooms'=>3]), unit(6,['b_area'=>63]),
    unit(7,['price'=>73000000]), unit(8,['url'=>'/elsewhere/'])];
$others=[unit(9,['price'=>62000000]), unit(10), unit(11,['price'=>60500000]), unit(12,['price'=>65000000])];
$rows = harmat_lakas_comparison_rows(array_merge($base, [unit(9,['regularPrice'=>62000000,'regularSqm'=>1127273])]));
if (isset($rows['a1-2-l2']['price']) || isset($rows['a1-2-l2']['sqmPrice']) ||
    isset($rows['a1-3-l2']) || isset($rows['a1-4-l2']) || isset($rows['a1-8-l2']) ||
    $rows['a1-9-l2']['regular'] !== 62000000 || $rows['a1-9-l2']['price'] !== 60000000 ||
    isset($rows['a1-1-l2']['id'])) throw new RuntimeException('Comparison data');
foreach ([[], $others] as $set) {
    $items = $harmat_sales_manager->rows = array_merge($base,$set);
    $ranked = harmat_lakas_similar($items, $items[0]);
    if (array_column($ranked,'id') !== ($set ? [10,11,9] : [])) throw new RuntimeException('Related order');
    $section = harmat_lakas_redesign_render_related();
    // A long footer made the original heading filter exhaust its PCRE backtracking limit.
    $html = '<main>details</main><footer></footer>'.$section.'<script>'.str_repeat('x',320000).'</script>';
    $clean = harmat_audit_related_apartments_guard($html);
    if (!$clean || harmat_audit_remove_related_after_footer($clean) !== $html
        || substr_count($section,'<article ') !== count($ranked)) throw new RuntimeException('Property output filter');
}
echo "Ranking, availability and public output filters OK\n";
