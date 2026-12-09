<?php
/**
 * Plugin Name: Harmat CRM traffic sources
 * Description: Optional manager-only GA4 session aggregates for web and Android.
 */
defined('ABSPATH') || exit;

const HARMAT_TRAFFIC_OPTION = 'harmat_ga4_traffic_sources_v1';
const HARMAT_TRAFFIC_DAYS = array(1, 7, 30);

function harmat_traffic_labels(bool $hu): array {
    return $hu ? array(
        'google_search' => 'Google keresés', 'google_paid' => 'Google keresési hirdetés',
        'facebook_paid' => 'Facebook-hirdetés', 'facebook_organic' => 'Facebook organikus',
        'facebook_unknown' => 'Facebook (nem besorolt)', 'youtube' => 'YouTube',
        'portal' => 'ingatlan.com', 'other' => 'Egyéb forrás', 'unknown' => 'Közvetlen / ismeretlen',
    ) : array(
        'google_search' => 'Google 自然搜索', 'google_paid' => 'Google 搜索广告',
        'facebook_paid' => 'Facebook 广告', 'facebook_organic' => 'Facebook 自然',
        'facebook_unknown' => 'Facebook（付费情况不明）', 'youtube' => 'YouTube',
        'portal' => 'ingatlan.com', 'other' => '其他来源', 'unknown' => '直接访问／来源不明',
    );
}

function harmat_traffic_source_key(string $source, string $medium, string $channel): string {
    $source = strtolower(trim($source));
    $medium = strtolower(trim($medium));
    $channel = strtolower(trim($channel));
    $paid = in_array($channel, array('paid social', 'paid search', 'paid video'), true)
        || in_array($medium, array('cpc', 'ppc', 'paid', 'paid_social', 'paid_video'), true);

    if (in_array($source, array('', '(direct)', '(not set)', '(other)'), true)) return 'unknown';
    if (preg_match('/\A(?:[a-z0-9-]+\.)*facebook\.com\z/', $source)
        || in_array($source, array('facebook', 'fb', 'fb.me'), true)) {
        if ($paid) return 'facebook_paid';
        // A bare referrer does not establish whether the originating placement was paid.
        return in_array($medium, array('organic', 'organic_social'), true) ? 'facebook_organic' : 'facebook_unknown';
    }
    if (in_array($source, array('youtube', 'youtu.be', 'youtube.com', 'www.youtube.com', 'm.youtube.com'), true)) return 'youtube';
    if (in_array($source, array('ingatlan.com', 'www.ingatlan.com', 'm.ingatlan.com'), true)) return 'portal';
    if (in_array($source, array('google', 'google.com', 'google.hu'), true)) {
        if ($channel === 'organic search' && !$paid) return 'google_search';
        if ($channel === 'paid search') return 'google_paid';
    }
    return 'other';
}

/** Accept a complete, single-range GA4 runReport response. No raw dimensions are stored. */
function harmat_traffic_report_counts(array $report): ?array {
    if (($report['kind'] ?? '') !== 'analyticsData#runReport'
        || array_column($report['dimensionHeaders'] ?? array(), 'name') !== array('sessionSource', 'sessionMedium', 'sessionDefaultChannelGroup')
        || array_column($report['metricHeaders'] ?? array(), 'name') !== array('sessions')) return null;
    $meta = $report['metadata'] ?? array();
    if (($meta['timeZone'] ?? '') !== 'Europe/Budapest' || !empty($meta['subjectToThresholding'])
        || !empty($meta['dataLossFromOtherRow']) || !empty($meta['samplingMetadatas'])
        || !empty($meta['dataTruncationReasons']) || !empty($meta['emptyReason'])) return null;
    $rows = $report['rows'] ?? array();
    if (!is_array($rows) || !is_int($report['rowCount'] ?? null) || $report['rowCount'] !== count($rows)) return null;
    $result = array_fill_keys(array_keys(harmat_traffic_labels(false)), 0);
    foreach ($rows as $row) {
        $dims = array_column($row['dimensionValues'] ?? array(), 'value');
        $value = $row['metricValues'][0]['value'] ?? null;
        if (count($dims) !== 3 || count(array_filter($dims, 'is_string')) !== 3
            || !is_string($value) || !preg_match('/\A[0-9]{1,9}\z/', $value)) return null;
        $result[harmat_traffic_source_key(...$dims)] += (int) $value;
    }
    return $result;
}

