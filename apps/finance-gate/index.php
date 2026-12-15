<?php
declare(strict_types=1);
namespace Harmat\Finance;
ini_set('display_errors','0');
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if (!in_array($method, ['HEAD','GET','POST'], true)) { http_response_code(405); exit; }
if (!defined('DONOTCACHEPAGE')) define('DONOTCACHEPAGE',true);
if (!defined('WP_USE_THEMES')) define('WP_USE_THEMES',false);
if (!defined('DISABLE_WP_CRON')) define('DISABLE_WP_CRON',true);
require dirname(__DIR__).'/wp-load.php';
require __DIR__.'/access.php';
$dir = dirname(__DIR__,2).'/harmat-finance-private';
$config = json_decode((string)@file_get_contents($dir.'/access.json'),true);
$origin = untrailingslashit(home_url('/'));
$button = $_POST['action'] ?? '';
$inner = $method==='POST' && $button==='report';
$nonce = base64_encode(random_bytes(24));
headersFor($inner,$nonce);
if (!is_ssl() || $origin!=='https://harmat22.hu' || ($_SERVER['HTTP_HOST']??'')!=='harmat22.hu') {
    http_response_code(403); exit;
}
$ok = allowed(is_array($config) ? $config : []);
$base = $origin.'/finance/';
if ($method==='POST') {
    if (!$ok || ($_SERVER['HTTP_ORIGIN']??'')!==$origin ||
        !is_string($_POST['ticket']??null) || !wp_verify_nonce($_POST['ticket'],'hm-finance-v1')) {
        http_response_code(403);
        exit('登录已失效，请重新登录。');
    }
    $v = info($dir);
    if ($button==='status') {
        header('Content-Type: application/json; charset=utf-8');
        echo wp_json_encode($v);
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
    echo $html;
    exit;
}
if (!$ok && is_user_logged_in()) http_response_code(403);
if ($method==='HEAD') exit;
$zh = ($_GET['lang']??'')==='zh' || (!isset($_GET['lang']) && str_starts_with(strtolower($_SERVER['HTTP_ACCEPT_LANGUAGE']??''),'zh'));
$login = wp_login_url($base);
$logout = wp_logout_url($base);
$ticket = $ok ? wp_create_nonce('hm-finance-v1') : '';
require __DIR__.'/screen.php';
