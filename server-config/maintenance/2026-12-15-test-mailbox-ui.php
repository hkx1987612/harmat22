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
    function wp_create_nonce($intent) {return 'sample';}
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
