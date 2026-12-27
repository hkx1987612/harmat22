<?php
defined('ABSPATH') || exit;

function harmat_if_table(): string {
    global $wpdb;
    return $wpdb->prefix . 'harmat_inquiry_funnel_v1';
}

// Run once via CLI before activating the loader. No schema writes on web requests.
function harmat_if_install(): bool {
    global $wpdb;
    if (!defined('WP_CLI') || !WP_CLI || get_option('harmat_if_launch_v1')) return false;
    $table = harmat_if_table();
    $ok = $wpdb->query("CREATE TABLE {$table} (
        sid char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        started bigint unsigned NOT NULL,
        touched bigint unsigned NOT NULL,
        device varchar(8) CHARACTER SET ascii NOT NULL,
        mask tinyint unsigned NOT NULL,
        PRIMARY KEY (sid), KEY started (started)
    ) ENGINE=InnoDB");
    return $ok !== false && add_option('harmat_if_launch_v1', time(), '', false);
}

function harmat_if_policy(): string {
    return function_exists('hm_legal_policy_version_20260601') ? hm_legal_policy_version_20260601() : '';
}

function harmat_if_same_site($request): bool {
    return $request->get_method() === 'POST'
        && $request->get_header('origin') === 'https://harmat22.hu'
        && in_array($request->get_header('sec-fetch-site'), [null, '', 'same-origin'], true);
}

function harmat_if_allowed($request): bool {
    $raw = $_COOKIE['harmat_cookie_consent_v1'] ?? '';
    $cookie = is_string($raw) ? json_decode(wp_unslash($raw), true) : null;
    $policy = harmat_if_policy();
    return $policy !== '' && ($cookie['policyVersion'] ?? '') === $policy
        && ($cookie['analytics'] ?? false) === true && !is_user_logged_in()
        && $request->get_header('dnt') !== '1' && $request->get_header('sec-gpc') !== '1'
        && !preg_match('~bot|spider|crawler|headless|preview|lighthouse~i', (string)$request->get_header('user-agent'));
}

function harmat_if_sid(string $token): string {
    return hash_hmac('sha256', 'hif-v1:' . $token, wp_salt('auth'));
}

// Cumulative bits make duplicate or out-of-order beacons idempotent. No contact values or lead IDs.
function harmat_if_store($token, $device, $mask, bool $saved): bool {
    global $wpdb;
    if (!is_string($token) || !preg_match('/^[a-f0-9]{32}$/D', $token)
        || !in_array($device, ['mobile','desktop','other'], true)
        || !in_array($mask, $saved ? [2,3,6,7] : [1,2,3,6,7], true)) return false;
    $now = time();
    $bits = $mask | ($saved ? 8 : 0);
    $prior = $wpdb->suppress_errors(true);
    try {
        $table = harmat_if_table();
        return false !== $wpdb->query($wpdb->prepare(
            "INSERT INTO {$table} (sid,started,touched,device,mask) VALUES (%s,%d,%d,%s,%d)
             ON DUPLICATE KEY UPDATE touched=GREATEST(touched,%d), mask=(mask | %d)",
            harmat_if_sid($token), $now, $now, $device, $bits, $now, $bits
        ));
    } finally { $wpdb->suppress_errors($prior); }
}

// Aggregate only: never join a featured click to a visitor token or a lead.
function harmat_if_featured_click(array $body): void {
    global $wpdb;
    $code = $body['featured'] ?? null;
    $device = $body['device'] ?? null;
    if (count($body) !== 2 || !is_string($code) || !preg_match('/^A[1-4]-(F|[1-9])-L[0-9]{1,2}$/D', $code)
        || !in_array($device, ['mobile','desktop','other'], true)
        || !function_exists('harmat_home_family_units') || !isset(harmat_home_family_units()[$code])) return;
    $key = 'harmat_featured_' . harmat_if_day(time()) . '_' . $code . '_' . $device;
    $wpdb->query($wpdb->prepare(
        "INSERT INTO {$wpdb->options} (option_name, option_value, autoload) VALUES (%s, '1', 'no')
         ON DUPLICATE KEY UPDATE option_value = CAST(option_value AS UNSIGNED) + 1", $key
    ));
}

function harmat_if_event($request) {
    global $wpdb;
    if (!harmat_if_same_site($request) || strlen($request->get_body()) > 256) return new WP_REST_Response(null, 204);
    $body = $request->get_json_params();
    if (isset($body['forget']) && is_string($body['forget']) && preg_match('/^[a-f0-9]{32}$/D', $body['forget'])) {
        $wpdb->delete(harmat_if_table(), ['sid'=>harmat_if_sid($body['forget'])], ['%s']);
    } elseif (harmat_if_allowed($request) && is_array($body)) {
        if (array_key_exists('featured', $body)) {
            harmat_if_featured_click($body);
        } else {
            harmat_if_store($body['token'] ?? '', $body['device'] ?? '', $body['mask'] ?? null, false);
        }
    }
    return new WP_REST_Response(null, 204);
}

add_action('rest_api_init', static function () {
    register_rest_route('harmat-funnel/v1', '/step', [
        'methods'=>'POST', 'permission_callback'=>'__return_true', 'callback'=>'harmat_if_event',
    ]);
});

