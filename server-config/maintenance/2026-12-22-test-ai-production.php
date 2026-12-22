<?php
// Offline, CLI only. Never invoke a transport or the model.
if (PHP_SAPI!=='cli') exit(1);
ob_start();
require __DIR__.'/2026-12-15-test-mailbox-ui.php';
ob_end_clean();
require_once WP_PLUGIN_DIR.'/harmat-sales-manager/mailbox-ai-service.php';
use Harmat\SalesMailbox\{MailAIService,MailAI};
function expectAI($ok,$msg) {
    if (!$ok) throw new RuntimeException($msg);
}
$callAI=static fn($method,...$args)=>(new ReflectionMethod(MailAIService::class,$method))->invoke(null,...$args);
$input="Kérem, ne mondják le. D1-2-L4. 2027. január 14. 16:30\n".
    "mail@example.invalid +36 30 123 4567 https://example.invalid/sensitive\n".
    "IBAN: HU12 0000 0000\nOn Tuesday someone wrote:\nsecret history";
$ready=$callAI('prepare',$input,'Test',false,'zh');
expectAI($ready['state']==='ready' && $ready['omitted'],'mail ready');
$req=$callAI('request',$ready['input'],'zh',false);
expectAI($req['store']===false && !isset($req['tools']) && !isset($req['text']['format']['schema']['properties']['draft']),'Julia schema');
expectAI(!preg_match('/example|4567|secret history|HU12|2027|D1-2-L4/',$req['input']),'PII/quoted history leaked');
foreach (['Jelszó','verification code','验证码','API_KEY'] as $s) {
    expectAI($callAI('prepare','Test',$s,false,'hu')['state']==='private','credential');
}
$answer=['translation'=>$ready['input'],'summary'=>'待确认。','draft'=>'Köszönjük!'];
$checked=$callAI('validate',$answer,$ready,false);
expectAI(!isset($checked['draft']) && str_contains($checked['translation'],'D1-2-L4') &&
         str_contains($checked['translation'],'2027年1月14日') && str_contains($checked['translation'],'16:30'),'fact restoration');
foreach (['[[F100]]','1','[[F0]]','<script>abc</script>'] as $bad) {
    $changed=$answer;
    $changed['translation'].=$bad;
    expectAI($callAI('validate',$changed,$ready,true)['state']!=='ok','rejected unsafe result');
}
expectAI($callAI('prepare',str_repeat('a',8700),'test',false,'hu')['partial'],'truncate');
$valid=hash('sha256','demo');
$ticket=$valid.'.'.wp_create_nonce("harmat-mail-ai:sales:1:1:zh:$valid");
$query=['view'=>'mailbox','mail_ai'=>'zh','mail_uid'=>'1'];
expectAI(MailAI::selection('GET','sales',$query,$ticket)!==null,'manager allowed');
$GLOBALS['fixture_staff']=true;
expectAI(MailAI::selection('GET','sales',$query,$ticket)===null,'staff denied');
echo "PASS synthetic privacy, scoped tickets, draft exclusion, numbers, truncated mail and injection checks\n";
