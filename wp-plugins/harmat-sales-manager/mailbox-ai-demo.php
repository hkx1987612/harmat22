<?php
namespace Harmat\SalesMailbox;
defined('ABSPATH') || exit;

/** Render inside the manager-only mailbox, separate from the real composer. */
final class MailboxDemo {
    public static function render(string $account, callable $tr): void {
        if (!in_array($account,['sales','julia'],true)) return;
        $sales = $account === 'sales';
        $all = require __DIR__.'/mailbox-ai-samples.php';
        $items = array_values(array_filter($all,static fn($m)=>$m['box']===$account));
        ?>
<style>
.hmb-panel .hmb-rail .hma-start, .hmb-panel .hma-lab button {
    display:inline-flex; align-items:center; justify-content:center; gap:8px;
    color:#165749; background:#e4f2ec; border:0; border-radius:6px; cursor:pointer;
    font:600 16px/1.35 var(--font); padding:10px 14px; min-height:42px; margin:0;
    text-transform:none; letter-spacing:0; box-shadow:none; width:auto;
}
.hmb-panel .hmb-rail .hma-start { margin:10px 10px 0 0; justify-content:flex-start; padding-left:17px }
.hmb-panel .hma-lab button:hover,.hmb-panel .hmb-rail .hma-start:hover { background:#cfe7de }
.hmb-panel .hma-lab { position:fixed; inset:0; margin:auto; padding:0; width:min(920px,94vw);
    max-width:94vw; max-height:91dvh; overflow:auto; background:#fffefa; color:#1e3832;
    border:1px solid #dfe5df; border-radius:8px; font:17px/1.6 var(--font); overflow-wrap:anywhere }
.hmb-panel .hma-lab:not([open]),.hmb-panel .hma-lab [hidden] {display:none!important}
.hmb-panel .hma-lab::backdrop {background:rgb(24 43 41 / 49%)}
.hma-lab .hma-top {display:flex; align-items:center; gap:12px; justify-content:space-between;
    position:sticky; top:0; padding:12px 24px; background:#f3f5ef; z-index:1; border-bottom:1px solid #dde4de}
.hma-lab .hma-top strong {font-size:19px}
.hma-lab .hma-top small {display:block; font-size:14px; color:#516563}
.hmb-panel .hma-lab button[data-dismiss] {padding:10px; background:transparent}
.hma-lab .hma-body {padding:20px 24px 24px}
.hmb-panel .hma-lab select {display:block; width:100%; min-width:0; height:46px; padding:6px 12px;
    background:#fff; font:600 17px/1.4 var(--font); color:inherit; border:1px solid #aebfb7; border-radius:6px}
.hma-lab .hma-summary {margin:16px 0; padding:14px 16px; border-left:3px solid #247059; background:#eef5f0}
.hma-lab .hma-summary strong {display:block; color:#185544; font-size:15px}
.hma-lab .hma-pair {display:grid; grid-template-columns:1fr 1fr; gap:22px; padding:12px 0; border-bottom:1px solid #dedfda}
.hma-lab .hma-pair [lang=hu] {color:#465958}
.hma-lab .hma-labels {font-weight:600; color:#165749; padding:0 0 8px; font-size:15px}
.hmb-panel .hma-lab button[data-draft-toggle] {margin-top:16px; background:#165749; color:white}
.hmb-panel .hma-lab textarea {display:block; width:100%; margin:12px 0; box-sizing:border-box;
    background:white; padding:12px; border:1px solid #aebfb7; font:16px/1.55 var(--font);
    resize:vertical; min-height:200px; border-radius:6px; color:inherit}
.hma-lab [data-meaning] {white-space:pre-line; color:#465958; margin:10px 0}
@media (max-width:760px){
    .hmb-panel .hmb-rail .hma-start {font-size:15px; padding:7px 10px; margin:0; min-height:40px}
    .hma-lab .hma-body,.hma-lab .hma-top {padding:12px 14px}
    .hma-lab .hma-pair {grid-template-columns:1fr; gap:5px}
    .hma-lab .hma-labels {display:none}
}
</style>
<dialog id="hma-lab" class="hma-lab" data-hma-box="<?=esc_attr($account)?>" aria-labelledby="hma-title">
    <div class="hma-top">
        <div><strong id="hma-title"><?=$tr('AI 模拟来信','AI-mintalevelek')?></strong>
        <small><?=$sales?$tr('销售邮箱 · 预生成示例，不会发送','Értékesítés · Előre elkészített minták, küldés nélkül'):
            $tr('Júlia 邮箱 · 预生成示例，只读','Júlia · Előre elkészített minták, csak olvasás')?></small></div>
        <button type="button" data-dismiss aria-label="<?=$tr('关闭','Bezárás')?>"><?=MailboxWeb::icon('close')?></button>
    </div>
    <div class="hma-body">
        <select aria-label="<?=$tr('选择模拟邮件','Mintalevél kiválasztása')?>">
            <?php foreach($items as $item): ?>
                <option value="<?=esc_attr($item['id'])?>"><?=$tr(...$item['subject'])?></option>
            <?php endforeach; ?>
        </select>
        <?php foreach($items as $i=>$item): ?>
        <div data-hma-case="<?=esc_attr($item['id'])?>"<?=$i?' hidden':''?>>
            <div class="hma-summary"><strong><?=$tr('邮件摘要','Összefoglaló')?></strong><span><?=$tr(...$item['summary'])?></span></div>
            <div class="hma-pair hma-labels"><span><?=$tr('中文译文','Kínai fordítás')?></span><span><?=$tr('匈牙利语原文','Magyar eredeti')?></span></div>
            <?php foreach($item['body'] as [$zh,$hu]): ?>
                <div class="hma-pair" data-segment><span lang="zh-CN"><?=esc_html($zh)?></span><span lang="hu"><?=esc_html($hu)?></span></div>
            <?php endforeach; ?>
            <?php if ($sales && isset($item['reply'])): ?>
                <button type="button" data-draft-toggle aria-expanded="false"><?=MailboxWeb::icon('PencilLine')?><?=$tr('智能回复草稿','Választervezet')?></button>
                <div data-hma-draft hidden>
                    <textarea aria-label="<?=$tr('编辑模拟草稿','Mintaválasz szerkesztése')?>" lang="hu" rows="8" autocomplete="off" spellcheck="false"><?=esc_html($item['reply'][1])?></textarea>
                    <div data-meaning lang="zh-CN"><?=esc_html($item['reply'][0])?></div>
                    <button type="button" data-restore hidden><?=MailboxWeb::icon('RefreshCw')?><?=$tr('还原示例草稿','Minta visszaállítása')?></button>
                </div>
            <?php endif; ?>
        </div>
        <?php endforeach; ?>
    </div>
</dialog>
<script>
(()=>{
    const dialog=document.currentScript.previousElementSibling;
    const start=dialog.parentElement.querySelector('.hma-start');
    const select=dialog.querySelector('select');
    start.addEventListener('click',()=>{dialog.showModal();dialog.scrollTop=0;});
    dialog.querySelector('[data-dismiss]').addEventListener('click',()=>dialog.close());
    for(const sample of dialog.querySelectorAll('[data-hma-case]')){
        select.addEventListener('change',()=>{sample.hidden=sample.dataset.hmaCase!==select.value;});
        const toggle=sample.querySelector('[data-draft-toggle]');
        if(!toggle)continue;
        const draft=sample.querySelector('[data-hma-draft]');
        const edit=draft.querySelector('textarea');
        const restore=draft.querySelector('[data-restore]');
        const meaning=draft.querySelector('[data-meaning]');
        function sync(){
            meaning.hidden=edit.value!==edit.defaultValue;
            restore.hidden=!meaning.hidden;
        }
        edit.addEventListener('input',sync);
        restore.addEventListener('click',()=>{edit.value=edit.defaultValue;sync();});
        toggle.addEventListener('click',()=>{
            draft.hidden=!draft.hidden;
            toggle.setAttribute('aria-expanded',String(!draft.hidden));
            if(!draft.hidden)draft.scrollIntoView({block:'nearest'});
        });
        dialog.addEventListener('close',()=>{
            edit.value=edit.defaultValue;sync();draft.hidden=true;toggle.setAttribute('aria-expanded','false');
        });
    }
})();
</script>
        <?php
    }
}
