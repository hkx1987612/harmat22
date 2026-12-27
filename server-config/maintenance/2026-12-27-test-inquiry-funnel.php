<?php
// CLI fixtures. No production boot, network, real lead or customer record.
if (PHP_SAPI !== 'cli' || defined('ABSPATH')) exit(1);
define('ABSPATH', dirname(__DIR__,2).'/');
define('ARRAY_A','ARRAY_A');
function check_if($ok,$msg){ if(!$ok) throw new RuntimeException($msg); }
function add_action($name,$callback){$GLOBALS['hooks'][$name]=$callback;}
function add_filter(){}
function is_admin(){return false;}
function is_user_logged_in(){return !empty($GLOBALS['caps']);}
function current_user_can($key){return in_array($key,$GLOBALS['caps'],true);}
function wp_doing_ajax(){return false;}
function wp_is_json_request(){return false;}
function hm_legal_policy_version_20260601(){return 'fixture';}
function wp_unslash($s){return $s;}
function wp_salt(){return 'test';}
function esc_attr($s){return htmlspecialchars($s,ENT_QUOTES);}
function esc_url($s){return esc_attr($s);}
function wp_json_encode($v){return json_encode($v,JSON_THROW_ON_ERROR);}
function rest_url($s){return 'https://preview.invalid/wp-json/'.$s;}
function harmat_unified_offer_modal_is_public_page(){return true;}
function harmat_home_family_units(){return ['A1-1-L6'=>[], 'A2-4-L5'=>[]];}
function is_preview(){return false;}
function is_front_page(){return !empty($GLOBALS['test_front']);}
function is_feed(){return false;}
function is_embed(){return false;}
class WP_REST_Response {
    function __construct(public $data,public $status=200){}
    function get_data(){return $this->data;}
    function get_status(){return $this->status;}
}
class EventRequest {
    public $body=[];
    public $headers=['origin'=>'https://harmat22.hu','sec-fetch-site'=>'same-origin'];
    function get_method(){return 'POST';}
    function get_route(){return '/harmat-sales-manager/v1/offer';}
    function get_header($k){return $this->headers[$k]??null;}
    function get_body(){return json_encode($this->body);}
    function get_json_params(){return $this->body;}
    function get_body_params(){return $this->body;}
}
$wpdb=new class {
    public $prefix='test_', $options='test_options', $writes=[];
    function prepare($sql,...$v){return $v;}
    function suppress_errors($v){return false;}
    function query($v){$this->writes[]=$v;return 1;}
    function delete($table,$where){$this->writes[]=$where;}
};
require ABSPATH.'wp-mu-plugins/zz-harmat-inquiry-funnel.php';
$caps=[];
$token=str_repeat('a',32);
$req=new EventRequest();
$req->body=['token'=>$token,'device'=>'mobile','mask'=>1];
harmat_if_event($req);
$_COOKIE['harmat_cookie_consent_v1']='{"analytics":true,"policyVersion":"fixture"}';
$req->headers['dnt']='1';
harmat_if_event($req);
unset($req->headers['dnt']);
$req->headers['origin']='https://other.invalid';
harmat_if_event($req);
$req->headers['origin']='https://harmat22.hu';
$req->body['mask']=15;
harmat_if_event($req);
check_if(!$wpdb->writes,'unconsented, DNT, foreign or saved beacon');
$req->body['mask']=7;
harmat_if_event($req);
check_if(count($wpdb->writes)===1 && $wpdb->writes[0][4]===7 && $wpdb->writes[0][0]!==$token,'valid step');
$req->body=['_hif_session'=>$token.':mobile:7','your-name'=>'Never retain this'];
foreach([['success'=>false],['success'=>true,'id'=>0],['success'=>true,'ignored'=>true,'id'=>3]] as $body){
    $response=new WP_REST_Response($body);
    check_if(harmat_if_after_save($response,null,$req)===$response,'original response');
}
check_if(count($wpdb->writes)===1,'invalid response');
$res=new WP_REST_Response(['success'=>true,'id'=>123]);
check_if(harmat_if_after_save($res,null,$req)===$res && count($wpdb->writes)===2 && $wpdb->writes[1][4]===15,'true save');
check_if(!str_contains(json_encode($wpdb->writes),'Never retain'),'privacy');
$pick=new EventRequest();
$valid=['featured'=>'A1-1-L6','device'=>'mobile'];
foreach ([['featured'=>'A2-2-L7'], ['featured'=>[]], ['device'=>'tablet'], ['token'=>$token], ['mask'=>1]] as $diff) {
    $pick->body=$diff+$valid;
    harmat_if_event($pick);
}
$pick->body=$valid;
foreach (['sec-gpc'=>'1','dnt'=>'1','origin'=>'https://example.invalid','user-agent'=>'preview'] as $name=>$value) {
    $denied=clone $pick;
    $denied->headers[$name]=$value;
    harmat_if_event($denied);
}
$consent=$_COOKIE['harmat_cookie_consent_v1'];
unset($_COOKIE['harmat_cookie_consent_v1']);
harmat_if_event($pick);
$_COOKIE['harmat_cookie_consent_v1']=$consent;
check_if(count($wpdb->writes)===2,'rejected featured clicks');
harmat_if_event($pick);
$pick->body=['featured'=>'A2-4-L5','device'=>'desktop'];
harmat_if_event($pick);
$prefix='harmat_featured_'.harmat_if_day(time()).'_';
check_if(array_slice($wpdb->writes,2)===[[$prefix.'A1-1-L6_mobile'],[$prefix.'A2-4-L5_desktop']],'anonymous click key');
if (in_array('--tracker',$argv,true)) { $hooks['wp_footer'](); exit; }
$test_front=true;
ob_start();
$hooks['wp_footer']();
check_if(str_contains(ob_get_clean(), 'id="harmat-inquiry-funnel" type="application/javascript"'), 'first touch on home');
$test_front=false;
$_GET['view']='traffic';
$_SERVER=['REQUEST_METHOD'=>'GET','REQUEST_URI'=>'/sales/?view=traffic'];
check_if(!harmat_if_manager_view(),'anonymous access');
$caps=['harmat_view_sales'];
check_if(!harmat_if_manager_view(),'staff access');
$caps[]='harmat_manage_sales';
check_if(harmat_if_manager_view(),'manager access');
$_GET['view']='inquiries';
check_if(!harmat_if_manager_view(),'other CRM views');
$end=strtotime('2026-12-26 12:00:00 UTC');
$rows=[];
for($n=0;$n<30;$n++) {
    foreach(['mobile'=>[80,20,10,2],'desktop'=>[40,14,9,3]] as $device=>$v){
        foreach ([1,3,7,15] as $idx=>$mask) {
            $rows[]=['hr'=>intdiv($end,3600)-$n*24,'device'=>$device,'mask'=>$mask,'n'=>$v[$idx]-($v[$idx+1]??0),'active'=>0];
        }
    }
}
foreach([['mobile',14,0],['desktop',11,0],['other',1,0],['desktop',15,1]] as [$device,$mask,$active])
    $rows[]=['hr'=>intdiv($end,3600),'device'=>$device,'mask'=>$mask,'n'=>1,'active'=>$active];
$data=harmat_if_aggregate($rows);
$last=$data['2026-12-26'];
check_if($last['mobile']===[80,20,10,2] && $last['desktop']===[41,15,9,3] && $last['direct']===[1,0] &&
    $last['other']===1 && $last['pending']===1 && $last['missing']===1,'cohort metrics');
check_if(harmat_if_day(strtotime('2026-12-31 23:01:00 UTC'))==='2027-01-01','Budapest time');
$lang=in_array('--hu',$argv,true)?'hu':'zh';
$mock='<body data-sales-lang="'.$lang.'"><section id="sales-traffic-overview"><div class="harmat-sales-traffic-pages"></div></section><details class="harmat-sales-report-details"></details></body>';
$report=['ok'=>true,'launch'=>$end-29*86400,'asOf'=>$end,'days'=>$data];
$markup=harmat_if_insert($mock,$report);
check_if(substr_count($markup,'id="harmat-inquiry-report"')===1 && !str_contains($markup,'DEMO'),'embed');
if (in_array('--report',$argv,true)) echo $markup;
else echo "PASS: privacy, manager scope, save gate, reporting, incomplete saves, direct, pending, Budapest, embed\n";
