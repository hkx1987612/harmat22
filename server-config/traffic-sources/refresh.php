<?php
// Operator-initiated WP-CLI read. Publish only on explicit "publish" argument.
if (PHP_SAPI !== 'cli' || !defined('WP_CLI') || !WP_CLI) exit(1);
require_once __DIR__ . '/harmat-traffic-sources.php';

$property = getenv('HARMAT_GA4_PROPERTY_ID');
$stream = getenv('HARMAT_GA4_WEB_STREAM_ID');
$token = getenv('HARMAT_GA4_ACCESS_TOKEN');
if (!preg_match('/\A[0-9]{1,16}\z/', (string) $property) || !preg_match('/\A[0-9]{1,16}\z/', (string) $stream)
    || !is_string($token) || $token === '' || preg_match('/[\x00-\x20]/', $token)) {
    WP_CLI::error('GA4 property, web stream and temporary read-only access token are required.');
}

$zone = new DateTimeZone('Europe/Budapest');
$today = new DateTimeImmutable('today', $zone);
$snapshot = array('date' => $today->format('Y-m-d'), 'ranges' => array());
foreach (HARMAT_TRAFFIC_DAYS as $days) {
    $start = $today->modify('-' . ($days - 1) . ' days');
    $body = array(
        'dateRanges' => array(array('startDate' => $start->format('Y-m-d'), 'endDate' => $snapshot['date'])),
        'dimensions' => array_map(static function($name) { return array('name' => $name); },
            array('sessionSource', 'sessionMedium', 'sessionDefaultChannelGroup')),
        'metrics' => array(array('name' => 'sessions')),
        'dimensionFilter' => array('filter' => array('fieldName' => 'streamId',
            'stringFilter' => array('matchType' => 'EXACT', 'value' => $stream))),
        'limit' => 10000,
    );
    $response = wp_remote_post('https://analyticsdata.googleapis.com/v1beta/properties/' . $property . ':runReport', array(
        'headers' => array('Authorization' => 'Bearer ' . $token, 'Content-Type' => 'application/json'),
        'body' => wp_json_encode($body), 'redirection' => 0, 'timeout' => 15,
        'limit_response_size' => 4194304,
    ));
    if (is_wp_error($response) || wp_remote_retrieve_response_code($response) !== 200) {
        WP_CLI::error('GA4 read failed. Existing snapshot preserved.');
    }
    $report = json_decode(wp_remote_retrieve_body($response), true);
    $counts = is_array($report) ? harmat_traffic_report_counts($report) : null;
    if ($counts === null) WP_CLI::error('GA4 report incomplete or not in Budapest time. Existing snapshot preserved.');
    $snapshot['ranges'][$days] = $counts;
}
if (($args[0] ?? '') !== 'publish') {
    WP_CLI::success('All three GA4 reports verified. Dry run: no WordPress data changed.');
    return;
}
if (!update_option(HARMAT_TRAFFIC_OPTION, $snapshot, false) && get_option(HARMAT_TRAFFIC_OPTION) !== $snapshot) {
    WP_CLI::error('Aggregate snapshot not saved.');
}
WP_CLI::success('Shared web and Android aggregate snapshot updated.');
