<?php
declare(strict_types=1);
namespace Harmat\Finance;
defined('ABSPATH') || exit;

function allowed(array $ids): bool {
    if (!is_user_logged_in() || !current_user_can('manage_options')) return false;
    $u = wp_get_current_user();
    return in_array('administrator', (array)$u->roles, true)
        && isset($ids[(int)$u->ID])
        && hash_equals((string)$ids[(int)$u->ID], hash('sha256', (string)$u->user_login));
}

function headersFor(bool $inner, string $nonce): void {
    nocache_headers();
    header('Cache-Control: private, no-store, no-cache, max-age=0, must-revalidate');
    header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
    header('Cross-Origin-Resource-Policy: same-origin');
    header('X-Frame-Options: '.($inner ? 'SAMEORIGIN' : 'DENY'));
    $rules = $inner
        ? "frame-ancestors 'self'; sandbox allow-scripts allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox; script-src 'unsafe-inline' blob:; form-action 'none'; worker-src blob:;"
        : "frame-ancestors 'none'; frame-src 'self'; script-src 'nonce-{$nonce}'; form-action 'self'; connect-src 'self';";
    header("Content-Security-Policy: default-src 'none'; base-uri 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; ".$rules);
    header('Content-Type: text/html; charset=UTF-8');
}

function info(string $dir): ?array {
    $v = json_decode((string)@file_get_contents($dir.'/current.json'), true);
    if (!is_array($v) || !preg_match('/^[a-f0-9]{64}$/D', $v['sha']??'')
        || !preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/D',$v['time']??'')
        || !is_file($dir.'/'.$v['sha'].'.html.gz')) return null;
    return ['sha'=>$v['sha'], 'time'=>$v['time']];
}
