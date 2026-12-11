<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;

final class MailboxTranslation {
    public static function render(string $lang, callable $tr): void {
        $languages = [
            'hu'=>['匈牙利语','Magyar'],
            'zh'=>['中文','Kínai'],
            'en'=>['英语','Angol'],
        ];
        $from = $lang === 'hu' ? 'zh' : 'hu';
        $to = $lang === 'hu' ? 'hu' : 'zh';
        echo '<style>[data-mail-translation][hidden],[data-mail-toggle][hidden],[data-mail-original][hidden],[data-mail-result][hidden]{display:none!important}</style>';
        echo '<div data-mail-translation style="margin:12px 0 16px"'
            .' data-preparing="'.$tr('正在准备本机翻译…','A helyi fordítás előkészítése…').'"'
            .' data-translating="'.$tr('正在翻译…','Fordítás folyamatban…').'"'
            .' data-unavailable="'.$tr('当前浏览器不支持本机翻译，请更新电脑版 Chrome，或使用支持本机翻译的浏览器。','A helyi fordítás nem érhető el. Frissítse az asztali Chrome-ot, vagy használjon helyi fordítást támogató böngészőt.').'"'
            .' data-error="'.$tr('未能完成翻译，请检查网络或重试。原文不受影响。','A fordítás nem sikerült. Ellenőrizze a kapcsolatot és próbálja újra. Az eredeti szöveg változatlan.').'"'
            .' data-same="'.$tr('请选择不同的原文语言和译文语言。','A forrás és a célnyelv legyen különböző.').'"'
            .' data-partial="'.$tr('邮件较长，仅翻译了前 30,000 个字符。','A hosszú levél első 30 000 karakterét fordítottuk le.').'"'
            .' data-ready="'.$tr('机器翻译，仅供参考。','Gépi fordítás, tájékoztató jelleggel.').'"'
            .' data-original="'.$tr('看原文','Eredeti').'" data-translation="'.$tr('看译文','Fordítás').'" hidden>';
        echo '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:end">';
        foreach (['source'=>[$tr('原文语言','Forrásnyelv'),$from],'target'=>[$tr('译成','Célnyelv'),$to]] as $key=>[$label,$selected]) {
            echo '<label style="display:grid;gap:4px">'.$label.'<select data-mail-'.$key.' style="min-height:40px;max-width:100%">';
            foreach ($languages as $code=>$names) {
                echo '<option value="'.$code.'"'.($selected === $code ? ' selected' : '').'>'.$tr(...$names).'</option>';
            }
            echo '</select></label>';
        }
        echo '<button type="button" class="harmat-sales-secondary-action" data-mail-translate style="min-height:40px">'.$tr('翻译正文','Levél fordítása').'</button>'
            .'<button type="button" class="harmat-sales-secondary-action" data-mail-toggle style="min-height:40px" hidden>'.$tr('看原文','Eredeti').'</button></div>'
            .'<div data-mail-status role="status" aria-live="polite" style="margin-top:8px"></div></div>';
        echo '<script>';
        readfile(__DIR__.'/mailbox-translation.js');
        echo '</script>';
    }
}
