<?php
defined('ABSPATH') || exit;

function harmat_if_manager_view(): bool {
    return ($_SERVER['REQUEST_METHOD'] ?? '') === 'GET'
        && rtrim((string)parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH), '/') === '/sales'
        && ($_GET['view'] ?? '') === 'traffic'
        && !is_admin() && !wp_doing_ajax() && !wp_is_json_request()
        && is_user_logged_in() && current_user_can('harmat_view_sales')
        && (current_user_can('harmat_manage_sales') || current_user_can('manage_options'));
}

function harmat_if_insert(string $html, array $report): string {
    $target = '<div class="harmat-sales-traffic-pages">';
    if (strpos($html, 'id="sales-traffic-overview"') === false
        || strpos($html, 'class="harmat-sales-report-details"') === false
        || substr_count($html, $target) !== 1 || strpos($html, 'id="harmat-inquiry-report"') !== false) return $html;
    $hu = strpos($html, 'data-sales-lang="hu"') !== false;
    if (empty($report['ok'])) {
        $block = '<p role="status">'.($hu ? 'A tölcsér adatai jelenleg nem érhetők el.' : '询价漏斗数据暂时无法读取。').'</p>';
    } else {
        $report['first'] = harmat_if_day($report['launch']);
        $report['today'] = harmat_if_day($report['asOf']);
        $report['start'] = (new DateTimeImmutable('@'.$report['launch']))->setTimezone(new DateTimeZone('Europe/Budapest'))->format('Y-m-d H:i');
        $block = '<div id="harmat-inquiry-report" lang="'.($hu?'hu':'zh').'" data-snapshot="'
            .esc_attr(wp_json_encode($report)).'"><template>'.file_get_contents(__DIR__.'/report.html')
            .'</template></div><script>'.file_get_contents(__DIR__.'/report.js').'</script>';
    }
    return str_replace($target,$block.$target,$html);
}

add_action('template_redirect', static function () {
    if (!harmat_if_manager_view()) return;
    nocache_headers();
    $report = ['ok'=>false];
    try {
        $now = time();
        $report = harmat_if_report($now-31*86400,$now+1);
    } catch (Throwable $ignored) {}
    ob_start(static function ($html) use ($report) {
        try {
            return harmat_if_insert($html,$report);
        } catch (Throwable $ignored) { return $html; }
    });
}, -180);
