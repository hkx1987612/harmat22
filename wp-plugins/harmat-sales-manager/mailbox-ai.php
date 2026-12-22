<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;

final class MailAI {
    private static function fingerprint(array $mail): string {
        return hash_hmac('sha256',serialize([$mail['subject']??'', $mail['body']??'', $mail['reply_to']??'',
            !empty($mail['truncated'])]),wp_salt('nonce'));
    }

    private static function action(string $account,string $id,int $page,string $lang,string $hash): string {
        return "harmat-mail-ai:$account:$id:$page:$lang:$hash";
    }

    public static function render(array $mail,string $account,string $id,int $page,string $lang,callable $tr): void {
        if (!Portal::allowed() || !in_array($lang,['hu','zh'],true) || trim((string)($mail['body']??''))==='') return;
        $hash=self::fingerprint($mail);
        $nonce=wp_create_nonce(self::action($account,$id,$page,$lang,$hash));
        $sales=$account==='sales' && !empty($mail['reply_to']);
        ?>
<style>
.hmb-panel .hmai {margin:14px 0; border-top:1px solid #d6e5df; border-bottom:1px solid #d6e5df;
    font:16px/1.6 var(--font); color:#233b36; padding:14px 0; overflow-wrap:anywhere}
.hmb-panel .hmai [hidden]{display:none!important}
.hmai .hmai-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:#175d48}
.hmai .hmai-head small{font-size:14px;color:#51655f}
.hmai [data-ai-summary]{margin:12px 0;background:#eaf4ef;border-left:3px solid #27765e;padding:12px 14px;white-space:pre-wrap}
.hmai [data-ai-text],.hmai [data-ai-draft]{font-size:17px;white-space:pre-wrap;padding:10px 0}
.hmai [data-ai-meta],.hmai [data-ai-guard]{font-size:14px;color:#62615a}
.hmai details{margin-top:12px}
.hmai details>summary{font-weight:600;color:#145c49;text-decoration:underline;text-underline-offset:3px}
.hmb-panel .hmai button{background:#e5efeb;color:#155343;font:600 15px/1.4 var(--font);border:0;
    border-radius:6px;min-height:42px;width:auto;padding:9px 14px;margin:6px 6px 0 0;text-transform:none}
.hmai [data-ai-guard]{display:block}
.hmb-panel .hmb-compose .hmb-origin:has([data-ai-insert]) {flex-wrap:wrap;padding:6px 0}
.hmb-panel .hmb-compose button[data-ai-insert]{font:600 15px/1.35 var(--font);color:#125744;
    background:#e2f2eb;padding:7px 10px;margin:0 0 0 auto;min-height:36px;border:0;border-radius:6px;
    width:auto;text-transform:none;white-space:normal}
</style>
<section class="hmai" data-ai-ticket="<?=esc_attr($hash.'.'.$nonce)?>" data-ai-lang="<?=$lang?>"
    data-ai-box="<?=esc_attr($account)?>" data-ai-id="<?=esc_attr($id)?>" data-ai-page="<?=$page?>">
    <div class="hmai-head"><?=MailboxWeb::icon('Languages')?><strong><?=$tr('邮件助手','Levélsegéd')?></strong>
        <small><?=$tr('OpenAI · 打开来信时翻译','OpenAI · Fordítás megnyitáskor')?></small></div>
    <div role="status" aria-live="polite" data-ai-state><?=$tr('正在翻译并提取要点…','Fordítás és összefoglalás…')?></div>
    <button type="button" data-ai-retry hidden><?=$tr('重试','Újra')?></button>
    <div hidden data-ai-result>
        <div data-ai-summary></div>
        <div data-ai-meta></div>
        <details open><summary><?=$tr('中文译文','Magyar fordítás')?></summary><div data-ai-text></div></details>
        <?php if ($sales): ?>
        <details hidden data-ai-response>
            <summary><?=$tr('智能回复草稿','Választervezet')?></summary>
            <span data-ai-guard><?=$tr('请核对后再发送。不会自动发送。','Küldés előtt ellenőrizze. Nincs automatikus küldés.')?></span>
            <div data-ai-draft></div>
            <button type="button" data-ai-copy><?=$tr('复制草稿','Másolás')?></button>
            <button type="button" data-ai-insert hidden><?=$tr('填入回复','Beillesztés a válaszba')?></button>
        </details>
        <?php endif; ?>
    </div>
</section>
<script><?php readfile(__DIR__.'/mailbox-ai-client.js'); ?></script>
        <?php
    }

    public static function selection(string $method,string $account,array $query,string $ticket): ?array {
        if ($method!=='GET' || !Portal::allowed() || !in_array($account,['sales','julia'],true)
            || ($query['folder']??'inbox')!=='inbox' || !in_array($query['mail_ai']??null,['zh','hu'],true)
            || array_diff(array_keys($query),['view','account','folder','mail_ai','mail_page',
                $account==='sales'?'mail_uid':'mail_ref'])
            || !preg_match('/^([a-f0-9]{64})\.([a-z0-9]{10})$/D',$ticket,$token)) return null;
        $lang=$query['mail_ai'];
        $id=$query[$account==='sales'?'mail_uid':'mail_ref']??null;
        $page=$query['mail_page']??'1';
        if (!is_string($id) || !is_string($page) || !preg_match('/^[1-9]\d{0,2}$/D',$page) || (int)$page>400
            || ($account==='sales' ? $page!=='1' || !preg_match('/^[1-9]\d{0,9}$/D',$id) : !preg_match('/^[a-f0-9]{64}$/D',$id))
            || !wp_verify_nonce($token[2],self::action($account,$id,(int)$page,$lang,$token[1]))) return null;
        return [$id,(int)$page,$lang,$token[1]];
    }

    public static function respond(string $method,string $account): void {
        $selection=self::selection($method,$account,$_GET,$_SERVER['HTTP_X_HARMAT_MAIL_AI']??'');
        if (!$selection) wp_send_json(['state'=>'denied'],403);
        [$id,$page,$lang,$hash]=$selection;
        try {
            if ($account==='sales') {
                $mail=EncryptedMailbox::configured()?->read('inbox',(int)$id);
            } else {
                require_once __DIR__.'/julia-mailbox.php';
                $mail=JuliaMailbox::forTranslation($id,$page);
            }
            if (!$mail || !hash_equals($hash,self::fingerprint($mail))) {
                $result=['state'=>'changed'];
            } else {
                require_once __DIR__.'/mailbox-ai-service.php';
                $result=MailAIService::run($mail,$account,$lang);
            }
        } catch (\Throwable $e) {
            $result=['state'=>'unavailable'];
        }
        wp_send_json($result);
    }
}
