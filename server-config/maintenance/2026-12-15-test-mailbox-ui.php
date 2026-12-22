<?php
// Synthetic mailbox only: no mailbox connection, no users, no delivery.
if (PHP_SAPI !== 'cli') exit;
if (!defined('ABSPATH')) {
    define('ABSPATH', 'unused-test-root/');
    define('WP_PLUGIN_DIR',dirname(__DIR__,2).'/wp-plugins');
    function register_activation_hook(...$args) {}
    function register_deactivation_hook(...$args) {}
    function add_action(...$args) {}
    function add_filter(...$args) {}
    function esc_html($s) {return htmlspecialchars((string)$s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
    function esc_attr($s) {return esc_html($s);}
    function esc_url($s) {return esc_html($s);}
    function wp_create_nonce($intent) {return str_starts_with($intent,'harmat-mail-ai:')?substr(hash('sha256',$intent),0,10):'sample';}
    function wp_verify_nonce($value,$intent) {return hash_equals(wp_create_nonce($intent),$value);}
    function wp_salt($scheme) {return 'synthetic-'.$scheme;}
    function is_user_logged_in(){return true;}
    function current_user_can($permission){return $permission==='harmat_manage_sales' && empty($GLOBALS['fixture_staff']);}
    $testAI=in_array('--mail-ai',$argv,true);
    function home_url($path) {return 'https://mailbox.example.test'.$path;}
    function add_query_arg($args,$url) {return $url.'?'.http_build_query($args);}
}
// START SERVER FIXTURE
use Harmat\SalesMailbox\{Portal,MailboxWeb,MailboxTranslation,MailboxAttachments};
require_once WP_PLUGIN_DIR.'/harmat-sales-manager/harmat-sales-manager.php';
require_once WP_PLUGIN_DIR.'/harmat-sales-manager/sales-mailbox.php';
$manager=$GLOBALS['harmat_sales_manager'];
$call=static fn($func,...$args)=>(new ReflectionMethod($manager,$func))->invoke($manager,...$args);
$bundle=['css'=>$call('sales_portal_css').$call('sales_portal_chrome_css').$call('sales_portal_warm_css'),
         'js'=>$call('sales_portal_script')];
$form=new ReflectionMethod(Portal::class,'form');
foreach (['sales','julia'] as $account) foreach (['hu','zh'] as $lang) {
    $tr=static fn($zh,$hu)=>esc_html($lang==='zh'?$zh:$hu);
    $sales=$account==='sales';
    foreach ($sales?['list','reader','reply']:['list','reader'] as $scene) {
        $reading=$scene!=='list';
        ob_start();
        MailboxWeb::open($account,'inbox',$account.'@example.test',$tr);
        if ($sales && $scene!=='reply') $form->invoke(null,$tr,[],true);
        echo '<div data-hmb-split><div class="hmb-list">';
        for ($i=1;$i<=12;$i++){
            $item=['uid'=>$i,'page'=>1,'ref'=>hash('sha256','sample-'.$i),
                'from'=>'Próba '.$i.' <test'.$i.'@example.test>','to'=>$account.'@example.test',
                'subject'=>$tr('户型图和看房时间','Alaprajz és időpont egyeztetése').' '.$i,
                'date'=>'2026-12-15 09:00'];
            $link=MailboxWeb::indexRows([$item],$account,'inbox')[0]['link'];
            MailboxWeb::row($item,$link,'inbox',$reading && $i===1,$tr);
        }
        echo '</div><div class="hmb-reader">';
        if ($reading) {
            echo '<article><h3>'.$tr('户型图和看房时间','Alaprajz és időpont egyeztetése').'</h3><p>Próba · 2026-12-15 09:00</p>';
            if (!empty($testAI)) {
                $identity=$sales?'1':hash('sha256','sample-1');
                $mail=['body'=>'Kérhetnék egy alaprajzot?', 'subject'=>'Próba', 'reply_to'=>$sales?'sample@example.invalid':''];
                ob_start();
                \Harmat\SalesMailbox\MailAI::render($mail,$account,$identity,1,$lang,$tr);
                $section=ob_get_clean();
                preg_match('/data-ai-ticket="([^"]+)"/',$section,$matches);
                $ticket=$matches[1]??'';
                $query=['view'=>'mailbox','mail_ai'=>$lang,'account'=>$account,'folder'=>'inbox','mail_page'=>'1',
                        ($sales?'mail_uid':'mail_ref')=>$identity];
                $check=[\Harmat\SalesMailbox\MailAI::class,'selection'];
                if (!$check('GET',$account,$query,$ticket) || $check('POST',$account,$query,$ticket)
                    || $check('GET',$account,array_merge($query,['folder'=>'sent']),$ticket)
                    || $check('GET',$account,array_merge($query,['mail_ai'=>$lang==='zh'?'hu':'zh']),$ticket)
                    || $check('GET',$account,$query,'bad') || $check('GET',$account,$query+['reply'=>'1'],$ticket)
                    || $check('GET',$account,array_merge($query,[($sales?'mail_uid':'mail_ref')=>$sales?'9':str_repeat('a',64)]),$ticket)) {
                    throw new RuntimeException('Invalid assistant permissions');
                }
                echo $section;
            }
            MailboxTranslation::render($lang,$tr);
            echo '<p data-mail-original>'.$tr('您好，能发一份户型图吗？','Kérhetnék egy alaprajzot?').'</p>';
            MailboxAttachments::render([['id'=>'1','type'=>'application/pdf','name'=>'Fixture.pdf'],['id'=>'2','type'=>'image/png','name'=>'Fixture.png']],
                $account,'inbox',$sales?'1':hash('sha256','sample-1'),1,$tr);
            echo '</article>';
            if ($scene==='reply') $form->invoke(null,$tr,['uid'=>1,'reply_to'=>'reply@example.test','subject'=>'Sample']);
            elseif ($sales) echo '<a class="hmb-reply" href="#reply">'.MailboxWeb::icon('Reply').$tr('回复','Válasz').'</a>';
        } else echo '<p class="hmb-empty"></p>';
        echo '</div></div>';
        MailboxWeb::close();
        $html=$call('strip_portal_footer_output',ob_get_clean());
        $html=preg_replace('/(name="mail_(?:token|nonce)" value=")[^"]*/','$1sample',$html);
        $html=preg_replace('/(mail_[a-z_]*token=)[a-f0-9]+/','$1sample',$html);
        $bundle[$account.'-'.$lang.'-'.$scene]=$html;
    }
}
echo json_encode($bundle,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
