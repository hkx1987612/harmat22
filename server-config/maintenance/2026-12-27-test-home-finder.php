<?php
// Offline only. Exercise the public picker and the homepage using the same synthetic inventory.
if (PHP_SAPI !== 'cli' || defined('ABSPATH')) exit(1);
define('ABSPATH', dirname(__DIR__,2).'/');
define('MINUTE_IN_SECONDS',60);
function add_action() {}
function add_filter() {}
function is_admin(){return false;}
function wp_doing_ajax(){return false;}
function wp_is_json_request(){return false;}
function is_feed(){return false;}
function is_robots(){return false;}
function is_page($slug){return $slug==='lakaskereso';}
function get_transient(){return false;}
function set_transient(){}
function home_url($path){return 'https://harmat22.hu'.$path;}
function esc_attr($value){return htmlspecialchars($value,ENT_QUOTES,'UTF-8');}
function esc_url($value){return esc_attr($value);}
function esc_html($value){return esc_attr($value);}
function number_format_i18n($v,$d=0){return number_format($v,$d,',',' ');}
function wp_json_encode($v,$flags=0){return json_encode($v,$flags|JSON_THROW_ON_ERROR);}
function get_the_post_thumbnail_url(){return false;}
function get_queried_object_id(){return 1;}
function rest_url(){return 'about:blank';}
function wp_create_nonce(){return 'offline';}
function wp_date($pattern){return date($pattern);}
function check_home($value,$description){
    if (!$value) throw new RuntimeException($description);
}
require ABSPATH.'wp-mu-plugins/harmat-public-audit-polish.php';
require ABSPATH.'wp-mu-plugins/zz-harmat-home-family.php';
require ABSPATH.'wp-mu-plugins/004-harmat-lakaskereso-comfort.php';
require ABSPATH.'wp-mu-plugins/harmat-unified-offer-modal.php';
require ABSPATH.'wp-plugins/harmat-lakaskereso-redesign/harmat-lakaskereso-redesign.php';
function fixture_unit($id,$price,$status='current',$hidden=false){
    $code='A1-1-L'.$id;
    return ['id'=>$id,'title'=>$code,'status'=>$status,'hidePrice'=>$hidden,'rooms'=>2,'floor'=>'1','building'=>'A1',
        'url'=>home_url('/property/'.strtolower($code).'/'),'price'=>$price,'salesArea'=>55,'b_area'=>50,
        'sqmPrice'=>(int) round($price/55),'terrace'=>10,'statusLabel'=>$status];
}
$harmat_sales_manager=new class {
    public $rows;
    function frontend_sales_data(){return $this->rows;}
};
$items=[fixture_unit(1,65000000),fixture_unit(2,34000000,'reserved'),fixture_unit(3,36000000,'sold'),
    fixture_unit(4,37000000,'current',true),fixture_unit(5,0),fixture_unit(6,49800000),fixture_unit(7,74000000)];
$mix=$items;
$mix[5]['rooms']=1;
$mix[6]['rooms']=3;
$mix[]=fixture_unit(8,66000000);
$mix[]=array_replace(fixture_unit(9,67000000),['salesArea'=>63.5]);
$ranked=harmat_lakas_varied_order($mix);
check_home(array_column($ranked,'id')===[6,1,7,9,8,2,3,4,5],'room mix, distinct areas, hidden and unavailable rows');
check_home($ranked===harmat_lakas_varied_order($mix),'stable recommendations');
ksort($ranked);
check_home($ranked===$mix,'original row keys, prices and metadata');
$mix[0]['status']='reserved';
check_home(array_slice(array_column(harmat_lakas_varied_order($mix),'id'),0,3)===[6,8,7],'next available layout after reservation');
$harmat_sales_manager->rows=$items;
$hero='<h1 id="hero-title">Harmat Lakópark</h1><section class="hhf-highlights"></section>';
$guide=harmat_home_family_buying_guide($hero);
check_home(str_starts_with($guide,'<h1 id="hero-title">Harmat Lakópark</h1><div class="hhf-budget-strip"'),
    'no introductory copy or starting price after the hero title');
check_home(substr_count($guide,'budgetMax=')===3 && !str_contains($guide,'37 000 000'),'public tiers');
check_home(substr_count($guide,'1 elérhető lakás')===3 && substr_count($guide,'在售 1 套')===3,'available and public only');
$harmat_home_family_units=[];
$home=harmat_home_family_hero_actions(include ABSPATH.'wp-mu-plugins/harmat-home-family/body-showroom.php');
check_home(preg_match('~<h1 id="hero-title">Harmat Lakópark</h1>\s*<div class="hhf-actions hhf-hero-actions">~u',$home)
    && str_contains($home,'class="hhf-highlight-date">2028 '),'hero actions follow title; handover stays in highlights');