function harmat_traffic_sources_html(string $html, string $lang): string {
    if (!is_user_logged_in() || !(current_user_can('harmat_manage_sales') || current_user_can('manage_options'))) return $html;
    $snapshot = get_option(HARMAT_TRAFFIC_OPTION, array());
    $date = is_array($snapshot) ? ($snapshot['date'] ?? '') : '';
    $valid = $date === current_time('Y-m-d') && is_array($snapshot['ranges'] ?? null);
    $hu = $lang === 'hu';
    $title = $hu ? 'Forgalmi források' : '访客来源';
    $labels = harmat_traffic_labels($hu);
    ob_start();
    echo '<details class="harmat-sales-source-panel" data-schema="1"><summary><strong>' . esc_html($title) . '</strong></summary>';
    if (!$valid) {
        echo '<p>' . esc_html($hu ? 'Nincs friss GA4-adat.' : '暂无当天更新的 GA4 数据。') . '</p>';
        echo '</details>';
        return $html . ob_get_clean();
    }
    echo '<p class="harmat-sales-source-date">' . esc_html('GA4 · ' . $date . ' · Europe/Budapest') . '</p>';
    echo '<p>' . esc_html($hu ? 'Webhelymunkamenetek, nem hirdetési kattintások. A mai adatok még változhatnak.'
        : '按网站访问次数统计，不是广告点击。当天数据可能继续更新。') . '</p>';
    foreach (HARMAT_TRAFFIC_DAYS as $days) {
        $range = $snapshot['ranges'][$days] ?? null;
        $period = $days === 1 ? ($hu ? 'Ma' : '今天') : ($hu ? 'Utolsó ' . $days . ' nap' : '近' . $days . '天');
        echo '<details class="harmat-sales-source-range" data-days="' . $days . '"' . ($days === 7 ? ' open' : '') . '><summary>' . esc_html($period) . '</summary>';
        if (!is_array($range) || array_keys($range) !== array_keys($labels)
            || count(array_filter($range, static function($n) { return is_int($n) && $n >= 0; })) !== count($labels)) {
            echo '<p>' . esc_html($hu ? 'Nincs ellenőrizhető adat.' : '暂无可核实数据。') . '</p></details>';
            continue;
        }
        $total = array_sum($range);
        echo '<p class="harmat-sales-source-total">' . esc_html(($hu ? 'Összes munkamenet: ' : '总访问次数：') . $total) . '</p>';
        if ($total === 0) {
            echo '<p>' . esc_html($hu ? 'Nincs mért munkamenet.' : '此期间未记录到访问。') . '</p></details>';
            continue;
        }
        echo '<div class="harmat-sales-source-table"><table><thead><tr>';
        foreach ($hu ? array('Forrás', 'Munkamenet', 'Arány') : array('来源', '访问次数', '占比') as $heading) {
            echo '<th scope="col">' . esc_html($heading) . '</th>';
        }
        echo '</tr></thead><tbody>';
        arsort($range, SORT_NUMERIC);
        foreach ($range as $key => $count) {
            if ($count === 0) continue;
            $share = number_format(100 * $count / $total, 1, $hu ? ',' : '.', '') . '%';
            echo '<tr data-channel="' . esc_attr($key) . '"><th scope="row">' . esc_html($labels[$key])
                . '</th><td>' . $count . '</td><td>' . esc_html($share) . '</td></tr>';
        }
        echo '</tbody></table></div></details>';
    }
    echo '</details>';
    return $html . ob_get_clean();
}

add_filter('harmat_sales_traffic_sources_html', 'harmat_traffic_sources_html', 10, 2);
