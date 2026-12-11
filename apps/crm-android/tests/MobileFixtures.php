<?php
// Current production renderer, in the existing offline WP harness. No network/database.
if (PHP_SAPI !== 'cli') { exit(1); }
ob_start();
require dirname(__DIR__, 3) . '/server-config/maintenance/2026-11-04-test-crm-simplification.php';
ob_end_clean();
$out = $root . '/outputs/2026-11-09-crm-android/fixtures';
$assets = dirname(__DIR__) . '/mobile/src/debug/assets/crm-fixtures';
foreach (array($out, $assets) as $directory) if (!is_dir($directory)) mkdir($directory, 0700, true);
$posts = array(); $properties = array(); $post_meta = array();
$options['harmat_broker_leads_v1'] = array();
$options['harmat_sales_deals_v1'] = array();
foreach (array(101 => 11, 102 => 22) as $id => $owner) {
    $posts[] = (object) array('ID' => $id, 'post_date' => '2026-11-04 14:' . ($id === 101 ? '30' : '40') . ':00', 'post_content' => 'DEMO', 'post_title' => 'DEMO Inquiry ' . $id);
    $post_meta[$id] = array('_harmat_assigned_sales_id' => $owner, '_harmat_offer_phone' => '+36000000000',
        '_harmat_offer_email' => 'demo-' . $id . '@example.invalid', '_harmat_offer_posted' => array('your-name' => 'DEMO Inquiry ' . $id));
}
foreach (array(201 => 11, 202 => 22) as $id => $owner) {
    $options['harmat_sales_deals_v1'][$id] = array('id' => $id, 'client_name' => 'DEMO Deal ' . $id,
        'assigned_sales_id' => $owner, 'crm_code' => 'DEMO-' . $id, 'property_id' => 501,
        'phone' => '+36000000000', 'email' => 'demo@example.invalid', 'source_type' => 'walkin',
        'updated_at' => $id === 201 ? '2026-11-04 14:00:00' : '2026-11-04 15:00:00', 'stage' => 'contacted');
}
foreach (array(401 => 11, 402 => 22) as $id => $owner) {
    $options['harmat_broker_leads_v1'][$id] = array('id' => $id, 'client_name' => 'DEMO Client ' . $id,
        'source' => 'walkin', 'created_at' => '2026-11-04 10:00:00', 'assigned_sales_id' => $owner,
        'phone' => '+36000000000', 'email' => 'demo@example.invalid', 'note' => 'Synthetic viewing enquiry; no actual client.', 'property_id' => 501);
}
$properties[] = (object) array('ID' => 501, 'post_title' => 'DEMO-A1-01', 'post_date' => '2026-11-04 10:00:00');
$post_meta[501] = array('property_status' => 'current', 'property_address_street' => 'DEMO A1',
    'property_address_street_number' => '1', 'property_rooms' => '2', 'property_building_area' => '58.5',
    'property_land_area' => '12', '_harmat_hide_front_price' => 'yes');
require $root . '/server-config/traffic-sources/fixture.php';
$preview = $root . '/outputs/crm-traffic-sources-preview';
if (!is_dir($preview)) mkdir($preview, 0700, true);
foreach (array('manager', 'staff') as $mode) foreach (array('zh', 'hu') as $lang) {
    foreach (array('dashboard', 'inquiries', 'clients', 'deals', 'properties') as $view) {
        $html = str_replace('https://crm.example.test/sales/?view=mailbox', 'https://harmat22.hu/sales/?view=mailbox', rendered($view, $lang));
        file_put_contents("$out/$mode-$lang-$view.html", $html);
        if ($mode === 'manager') file_put_contents("$assets/$lang-$view.html", $html);
        else file_put_contents("$assets/staff-$lang-$view.html", $html);
        if ($mode === 'manager' && $view === 'dashboard') {
            $preview_html = preg_replace('/(<body[^>]*>)/', '$1' . ($lang === 'hu'
                ? '<aside style="padding:10px 24px;font-weight:bold">Előnézet · Tesztadatok</aside>'
                : '<aside style="padding:10px 24px;font-weight:bold">预览 · 模拟数据</aside>'), $html, 1);
            $preview_html = str_replace('<details class="harmat-sales-source-panel"', '<details open class="harmat-sales-source-panel"', $preview_html);
            file_put_contents("$preview/$lang.html", $preview_html);
        }
    }
}

function demo_mailbox(string $lang, bool $julia, bool $sent, bool $detail, int $page): string {
    $account = $julia ? 'julia' : 'sales';
    $folder = $sent ? 'sent' : 'inbox';
    $address = $julia ? 'julia@harmat22.hu' : 'ertekesites@harmat22.hu';
    $id = $julia ? str_repeat($sent ? 'b' : 'a', 64) : ($sent ? '75' : '123');
    $base = 'https://harmat22.hu/sales/?view=mailbox';
    $url = $base . ($julia ? '&account=julia' : '') . '&folder=' . $folder;
    $row = $url . ($julia ? '&mail_page=' . $page : '') . '&' . ($julia ? 'mail_ref' : 'mail_uid') . '=' . $id;
    $title = 'DEMO ' . ucfirst($account) . ' ' . ucfirst($folder) . ($page > 1 ? ' page 2' : '');
    $role = $lang === 'hu' ? 'Vezető' : '主管';
    $paging = $julia ? '<div class="harmat-sales-nav"><a href="' . esc_url($url . '&mail_page=' . ($page === 1 ? '2' : '1')) . '">PAGE</a></div>' : '';
    $article = $detail ? '<article><h3>' . esc_html($title) . '</h3><p>DEMO · 2026-12-11</p><p style="white-space:pre-wrap">'
        . "DEMO plain text.\nSecond line: &lt;img src=&quot;https://example.invalid/pixel&quot;&gt;</p></article>" : '';
    return '<!doctype html><meta charset="UTF-8"><body class="harmat-sales-portal-body" data-sales-lang="' . $lang . '">'
        . '<main class="harmat-sales-portal-shell"><header><div class="harmat-sales-user"><b class="harmat-sales-role-badge">' . $role
        . '</b><span>DEMO</span></div></header><nav class="harmat-sales-nav"><a href="' . $base . '">Mailbox</a></nav>'
        . '<nav class="harmat-sales-nav"><a href="' . $base . '">Sales</a></nav><section class="harmat-sales-panel">'
        . '<div class="harmat-sales-panel-head"><h2>DEMO</h2><span>' . $address . '</span></div>'
        . '<div class="harmat-sales-nav"><a href="' . esc_url($url) . '">Folder</a></div>'
        . '<div style="display:grid"><div><p><a href="' . esc_url($row) . '">' . esc_html($title)
        . '</a><br><small>demo@example.invalid · 2026-12-11</small></p>' . $paging . '</div><div>' . $article . '</div></div></section></main>';
}

foreach (array('zh', 'hu') as $lang) foreach (array(false, true) as $julia) foreach (array(false, true) as $sent) {
    foreach ($julia ? array(1, 2) : array(1) as $page) foreach (array(false, true) as $detail) {
        $file = $lang . '-mail-' . ($julia ? 'julia' : 'sales') . ($sent ? '-sent' : '-inbox')
            . ($page > 1 ? '-page2' : '') . ($detail ? '-detail' : '') . '.html';
        $data = demo_mailbox($lang, $julia, $sent, $detail, $page);
        file_put_contents("$out/$file", $data);
        file_put_contents("$assets/$file", $data);
    }
}
echo "PASS: 20 role/language CRM fixtures and 24 mailbox variants, synthetic only.\n";
