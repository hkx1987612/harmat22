<?php
declare(strict_types=1);
define('ABSPATH', 'unused-test-root/');
function esc_html($value): string { return htmlspecialchars((string)$value, ENT_QUOTES|ENT_SUBSTITUTE, 'UTF-8'); }
function esc_url($value): string { return esc_html($value); }
function home_url($path): string { return 'https://mailbox.example.test'.$path; }
function add_query_arg($args,$url): string { return $url.'?'.http_build_query($args); }
function wp_create_nonce($action): string { return substr(hash('sha256',$action),0,10); }
require __DIR__.'/../../wp-plugins/harmat-sales-manager/sales-mailbox.php';
use Harmat\SalesMailbox\MailboxWeb;
use Harmat\SalesMailbox\MailboxTranslation;
use Harmat\SalesMailbox\MailboxAttachments;

$args=$argv[1] ?? '';
$account=str_contains($args,'julia')?'julia':'sales';
$lang=str_ends_with($args,'-hu')?'hu':'zh';
$tr=fn($zh,$hu)=>esc_html($lang==='hu'?$hu:$zh);
$folder='inbox';
$row=['uid'=>17,'ref'=>str_repeat('a',64),'page'=>2,'subject'=>'Harmat alaprajz',
      'from'=>'Kiss Éva <demo@example.test>','to'=>'sales@example.test','date'=>'Thu, 10 Dec 2026 23:45:00 +0000'];
$newer=['uid'=>18,'ref'=>str_repeat('b',64),'page'=>1,'subject'=>'Másik üzenet',
        'from'=>'Tóth János <other@example.test>','to'=>'sales@example.test','date'=>'Fri, 11 Dec 2026 10:00:00 +0100'];
$rows=MailboxWeb::indexRows([$newer,$row],$account,$folder);
if ($args==='test') {
    foreach ([
        MailboxWeb::date($row['date'])==='2026-12-11 00:45',
        MailboxWeb::date('tomorrow')==='',
        str_contains(MailboxWeb::indexRows([$row],'julia','sent')[0]['link'],'mail_page=2'),
        MailboxWeb::indexRows([$row],'sales','sent')[0]['actor']==='sales@example.test',
        MailboxWeb::indexRows([['uid'=>0]+$row],'sales','inbox')===[],
        MailboxWeb::indexRows([['page'=>401]+$row],'julia','inbox')===[],
        count(MailboxWeb::indexRows(array_fill(0,320,$row),'sales','inbox'))===300,
        !isset($rows[0]['body']),
    ] as $pass) {
        if (!$pass) throw new RuntimeException('index fixture assertion failed');
    }
    echo "PASS: Budapest dates, account scope, page refs and fixed header limit\n";
    exit;
}
if (str_starts_with($args,'index-')) {
    echo json_encode(['rows'=>$rows,'limited'=>true], JSON_THROW_ON_ERROR);
    exit;
}
echo '<!doctype html><html lang="'.$lang.'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mail fixture</title>';
echo '<style>body.harmat-sales-portal-body[data-sales-lang] h3{font-size:15px}</style>';
echo '<body class="harmat-sales-portal-body" data-sales-lang="'.$lang.'"><main class="harmat-sales-portal-shell">';
MailboxWeb::open($account,$folder,($account==='julia'?'julia':'sales').'@example.test',$tr);
echo '<div data-hmb-split><div class="hmb-list">';
MailboxWeb::row($newer,$rows[0]['link'],$folder,false,$tr);
MailboxWeb::row($row,$rows[1]['link'],$folder,true,$tr);
echo '</div><div class="hmb-reader"><article><h3>Harmat alaprajz</h3><p>Kiss Éva</p>';
MailboxTranslation::render($lang,$tr);
echo '<p data-mail-original>Ez egy próbaüzenet.</p>';
MailboxAttachments::render([['id'=>'2','type'=>'application/pdf','name'=>'Fixture.pdf'],
    ['id'=>'3','type'=>'image/png','name'=>'Fixture.png']], $account, $folder, $account==='julia'?$row['ref']:'17', 1, $tr);
echo '</article></div></div>';
MailboxWeb::close();
echo '</main></body></html>';