check_home(str_contains($home,'<span lang="hu">Elérhető lakások</span><span lang="zh-Hans">查看在售房源</span>'),'uncounted bilingual hero');
check_home(substr_count($home,'class="hhf-hero-video"')===1 && str_contains($home,'muted playsinline loop')
    && !str_contains($home,'hhf-slides') && str_contains($home,'class="hhf-project-film"'),'hero movie and full player');
check_home(preg_match('~<video class="hhf-hero-video"[^>]+data-src="([^"]+)"~',$home,$film)
    && str_contains($home,'class="hhf-project-film" href="'.$film[1].'"')
    && !str_contains($home,'data-lite-src=') && !str_contains($home,'harmat-home-garden-loop-'),
    'hero and expanded player use the same uninterrupted project film');
$harmat_sales_manager->rows[]=fixture_unit(8,96000000);
$high=harmat_home_family_buying_guide($hero);
check_home(str_contains($high,'?budgetMin=90&amp;budgetOpen=1"') && str_contains($high,'超过 9,000 万'),'open upper tier');
$harmat_sales_manager->rows=[fixture_unit(8,50000000),fixture_unit(9,70000000),fixture_unit(10,90000000)];
$edges=harmat_home_family_buying_guide($hero);
check_home(substr_count($edges,'在售 1 套')===3 && !str_contains($edges,'budgetMin=90'),'exclusive tier boundaries');
$harmat_sales_manager->rows=$items;
$harmat_sales_manager->rows[5]['status']='reserved';
$updated=harmat_home_family_buying_guide($hero);
check_home(!str_contains($updated,'budgetMax=50') && str_contains($updated,'budgetMax=70')
    && !str_contains($updated,'49800000') && str_contains($updated,'65000000')
    && !str_contains($updated,'Ft-tól') && !str_contains($updated,'福林起'),'only the budget strip updates on reservation');
$harmat_sales_manager->rows=array_slice($items,1,4);
check_home(harmat_home_family_buying_guide($hero)===$hero,'no public price');
$harmat_sales_manager->rows=$items;
$finder=harmat_lakas_redesign_render();
check_home(substr_count($finder,'#opal-contactform-popup')===5 && substr_count($finder,'Hasonló lakások')===2,'available actions only');
check_home(!str_contains($finder,'37000000') && !str_contains($finder,'37 000 000'),'hidden prices');
if (!in_array('--html',$argv,true)) {
    echo "Home price, inventory transitions, bilingual links and offer actions passed.\n";
    exit;
}
if (in_array('--detail',$argv,true)) {
    // Compact detail pages have only the current record and can have status-less duplicates.
    $harmat_sales_manager->rows[6]['privateNote']='never-serialize-this';
    $section=harmat_lakas_redesign_render_related();
    check_home(!str_contains($section,'never-serialize-this') && !str_contains($section,'37000000'),'related privacy');
    $compact=$items[1];
    unset($compact['status'], $compact['statusLabel']);
    ?><!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'">
    <body><article>A1-1-L1 <a id="current" href="#opal-contactform-popup">Current</a>
    <a id="stale" href="/property/a1-1-l2/#opal-contactform-popup">Reserved</a>
    <a id="missing" href="/property/a1-1-l99/#opal-contactform-popup">Unknown</a></article>
    <script>
    window.harmatUnifiedSalesData={items:<?=wp_json_encode(array_slice($items,0,3))?>};
    window.harmatOfferApartments=<?=wp_json_encode([$compact])?>;
    </script>
    <?= $section ?>
    <?php harmat_unified_offer_modal_footer();
    exit;
}
if (in_array('--long',$argv,true)) {
    for ($i=8;$i<=54;$i++) $items[]=fixture_unit($i,90000000+$i);
    foreach ([50000000,70000000,90000000] as $i=>$amount) $items[]=fixture_unit(55+$i,$amount);
    $harmat_sales_manager->rows=$items;
    $finder=harmat_lakas_redesign_render();
}
// No host scripts, CRM requests, third-party tags, storage credentials or form submissions.
?><!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'">
<style><?= harmat_lakas_redesign_css() ?></style>
<?php harmat_lakaskereso_comfort_styles(); ?>
<body class="harmat-lakas-redesign-page harmat-lakaskereso-comfort">
<?= $finder ?>
<script id="hd-stock" type="application/json">{"a1-1-l6":{"plan":"/fixture/a1-1-l6.jpg"}}</script>
<script><?php readfile(ABSPATH.'wp-plugins/harmat-lakaskereso-redesign/discovery.js'); ?></script>
<script>
window.harmatOfferApartments=<?=wp_json_encode(array_map(function($item){unset($item['price'],$item['sqmPrice']);return $item;},$items))?>;
<?= harmat_lakas_redesign_js() ?>
</script>
<?php harmat_unified_offer_modal_footer();
harmat_lakaskereso_comfort_script();