// Read the result after the existing CRM handler; never change the request, response or ads callback.
function harmat_if_after_save($response, $handler, $request) {
    if ($request->get_route() !== '/harmat-sales-manager/v1/offer' || !($response instanceof WP_REST_Response)) return $response;
    try {
        $body = $response->get_data();
        if ($response->get_status() === 200 && ($body['success'] ?? false) === true && empty($body['ignored'])
            && (int)($body['id'] ?? 0) > 0 && harmat_if_same_site($request) && harmat_if_allowed($request)) {
            $meta = $request->get_body_params()['_hif_session'] ?? null;
            if (is_string($meta) && preg_match('/^([a-f0-9]{32}):(mobile|desktop|other):([2367])$/D', $meta, $m)) {
                harmat_if_store($m[1], $m[2], (int)$m[3], true);
            }
        }
    } catch (Throwable $ignored) {
        // Analytics is optional. Do not retry a successful submission or log the form.
    }
    return $response;
}
add_filter('rest_request_after_callbacks', 'harmat_if_after_save', 99, 3);

add_action('wp_footer', static function () {
    if (is_user_logged_in() || !function_exists('harmat_unified_offer_modal_is_public_page')
        || !harmat_unified_offer_modal_is_public_page() || !harmat_if_policy()
        || is_preview() || is_feed() || is_embed()) return;
    // On the homepage the very first touch may navigate. Bind before Flying Scripts waits for input.
    $type = is_front_page() ? ' type="application/javascript"' : '';
    echo '<script id="harmat-inquiry-funnel"' . $type . ' data-no-optimize="1" data-noptimize="1" data-cfasync="false" data-policy="'
        . esc_attr(harmat_if_policy()) . '" data-endpoint="' . esc_url(rest_url('harmat-funnel/v1/step')) . '">';
    readfile(__DIR__ . '/track.js');
    echo '</script>';
}, 1001);

add_action('wp_scheduled_delete', static function () {
    global $wpdb;
    $wpdb->query($wpdb->prepare('DELETE FROM ' . harmat_if_table() . ' WHERE started < %d', time()-32*86400));
    $prefix = 'harmat_featured_';
    $wpdb->query($wpdb->prepare(
        "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s AND option_name < %s
         AND option_name REGEXP '^harmat_featured_[0-9]{4}-[0-9]{2}-[0-9]{2}_A[1-4]-(F|[1-9])-L[0-9]{1,2}_(desktop|mobile|other)$'",
        $wpdb->esc_like($prefix).'%', $prefix.harmat_if_day(time()-32*86400)
    ));
});

function harmat_if_day(int $ts): string {
    return (new DateTimeImmutable('@'.$ts))->setTimezone(new DateTimeZone('Europe/Budapest'))->format('Y-m-d');
}

function harmat_if_aggregate(array $rows): array {
    $days = [];
    foreach ($rows as $row) {
        $date = harmat_if_day((int)$row['hr']*3600);
        if (!isset($days[$date])) $days[$date] = [
            'date'=>$date, 'mobile'=>[0,0,0,0], 'desktop'=>[0,0,0,0], 'direct'=>[0,0],
            'pending'=>0, 'other'=>0, 'missing'=>0,
        ];
        $day = &$days[$date];
        $n = (int)$row['n'];
        $dev = $row['device'];
        $bits = (int)$row['mask'];
        if (!empty($row['active'])) { $day['pending']+=$n; continue; }
        if (!in_array($dev, ['mobile','desktop'], true)) { $day['other']+=$n; continue; }
        if (($bits & 8) && !($bits & 4)) $day['missing']+=$n;
        if (!($bits & 1)) {
            if ($bits & 8) $day['direct'][$dev==='mobile'?0:1]+=$n;
            continue;
        }
        foreach ([1,3,7,15] as $i=>$required) {
            if (($bits & $required) === $required) $day[$dev][$i]+=$n;
        }
    }
    return $days;
}

// Boundaries are UTC epoch seconds, end exclusive. Only grouped counts leave SQL.
function harmat_if_report(int $from, int $until): array {
    global $wpdb;
    $launch = (int)get_option('harmat_if_launch_v1');
    $now = time();
    $from = max($from, $launch, $now-31*86400);
    $until = min($until,$now+1);
    $table = harmat_if_table();
    $prior = $wpdb->suppress_errors(true);
    try {
        $rows = $wpdb->get_results($wpdb->prepare(
            "SELECT FLOOR(started/3600) AS hr,device,mask, (touched > %d) AS active, COUNT(*) AS n
             FROM {$table} WHERE started >= %d AND started < %d
             GROUP BY hr,device,mask,active ORDER BY hr", $now-1800,$from,$until
        ), ARRAY_A);
        if (!$launch || $wpdb->last_error || !is_array($rows)) return ['ok'=>false];
        return ['ok'=>true,'launch'=>$launch,'from'=>$from,'until'=>$until,'asOf'=>$now,'days'=>harmat_if_aggregate($rows)];
    } finally { $wpdb->suppress_errors($prior); }
}
