<?php
// Invoked by the local, synthetic CRM harness only. Never deploy this file.
if (PHP_SAPI !== 'cli' || !isset($root, $options)) exit(1);
require __DIR__ . '/harmat-traffic-sources.php';

$report = array(
    'kind' => 'analyticsData#runReport',
    'dimensionHeaders' => array_map(static function($name) { return array('name' => $name); },
        array('sessionSource', 'sessionMedium', 'sessionDefaultChannelGroup')),
    'metricHeaders' => array(array('name' => 'sessions')),
    'metadata' => array('timeZone' => 'Europe/Budapest'),
);
$examples = array(
    array('google', 'organic', 'Organic Search', 36), array('google', 'cpc', 'Paid Search', 24),
    array('facebook', 'paid_social', 'Paid Social', 12), array('facebook', 'organic_social', 'Organic Social', 6),
    array('m.facebook.com', 'referral', 'Organic Social', 3), array('youtube', 'paid_video', 'Paid Video', 8),
    array('ingatlan.com', 'referral', 'Referral', 5), array('(direct)', '(none)', 'Direct', 11),
    array('(not set)', '(not set)', 'Unassigned', 2), array('google', 'cpc', 'Cross-network', 3),
);
$snapshot = array('date' => current_time('Y-m-d'), 'ranges' => array());
foreach (array(1 => 1, 7 => 4, 30 => 11) as $days => $multiple) {
    $report['rows'] = array_map(static function($row) use ($multiple) {
        return array(
            'dimensionValues' => array_map(static function($value) { return array('value' => $value); }, array_slice($row, 0, 3)),
            'metricValues' => array(array('value' => (string) ($row[3] * $multiple))),
        );
    }, $examples);
    $report['rowCount'] = count($report['rows']);
    $snapshot['ranges'][$days] = harmat_traffic_report_counts($report);
}
check($snapshot['ranges'][7] === array(
    'google_search' => 144, 'google_paid' => 96, 'facebook_paid' => 48, 'facebook_organic' => 24,
    'facebook_unknown' => 12, 'youtube' => 32, 'portal' => 20, 'other' => 12, 'unknown' => 52,
), 'GA4 sessions grouped without inventing ad attribution');
$partial = $report;
$partial['rowCount']++;
check(harmat_traffic_report_counts($partial) === null, 'Incomplete reports do not become totals');
$partial = $report;
$partial['metadata']['subjectToThresholding'] = true;
check(harmat_traffic_report_counts($partial) === null, 'Thresholded data does not become zero visits');
$wrong = $report;
$wrong['metadata']['timeZone'] = 'UTC';
check(harmat_traffic_report_counts($wrong) === null, 'Budapest data boundary is explicit');
check(harmat_traffic_report_counts(array()) === null, 'Transport failures are not zero visits');
$options[HARMAT_TRAFFIC_OPTION] = $snapshot;
foreach (array('guest', 'staff') as $mode) {
    check(harmat_traffic_sources_html('', 'zh') === '', 'No aggregate data without manager access');
}
$mode = 'manager';
$options[HARMAT_TRAFFIC_OPTION]['date'] = '2000-01-01';
check(!str_contains(harmat_traffic_sources_html('', 'zh'), 'data-channel='), 'Stale data is not displayed as today');
$options[HARMAT_TRAFFIC_OPTION] = $snapshot;
$GLOBALS['fixture_filters']['harmat_sales_traffic_sources_html'] = 'harmat_traffic_sources_html';
