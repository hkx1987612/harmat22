<?php
// Synthetic public rows only. Exercise each substitution without a WordPress database.
if (PHP_SAPI !== 'cli' || defined('ABSPATH')) exit(1);
define('ABSPATH', dirname(__DIR__,2).'/');
function add_action() {}
function home_url($path) { return 'https://harmat22.hu'.$path; }
function get_post($id) {
    return (object)['ID'=>$id, 'post_status'=>'publish', 'post_type'=>'property', 'post_password'=>''];
}
function get_post_meta() { return ''; }
function hm_migrated_property_floorplan_image_from_uploads($code) {
    return 'https://harmat22.hu/wp-content/uploads/'.$code.'.jpg';
}
require ABSPATH.'wp-mu-plugins/zz-harmat-home-family.php';
function expect_picks($rows,$codes) {
    $harmat_home_family_units=harmat_home_family_units($rows);
    if (array_keys($harmat_home_family_units)!==$codes) throw new RuntimeException('Unexpected selection');
    $markup=include ABSPATH.'wp-mu-plugins/harmat-home-family/body-showroom.php';
    if (substr_count($markup,'data-status="current"')!==count($codes)) throw new RuntimeException('Missing card');
    foreach ($codes as $code) {
        if (substr_count($markup,'data-code="'.$code.'"')!==1 ||
            substr_count($markup,'href="'.home_url('/property/'.strtolower($code).'/').'"')!==2 ||
            !str_contains($markup,'uploads/'.$code.'.jpg')) throw new RuntimeException('Mismatched plan or detail');
    }
    if (str_contains($markup,'secret-note')) throw new RuntimeException('Unexpected field');
}
$first=['A1-1-L6','A1-4-L5','A4-F-L3','A2-2-L1','A1-3-L2','A1-1-L8'];
$next=['A2-1-L6','A2-4-L5','A3-F-L3','A3-2-L1','A2-3-L2','A2-1-L8'];
$rows=[];
foreach (array_merge($first,$next) as $index=>$code) {
    $rows[]=['id'=>$index+1,'title'=>$code,'status'=>'current','hidePrice'=>false,'rooms'=>2,'salesArea'=>55,
        'url'=>home_url('/property/'.strtolower($code).'/'),'price'=>60000000,'private'=>'secret-note'];
}
expect_picks(array_reverse($rows),$first);
foreach ($first as $i=>$code) {
    foreach ([['status'=>'reserved'],['status'=>'sold'],['hidePrice'=>true],['price'=>0],['url'=>home_url('/')]] as $change) {
        $test=$rows;
        $test[$i]=array_replace($rows[$i],$change);
        expect_picks($test,array_replace($first,[$i=>$next[$i]]));
        $test[$i+6]['status']='reserved';
        expect_picks($test,array_values(array_diff($first,[$code])));
    }
}
expect_picks([],[]);
echo "Curated, replaced, suppressed and empty homepage selections passed.\n";
