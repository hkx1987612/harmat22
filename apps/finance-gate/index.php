<?php
declare(strict_types=1);
namespace Harmat\Finance;
ini_set('display_errors','0');
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if (!in_array($method, ['HEAD','GET','POST'], true)) { http_response_code(405); exit; }
if (!defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE',true);
if (!defined('WP_USE_THEMES')) define('WP_USE_THEMES',false);
if (!defined('DISABLE_WP_CRON')) define('DISABLE_WP_CRON',true);
$financePassword=is_string($_POST['pwd']??null)?$_POST['pwd']:'';
unset($_POST['pwd'],$_REQUEST['pwd']);
require dirname(__DIR__).'/wp-load.php';
require __DIR__.'/access.php';
require __DIR__.'/signin.php';
$dir=dirname(__DIR__,2).'/harmat-finance-private';
$auth=$dir.'/login';
$config=json_decode((string)@file_get_contents($dir.'/access.json'),true);
$ids=is_array($config)?$config:[];
$origin=untrailingslashit(home_url('/'));
$button=$_POST['action']??'';
$inner=$method==='POST'&&$button==='report';
$nonce=base64_encode(random_bytes(24));
headersFor($inner,$nonce);
if(!is_ssl()||$origin!=='https://harmat22.hu'||($_SERVER['HTTP_HOST']??'')!=='harmat22.hu'){
    http_response_code(403);exit;
}
if($method==='HEAD')exit;
$token=is_string($_COOKIE[COOKIE_NAME]??null)?$_COOKIE[COOKIE_NAME]:'';
$reader=loadMember($auth);
$ok=active($auth,$token,$ids,$reader);
$error='';
$wait=0;
$name='';
if(!preg_match('/^[a-f0-9]{64}$/D',$token)){
    $token=bin2hex(random_bytes(32));
    cookie($token,0);
}
$ticket=digest(($ok?'report:':'signin:').$token);
if($method==='POST'){
    if(($_SERVER['HTTP_ORIGIN']??'')!==$origin || !is_string($_POST['ticket']??null)
        || !hash_equals($ticket,$_POST['ticket'])){
        http_response_code(403);
        if($button!=='signin')exit('登录已失效，请重新登录。');
        $error='页面已过期，请重新登录。';
    }elseif($button==='signin'&&!$ok){
        $name=is_string($_POST['log']??null)?trim(wp_unslash($_POST['log'])):'';
        try{
            $result=attempt($auth,$name,$financePassword,$reader,$ids);
            if(isset($result['wait'])){
                http_response_code(429);
                $wait=$result['wait'];
                header('Retry-After: '.$wait);
                $error='账号已锁定，'.sprintf('%02d:%02d',intdiv($wait,60),$wait%60).' 后可重新登录。';
            }elseif(isset($result['throttle'])){
                http_response_code(429);
                $error='登录次数过多，请在 10 分钟后重试。';
            }elseif(isset($result['identity'])){
                startView($auth,$result['identity']);
                header('Location: /finance/',true,303);
                exit;
            }else{
                http_response_code(401);
                $error='账号或密码不正确，还可尝试 '.$result['remaining'].' 次。';
            }
        }catch(\Throwable){
            http_response_code(503);$error='登录服务暂不可用，请稍后重试。';
        }
    }elseif(!$ok){
        http_response_code(403);exit('登录已失效，请重新登录。');
    }elseif($button==='signout'){
        endView($auth,$token);
        header('Location: /finance/',true,303);
        exit;
    }else{
        $v = info($dir);
        if ($button==='status') {
            header('Content-Type: application/json; charset=utf-8');
            echo wp_json_encode($v);
            exit;
        }
        if (in_array($button,['assistant','interpret','transcribe'],true)) {
            header('Content-Type: application/json; charset=utf-8');
            if (!$v || $v['sha']!==($_POST['version']??'')) {
                http_response_code(409);exit('null');
            }
            $summary=@file_get_contents($dir.'/'.$v['sha'].'.assistant.json',false,null,0,65536);
            $data=$summary && strlen($summary)<65536 ? json_decode($summary,true,16) : null;
            if (($data['schema']??null)!==1 || ($data['sha']??null)!==$v['sha']
                || ($data['time']??null)!==$v['time'] || !preg_match('/^\d{4}-\d\d-\d\d$/D',$data['day']??'')
                || !hash_equals($v['sha'],(string)@hash_file('sha256',$dir.'/'.$v['sha'].'.html.gz'))) {
                http_response_code(503);exit('null');
            }
            require_once __DIR__.'/interpret.php';
            if ($button==='interpret') respondIntent($dir);
            if ($button==='transcribe') {
                require_once __DIR__.'/transcribe.php';
                respondVoice($dir);
            }
            unset($data['smart'],$data['onlineVoice']);
            if (smartEnabled()) {
                $data['smart']=TERMS;
                $data['onlineVoice']=class_exists('CURLFile') && (bool)ini_get('file_uploads');
            }
            echo wp_json_encode($data);
            exit;
        }
        if (!$inner || !$v || $v['sha']!==($_POST['version']??'')) {
            http_response_code(409);
            exit('报表版本已变更，请刷新。');
        }
        $buf = @file_get_contents($dir.'/'.$v['sha'].'.html.gz');
        if (!$buf || !hash_equals($v['sha'], hash('sha256',$buf)) || !($html = @gzdecode($buf,24000000))) {
            http_response_code(503); exit('版本校验失败，请重新同步。');
        }
        // The signed-in shareholder view has its own actions. Keep the saved authoring
        // artifact and its checksum intact; do not suppress tabs, evidence or chart menus.
        $head=stripos($html,'</head>');
        if ($head!==false) {
            $viewer='<style media="screen">.dashboard-topbar .dashboard-topbar-mode-controls{display:none!important}</style>';
            $html=substr_replace($html,$viewer,$head,0);
        }
        echo $html;
        exit;
    }
}
unset($financePassword);
require __DIR__.($ok?'/screen.php':'/login.php');
