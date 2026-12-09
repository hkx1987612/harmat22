<?php
/**
 * Plugin Name: Harmat CRM mobile inquiry notices
 * Description: Optional, manager-only device pairing and a read-only website inquiry cursor.
 */
defined('ABSPATH') || exit;

const HARMAT_NOTICE_META = '_harmat_mobile_inquiry_notice_v1';

function harmat_notice_manager(int $user_id): bool {
    return $user_id > 0 && (user_can($user_id, 'harmat_manage_sales') || user_can($user_id, 'manage_options'))
        && !get_user_meta($user_id, '_harmat_must_change_password', true);
}

function harmat_notice_cursor(): int {
    $ids = get_posts(array('post_type' => 'harmat_offer_lead', 'post_status' => array('private', 'publish'),
        'fields' => 'ids', 'posts_per_page' => 1, 'orderby' => 'ID', 'order' => 'DESC',
        'meta_key' => '_harmat_offer_crm_code', 'meta_value' => 'WEB-', 'meta_compare' => 'LIKE'));
    return (int) ($ids[0] ?? 0);
}

function harmat_notice_session_expiry(int $user_id, string $verifier): int {
    if (get_class(WP_Session_Tokens::get_instance($user_id)) !== WP_User_Meta_Session_Tokens::class) return 0;
    $sessions = get_user_meta($user_id, 'session_tokens', true);
    $session = is_array($sessions) ? ($sessions[$verifier] ?? null) : null;
    return is_array($session) ? (int) ($session['expiration'] ?? 0) : (is_int($session) ? $session : 0);
}

function harmat_notice_password_verifier(int $user_id): string {
    $user = get_userdata($user_id);
    return $user ? hash_hmac('sha256', $user->user_pass, wp_salt('auth')) : '';
}

function harmat_notice_pair(int $uid, int $now): array {
    if (!harmat_notice_manager($uid)) return array(403, array('error' => 'manager_required'));
    $cookie = wp_parse_auth_cookie('', 'logged_in');
    if (!is_array($cookie) || empty($cookie['token']) || empty($cookie['expiration'])
        || (int) wp_validate_auth_cookie('', 'logged_in') !== $uid) {
        return array(401, array('error' => 'session_required'));
    }
    $verifier = hash('sha256', $cookie['token']);
    $expires = min((int) $cookie['expiration'], harmat_notice_session_expiry($uid, $verifier), $now + 14 * DAY_IN_SECONDS);
    $password = harmat_notice_password_verifier($uid);
    if ($expires <= $now || $password === '') return array(401, array('error' => 'session_required'));
    $secret = bin2hex(random_bytes(32));
    $record = array('verifier' => hash('sha256', $secret), 'session' => $verifier, 'password' => $password, 'expires' => $expires);
    if (!update_user_meta($uid, HARMAT_NOTICE_META, $record)) return array(503, array('error' => 'pairing_unavailable'));
    return array(200, array('token' => $uid.'.'.$secret, 'cursor' => harmat_notice_cursor(), 'expires' => $expires));
}

function harmat_notice_read(string $token, int $now): array {
    $invalid = array(401, array('error' => 'unpaired'));
    if (!preg_match('/\A([1-9][0-9]{0,9})\.([0-9a-f]{64})\z/', $token, $parts)) return $invalid;
    $uid = (int) $parts[1];
    $record = get_user_meta($uid, HARMAT_NOTICE_META, true);
    if (!is_array($record) || !hash_equals((string) ($record['verifier'] ?? ''), hash('sha256', $parts[2]))
        || (int) ($record['expires'] ?? 0) <= $now || !harmat_notice_manager($uid)
        || harmat_notice_session_expiry($uid, (string) ($record['session'] ?? '')) <= $now
        || !hash_equals((string) ($record['password'] ?? ''), harmat_notice_password_verifier($uid))) return $invalid;
    return array(200, array('cursor' => harmat_notice_cursor()));
}

function harmat_notice_route(): void {
    if (wp_parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) !== '/sales/'
        || ($_GET['harmat_mobile_notice'] ?? null) !== '1') return;
    nocache_headers();
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (!is_ssl() || ($_SERVER['HTTP_X_HARMAT_APP_NOTICE'] ?? '') !== 'v1'
        || ($origin !== '' && $origin !== 'https://harmat22.hu')
        || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
        wp_send_json(array('error' => 'not_allowed'), 403);
    }
    $method = $_SERVER['REQUEST_METHOD'] ?? '';
    if ($method === 'POST' && is_user_logged_in()) {
        [$status, $payload] = harmat_notice_pair(get_current_user_id(), time());
    } elseif ($method === 'GET') {
        [$status, $payload] = harmat_notice_read($_SERVER['HTTP_X_HARMAT_NOTICE_TOKEN'] ?? '', time());
    } else {
        $status = $method === 'POST' ? 401 : 405;
        $payload = array('error' => 'not_allowed');
    }
    wp_send_json($payload, $status);
}

add_action('template_redirect', 'harmat_notice_route', -900);
