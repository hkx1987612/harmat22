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
foreach ([502=>80000000,503=>90000000] as $pid=>$price) {
    $properties[] = (object) ['ID'=>$pid,'post_title'=>'DEMO-'.$pid,'post_date'=>'2026-11-04 10:00:00'];
    $post_meta[$pid] = ['property_status'=>'current','property_price'=>$price,'property_building_area'=>'60'];
}
$cards = '<div class="hm-offer-tools" data-offer-end="'.(time()+86400).'"></div>';
foreach ([502=>80000000,503=>90000000] as $pid=>$price) {
    $cards .= '<article data-card data-status="current" data-price-hidden="0" data-query="demo-'.$pid.'" data-price="'
        .($price-10000000).'" data-sqm-price="1200000"><div class="hm-sale-price" data-regular="'.$price.'" data-regular-sqm="1450000"></div></article>';
}
file_put_contents("$assets/offers.html",$cards);
// Synthetic image and two-page document, only under ignored debug assets.
function qa_chunk($type,$data) { return pack('N',strlen($data)).$type.$data.pack('N',crc32($type.$data)); }
$pixels = str_repeat("\0".str_repeat("\x31\x67\x59",80).str_repeat("\xff\xc7\x68",80),100);
file_put_contents(dirname($assets).'/demo.png',"\x89PNG\r\n\x1a\n".qa_chunk('IHDR',pack('NNCCCCC',160,100,8,2,0,0,0)).qa_chunk('IDAT',gzcompress($pixels)).qa_chunk('IEND',''));
$pdf = "%PDF-1.4\n";
$objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 2 /Kids [3 0 R 4 0 R] >>'];
foreach ([5,6] as $stream) $objects[] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Resources << >> /Contents $stream 0 R >>";
foreach (['0.1 0.6 0.4','0.9 0.4 0.2'] as $color) {
    $data = "$color rg 30 180 240 80 re f\n";
    $objects[] = '<< /Length '.strlen($data)." >>\nstream\n".$data.'endstream';
}
$xref = "xref\n0 7\n0000000000 65535 f \n";
foreach ($objects as $i=>$obj) {
    $xref .= sprintf("%010d 00000 n \n",strlen($pdf));
    $pdf .= ($i+1)." 0 obj\n$obj\nendobj\n";
}
file_put_contents(dirname($assets).'/demo.pdf',$pdf.$xref."trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n".strlen($pdf)."\n%%EOF\n");
$preview = $root . '/outputs/crm-traffic-sources-preview';
if (!is_dir($preview)) mkdir($preview, 0700, true);
foreach (array('manager', 'staff') as $mode) foreach (array('zh', 'hu') as $lang) {
    foreach (array('dashboard', 'inquiries', 'clients', 'deals', 'properties') as $view) {
        $html = str_replace('https://crm.example.test/sales/', 'https://harmat22.hu/sales/', rendered($view, $lang));
        if ($mode==='manager' && $view==='inquiries') {
            $report = '<section class="ha-report"><input name="attribution_from" value="2026-12-01"><input name="attribution_to" value="2026-12-14">'
                .'<strong id="ha-count-raw">4</strong><strong id="ha-count-effective">2</strong><strong id="ha-count-unknown">1</strong>'
                .'<table class="ha-table" aria-labelledby="ha-title"><tbody>';
            foreach (['youtube'=>['YouTube',1,1],'facebook'=>['Facebook',2,1],'unknown'=>['DEMO ?',1,0]] as $key=>[$name,$n,$q]) {
                $report .= '<tr data-channel="'.$key.'"><th>'.$name.'</th><td class="ha-num">'.$n.'</td><td class="ha-num">'.$q.'</td></tr>';
            }
            $report .= '</tbody></table></section>';
            file_put_contents("$assets/$lang-report.html",str_replace('</main>',$report.'</main>',$html));
        }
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

require_once $root . '/wp-plugins/harmat-sales-manager/mailbox-web.php';
require_once $root . '/wp-plugins/harmat-sales-manager/mailbox-ai-demo.php';
function demo_mailbox(string $lang, bool $julia, bool $sent, bool $detail, int $page): string {
    $account = $julia ? 'julia' : 'sales';
    ob_start();
    if (!$sent) \Harmat\SalesMailbox\MailboxDemo::render($account, static fn($zh,$hu)=>esc_html($lang==='zh'?$zh:$hu));
    $demo = ob_get_clean();
    $folder = $sent ? 'sent' : 'inbox';
    $address = $julia ? 'julia@harmat22.hu' : 'ertekesites@harmat22.hu';
    $id = $julia ? str_repeat($sent ? 'b' : 'a', 64) : ($sent ? '75' : '123');
    $base = 'https://harmat22.hu/sales/?view=mailbox';
    $url = $base . ($julia ? '&account=julia' : '') . '&folder=' . $folder;
    $row = $url . ($julia ? '&mail_page=' . $page : '') . '&' . ($julia ? 'mail_ref' : 'mail_uid') . '=' . $id;
    $title = 'DEMO ' . ucfirst($account) . ' ' . ucfirst($folder) . ($page > 1 ? ' page 2' : '');
    $role = $lang === 'hu' ? 'Vezető' : '主管';
    $paging = $julia ? '<div class="harmat-sales-nav"><a href="' . esc_url($url . '&mail_page=' . ($page === 1 ? '2' : '1')) . '">PAGE</a></div>' : '';
    $a = $row.($julia ? '' : '&account=sales').'&preview_token=a1234bcdef&mail_preview=';
    $assistant = $sent ? '' : '<section class="hmai" data-ai-ticket="'.str_repeat('c',64).'.demotest01" data-ai-box="'.$account.'" data-ai-id="'.$id.'" data-ai-page="'.$page.'" data-ai-lang="'.$lang.'"></section>';
    $article = $detail ? '<article><h3>' . esc_html($title) . '</h3><p>DEMO · 2026-12-11</p>'.$assistant.'<p data-mail-original>'
        . "DEMO plain text.\nSecond line: &lt;img src=&quot;https://example.invalid/pixel&quot;&gt;\n"
        . ($lang==='zh'?'Érdekel a lakás. Mikor lehet megtekinteni?':'我想看房，什么时候方便？')
        . '</p><section data-mail-attachments><ul><li><a href="'.esc_url($a.'1').'">demo.pdf</a></li>'
        . '<li><a href="'.esc_url($a.'2').'">demo.png</a></li></ul></section></article>' : '';
    return '<!doctype html><meta charset="UTF-8"><body class="harmat-sales-portal-body" data-sales-lang="' . $lang . '">'
        . '<main class="harmat-sales-portal-shell"><header><div class="harmat-sales-user"><b class="harmat-sales-role-badge">' . $role
        . '</b><span>DEMO</span></div></header><nav class="harmat-sales-nav"><a href="' . $base . '">Mailbox</a></nav>'
        . '<nav class="harmat-sales-nav"><a href="' . $base . '">Sales</a></nav><section class="harmat-sales-panel" data-mail-web>'
        . '<div class="harmat-sales-panel-head"><h2>DEMO</h2><span>' . $address . '</span></div>'
        . '<div class="harmat-sales-nav"><a href="' . esc_url($url) . '">Folder</a></div>'
        . $demo . '<div data-hmb-split><div class="hmb-list"><p><a href="' . esc_url($row) . '">' . esc_html($title)
        . '</a><br><small>demo@example.invalid · 2026-12-11</small></p>' . $paging . '</div><div class="hmb-reader">' . $article . '</div></div></section></main>';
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
foreach (['zh','hu'] as $lang) foreach (['sales','julia'] as $account) {
    $response = ['state'=>'ok','partial'=>false,'omitted'=>false,
        'translation'=>$lang==='zh'?'我对这套公寓感兴趣。什么时候可以看房？':'Szeretném megnézni a lakást. Mikor lenne alkalmas?',
        'summary'=>$lang==='zh'?'客户询问看房时间，尚未确定。':'Az érdeklődő megtekintési időpontot kér.'];
    if ($account==='sales') $response['draft']=$lang==='zh'?'Köszönjük érdeklődését. Egyeztetünk a szabad időpontokról.':'您好！我们会先核实可供看房的时间。';
    foreach ([$out,$assets] as $dir) file_put_contents("$dir/$lang-$account-ai.json",json_encode($response,JSON_THROW_ON_ERROR));
}
