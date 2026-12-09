<?php
define('ABSPATH', __DIR__);
define('DAY_IN_SECONDS', 86400);
function add_action(...$ignored): void {}
function user_can($id, $cap): bool { return $id === 7 && $cap === 'harmat_manage_sales' && $GLOBALS['manager']; }
function get_userdata($id) { return $id === 7 ? (object) array('user_pass' => $GLOBALS['password']) : false; }
function wp_salt($scheme): string { return 'offline-fixture-salt'; }
function wp_parse_auth_cookie($ignored, $scheme): array { return $GLOBALS['cookie']; }
function wp_validate_auth_cookie($ignored, $scheme): int { return $GLOBALS['verified_user']; }
function get_user_meta($id, $name, $single) { return $GLOBALS['meta'][$id][$name] ?? ''; }
function update_user_meta($id, $name, $value): bool { $GLOBALS['meta'][$id][$name] = $value; return true; }
function get_posts($query): array {
    check($query['post_type'] === 'harmat_offer_lead' && $query['fields'] === 'ids'
        && $query['meta_value'] === 'WEB-' && $query['posts_per_page'] === 1, 'Only the last persisted website inquiry ID');
    return array($GLOBALS['cursor']);
}
class WP_Session_Tokens {
    public static function get_instance($uid) { return new WP_User_Meta_Session_Tokens(); }
}
class WP_User_Meta_Session_Tokens extends WP_Session_Tokens {}
function check($condition, $why): void { if (!$condition) throw new RuntimeException($why); }

require __DIR__.'/harmat-mobile-inquiry-notices.php';
$now = 2000000000;
$cursor = 100;
$manager = true;
$password = 'fixture-original-password-hash';
$verified_user = 7;
$cookie = array('token' => 'offline-session-token', 'expiration' => $now + 7200);
$session = hash('sha256', $cookie['token']);
$meta = array(7 => array('session_tokens' => array($session => array('expiration' => $now + 3600))));

check(harmat_notice_pair(8, $now)[0] === 403, 'Staff or unauthorized account cannot pair');
$verified_user = 0;
check(harmat_notice_pair(7, $now)[0] === 401, 'Pairing authenticates the actual logged-in cookie');
$verified_user = 7;
[$status, $first] = harmat_notice_pair(7, $now);
check($status === 200 && $first['cursor'] === 100 && $first['expires'] === $now + 3600, 'Initial cursor and server expiry');
check(!str_contains(json_encode($meta[7][HARMAT_NOTICE_META]), explode('.', $first['token'])[1]), 'Store digest, not a bearer token');
$cursor = 101;
check(harmat_notice_read($first['token'], $now) === array(200, array('cursor' => 101)), 'Read no customer details');
check(harmat_notice_read($first['token'].'0', $now)[0] === 401, 'Reject invalid token');
check(harmat_notice_read($first['token'], $now + 3600)[0] === 401, 'Honor server expiry');
$manager = false;
check(harmat_notice_read($first['token'], $now)[0] === 401, 'Honor role revocation');
$manager = true;
$password = 'fixture-changed-password-hash';
check(harmat_notice_read($first['token'], $now)[0] === 401, 'Honor password change');
$password = 'fixture-original-password-hash';
unset($meta[7]['session_tokens'][$session]);
check(harmat_notice_read($first['token'], $now)[0] === 401, 'Honor logout');
$meta[7]['session_tokens'][$session] = array('expiration' => $now + 3600);
[$status, $next] = harmat_notice_pair(7, $now);
check($status === 200 && harmat_notice_read($first['token'], $now)[0] === 401 && harmat_notice_read($next['token'], $now)[0] === 200,
    'Pairing another installation invalidates the previous notice token');
echo "PASS notice pairing, read-only cursor, data minimization, expiry and revocation\n";
