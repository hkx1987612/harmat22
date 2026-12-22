<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;
require_once __DIR__.'/mailbox-format.php';

final class MailboxWeb {
    public const INDEX_LIMIT = 300;

    private static function url(string $account, string $folder = 'inbox', array $extra = []): string {
        return add_query_arg(['view'=>'mailbox'] + ($account === 'julia' ? ['account'=>'julia'] : [])
            + ($folder === 'sent' ? ['folder'=>'sent'] : []) + $extra, home_url('/sales/'));
    }

    private static function intent(string $account, string $folder): string {
        return 'harmat-mail-index:'.$account.':'.$folder;
    }

    public static function indexResponse(string $account, string $method): never {
        $folder = $_GET['folder'] ?? 'inbox';
        $nonce = $_GET['mail_index_token'] ?? '';
        header('X-Content-Type-Options: nosniff', true);
        header('Cross-Origin-Resource-Policy: same-origin', true);
        if (!in_array($method, ['GET','HEAD'], true)) {
            header('Allow: GET, HEAD');
            wp_send_json(null, 405);
        }
        if (!Portal::allowed() || !in_array($folder, ['inbox','sent'], true) || !is_string($nonce)
            || wp_verify_nonce($nonce, self::intent($account,$folder)) === false) {
            wp_send_json(null, 403);
        }
        if ($method === 'HEAD') { header('Content-Type: application/json'); exit; }
        try {
            if ($account === 'julia') {
                require_once __DIR__.'/julia-mailbox.php';
                $data = JuliaMailbox::searchHeaders($folder);
            } else {
                $data = EncryptedMailbox::configured()?->searchHeaders($folder);
            }
            if ($data === null) wp_send_json(null, 503);
            wp_send_json(['rows'=>self::indexRows($data['rows'], $account, $folder), 'limited'=>!empty($data['limited'])],
                200, JSON_INVALID_UTF8_SUBSTITUTE);
        } catch (\Exception $e) {
            wp_send_json(null, 503);
        }
        exit;
    }

    public static function date(string $value): string {
        $parts = date_parse($value);
        if (($parts['error_count'] ?? 1) || ($parts['warning_count'] ?? 1)
            || !is_int($parts['year']) || !is_int($parts['month']) || !is_int($parts['day'])) return '';
        try {
            $zone = new \DateTimeZone('Europe/Budapest');
            return (new \DateTimeImmutable($value,$zone))->setTimezone($zone)->format('Y-m-d H:i');
        } catch (\Exception $e) {
            return '';
        }
    }

    public static function indexRows(array $headers, string $account, string $folder): array {
        $rows = [];
        foreach (array_slice($headers, 0, self::INDEX_LIMIT) as $row) {
            if ($account === 'julia') {
                $ref = $row['ref'] ?? '';
                $page = $row['page'] ?? 0;
                if (!is_string($ref) || !preg_match('/^[a-f0-9]{64}$/D',$ref)
                    || !is_int($page) || $page < 1 || $page > 400) continue;
                $link = self::url($account, $folder, ['mail_page'=>$page,'mail_ref'=>$ref]);
            } else {
                $uid = $row['uid'] ?? 0;
                if (!is_int($uid) || $uid <= 0 || $uid > 4294967295) continue;
                $link = self::url($account, $folder, ['mail_uid'=>$uid]);
            }
            $rows[] = ['link'=>$link, 'subject'=>$row['subject'], 'from'=>$row['from'],
                'actor'=>$folder === 'sent' ? $row['to'] : $row['from'], 'date'=>self::date($row['date'])];
        }
        return $rows;
    }

    // Lucide icons (ISC; see mailbox-web-license.txt).
    public static function icon(string $name): string {
        $shape = match($name) {
            'PictureInPicture2' => '<path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4"/><rect width="10" height="7" x="12" y="13" rx="2"/>',
            'PanelRight' => '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',
            'CaseSensitive' => '<path d="m2 16 4.039-9.69a.5.5 0 0 1 .923 0L11 16"/><path d="M22 9v7"/><path d="M3.304 13h6.392"/><circle cx="18.5" cy="12.5" r="3.5"/>',
            'Bold' => '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>',
            'Italic' => '<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>',
            'Underline' => '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" x2="20" y1="20" y2="20"/>',
            'Baseline' => '<path d="M4 20h16"/><path d="m6 16 6-12 6 12"/><path d="M8 12h8"/>',
            'RemoveFormatting' => '<path d="M4 7V4h16v3"/><path d="M5 20h6"/><path d="M13 4 8 20"/><path d="m15 15 5 5"/><path d="m20 15-5 5"/>',
            'Check' => '<path d="M20 6 9 17l-5-5"/>',
            'ChevronDown' => '<path d="m6 9 6 6 6-6"/>',
            'Mail' => '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
            'PencilLine' => '<path d="M13 21h8"/><path d="m15 5 4 4"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
            'RefreshCw' => '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
            'ArrowLeft' => '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
            'ChevronLeft' => '<path d="m15 18-6-6 6-6"/>',
            'ChevronRight' => '<path d="m9 18 6-6-6-6"/>',
            'LockKeyhole' => '<circle cx="12" cy="16" r="1"/><rect x="3" y="10" width="18" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>',
            'Reply' => '<path d="M20 18v-2a4 4 0 0 0-4-4H4"/><path d="m9 17-5-5 5-5"/>',
            'PanelLeftClose' => '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
            'PanelLeftOpen' => '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/>',
            'Minus' => '<path d="M5 12h14"/>',
            'Maximize2' => '<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/>',
            'Minimize2' => '<path d="m14 10 7-7"/><path d="M20 10h-6V4"/><path d="m3 21 7-7"/><path d="M4 14h6v6"/>',
            'Info' => '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
            'Image' => '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
            'Trash2' => '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
            'Languages' => '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
            'ArrowRight' => '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
            'MailOpen' => '<path d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6Z"/><path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10"/>',
            'Menu' => '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
            'FileText' => '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
            'Paperclip' => '<path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"/>',
            'search' => '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
            'filters' => '<path d="M21 4h-7M10 4H3m18 8h-9m-4 0H3m18 8h-5m-4 0H3M14 2v4m-6 4v4m8 4v4"/>',
            'inbox' => '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
            'sent' => '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
            'close' => '<path d="m18 6-12 12M6 6l12 12"/>',
            'paperclip' => '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
            default => '',
        };
        return '<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'.$shape.'</svg>';
    }

    public static function uploadControls(callable $tr, array $errors): void {
        $attach = $tr('添加附件','Fájl csatolása');
        $limit = sprintf($tr('最多 %d 个，单个 %d MB，合计 %d MB','Legfeljebb %d fájl, fájlonként %d MB, összesen %d MB'),
            MailboxUploads::MAX_FILES, MailboxAttachments::MAX_BYTES >> 20, MailboxUploads::MAX_TOTAL >> 20);
        echo '<div class="hmb-uploads" data-max="'.MailboxUploads::MAX_FILES.'" data-bytes="'.MailboxAttachments::MAX_BYTES.'"'
            .' data-total="'.MailboxUploads::MAX_TOTAL.'" data-remove="'.$tr('移除附件','Melléklet eltávolítása').'"'
            .' data-sending="'.$tr('正在发送…','Küldés…').'"'
            .' data-duplicate="'.$tr('已跳过重复附件','Az ismétlődő mellékleteket kihagytuk.').'"'
            .' data-unknown="'.$tr('无法确认是否已发送。请先核对已发送邮件，不要重发。','A küldés nem igazolható. Ellenőrizze az elküldött leveleket, ne küldje újra.').'"';
        foreach ($errors as $code=>$labels) echo ' data-'.$code.'="'.$tr(...$labels).'"';
        $photo = $tr('添加图片','Kép csatolása');
        $info = $tr('附件限制','Fájlkorlátok');
        echo '><div class="hmb-drop" hidden>'.self::icon('Paperclip').'<strong>'.$tr('松开鼠标，添加附件','Ide húzva csatolhatja a fájlokat').'</strong></div>'
            .'<ul class="hmb-files" hidden></ul><div class="hmb-feedback" role="status" hidden></div><div role="alert" hidden></div>';
        MailboxFormat::controls($tr);
        echo '<div class="hmb-compose-actions"><button type="submit" class="hmb-send">'.$tr('发送','Küldés').self::icon('sent').'</button>'
            .self::tool('format','CaseSensitive',$tr('文字格式','Szövegformázás'),true)
            .'<label class="hmb-attach" title="'.$attach.'">'.self::icon('paperclip').'<span class="hmb-sr">'.$attach.'</span>'
            .'<input type="file" name="mail_files[]" aria-label="'.$attach.'" multiple accept="'.MailboxUploads::accept().'"></label>'
            .'<label class="hmb-attach hmb-photo" title="'.$photo.'" hidden>'.self::icon('Image')
            .'<input type="file" aria-label="'.$photo.'" multiple accept="image/jpeg,image/png,image/webp,image/gif"></label>'
            .'<details class="hmb-file-help"><summary aria-label="'.$info.'" title="'.$info.'">'.self::icon('Info').'</summary>'
            .'<div>PDF · JPG · PNG · GIF · WebP · DOCX · XLSX · PPTX<br>'.$limit.'</div></details>'
            .'<span role="status" data-file-size></span></div>'
            .'<template><button type="button" class="hmb-icon">'.self::icon('close').'</button></template></div>';
    }

    public static function tool(string $action, string $icon, string $label, bool $hidden = false): string {
        return '<button type="button" class="hmb-icon" data-hmb-'.$action.' title="'.$label.'" aria-label="'.$label.'"'
            .($hidden ? ' hidden' : '').'>'.self::icon($icon).'</button>';
    }

    public static function open(string $account, string $folder, string $address, callable $tr): void {
        $sales = $account === 'sales';
        $title = $folder === 'sent' ? $tr('已发送','Elküldött') : $tr('收件箱','Beérkezett');
        $token = wp_create_nonce(self::intent($account,$folder));
        echo '<style>'; readfile(__DIR__.'/mailbox-web.css'); echo '</style>';
        echo '<section class="harmat-sales-panel hmb-panel" data-mail-web data-index="'.esc_url(self::url($account,$folder,['mail_index'=>'1','mail_index_token'=>$token])).'"'
            .' data-empty="'.$tr('没有符合条件的邮件。','Nincs a feltételeknek megfelelő levél.').'"'
            .' data-subject-empty="'.$tr('无主题','(Nincs tárgy)').'"'
            .' data-loading="'.$tr('正在搜索…','Keresés…').'"'
            .' data-error="'.$tr('暂时无法搜索，原邮件列表仍可查看。','A keresés nem érhető el. Az eredeti levéllista továbbra is használható.').'"'
            .' data-date-error="'.$tr('结束日期不能早于开始日期。','A záró dátum nem lehet korábbi a kezdő dátumnál.').'"'
            .' data-limited="'.$tr('仅搜索此文件夹最近 300 封邮件。','Csak a mappa legutóbbi 300 levele kereshető.').'"'
            .' data-results="'.$tr('%s 封邮件','%s levél').'">';
        echo '<div class="harmat-sales-panel-head hmb-head"><div class="hmb-brand">'.self::icon('Mail')
            .'<strong>Harmat</strong> '.$tr('邮箱','Levelezés').'</div><span>'.esc_html($address).'</span></div>';
        self::filters($tr);
        echo '<nav class="hmb-rail" aria-label="'.$tr('邮箱导航','Postafiók-navigáció').'">';
        if ($sales) echo '<a class="hmb-compose-button" aria-label="'.$tr('写邮件','Új levél').'" title="'.$tr('写邮件','Új levél').'" href="'.esc_url(self::url('sales','inbox',['compose'=>'1'])).'">'
            .self::icon('PencilLine').$tr('写邮件','Új levél').'</a>';
        foreach (['inbox'=>$tr('收件箱','Beérkezett'),'sent'=>$tr('已发送','Elküldött')] as $id=>$label) {
            echo '<a class="hmb-folder" href="'.esc_url(self::url($account,$id)).'"'.($id===$folder ? ' aria-current="page"' : '').'>'.self::icon($id).$label.'</a>';
        }
        $demo = $folder === 'inbox' && in_array($account,['sales','julia'],true);
        if ($demo) {
            echo '<button type="button" class="hma-start" aria-haspopup="dialog" aria-controls="hma-lab">'
                .self::icon('Languages').$tr('AI 模拟来信','AI-mintalevelek').'</button>';
        }
        echo '<h3>'.$tr('切换邮箱','Postafiókok').'</h3>';
        foreach (['sales'=>['H',$tr('销售邮箱','Értékesítés')],'julia'=>['J',$tr('Júlia 邮箱','Júlia')]] as $id=>$item) {
            echo '<a class="hmb-account" title="'.$item[1].'" aria-label="'.$item[1].'" href="'.esc_url(self::url($id)).'"'.($id===$account ? ' aria-current="true"' : '')
                .'><span aria-hidden="true" class="hmb-avatar">'.$item[0].'</span><span>'.$item[1].'</span>'
                .($id==='julia' ? self::icon('LockKeyhole') : '').'</a>';
        }
        echo '</nav>';
        if ($demo) {
            require_once __DIR__.'/mailbox-ai-demo.php';
            MailboxDemo::render($account,$tr);
        }
        $back=$tr('返回列表','Vissza a listához');
        $reload=$tr('刷新','Frissítés');
        echo '<div class="hmb-bar"><a class="hmb-icon hmb-back" title="'.$back.'" aria-label="'.$back.'" href="'.esc_url(self::url($account,$folder)).'">'.self::icon('ArrowLeft').'</a>'
            .'<h2>'.$title.'</h2>'.($sales?'':'<span class="hmb-badge">'.$tr('只读','Csak olvasható').'</span>')
            .'<a class="hmb-icon hmb-refresh" title="'.$reload.'" aria-label="'.$reload.'" href="'.esc_url(self::url($account,$folder)).'">'.self::icon('RefreshCw').'</a>'
            .'<span class="hmb-position"></span>'
            .self::tool('prev','ChevronLeft',$tr('上一封','Előző levél'),true)
            .self::tool('next','ChevronRight',$tr('下一封','Következő levél'),true)
            .self::tool('widen','PanelLeftClose',$tr('隐藏邮件列表','Lista elrejtése'),true)
            .self::tool('narrow','PanelLeftOpen',$tr('显示邮件列表','Lista megjelenítése'),true).'</div>';
    }

    private static function filters(callable $tr): void {
        $search = $tr('搜索邮件','Keresés a levelek között');
        $filter = $tr('筛选条件','Szűrők');
        $close = $tr('关闭','Bezárás');
        echo '<div class="hmb-search-area" hidden><form class="hmb-search" role="search" aria-label="'.$search.'">'
            .'<button type="submit" class="hmb-icon" title="'.$search.'" aria-label="'.$search.'">'.self::icon('search').'</button>'
            .'<input type="search" name="query" maxlength="160" autocomplete="off" placeholder="'.$search.'" aria-label="'.$tr('搜索发件人或主题','Keresés feladó vagy tárgy szerint').'">'
            .'<button type="button" class="hmb-icon" data-hmb-open title="'.$filter.'" aria-label="'.$filter.'" aria-expanded="false" aria-controls="hmb-filters">'.self::icon('filters').'</button></form>';
        echo '<form id="hmb-filters" class="hmb-filters" role="search" aria-label="'.$filter.'" hidden><div><strong>'.$filter.'</strong>'
            .'<button type="button" class="hmb-icon" data-hmb-close title="'.$close.'" aria-label="'.$close.'">'.self::icon('close').'</button></div>';
        foreach (['sender'=>$tr('发件人','Feladó'),'subject'=>$tr('主题','Tárgy'),'start'=>$tr('开始日期','Kezdő dátum'),'end'=>$tr('结束日期','Záró dátum')] as $key=>$label) {
            $text = $key === 'sender' || $key === 'subject';
            echo '<label>'.$label.'<input name="'.$key.'" type="'.($text ? 'search" maxlength="160" autocomplete="off' : 'date').'"></label>';
        }
        echo '<p data-hmb-date-error role="alert" hidden></p><div class="hmb-actions"><button type="submit">'.$tr('搜索','Keresés').'</button></div></form>'
            .'<div class="hmb-filter-result" hidden><span data-hmb-filter-text></span><button type="button" data-hmb-clear>'.$tr('清除筛选','Szűrők törlése').'</button></div></div>';
    }

    public static function row(array $row, string $url, string $folder, bool $current, callable $tr): void {
        $actor = (string)($folder === 'sent' ? $row['to'] : $row['from']);
        preg_match('/[\p{L}\p{N}]/u',$actor,$initial);
        $date = self::date((string)$row['date']);
        echo '<p class="hmb-row"'.($current ? ' data-hmb-current' : '').'><span class="hmb-avatar" aria-hidden="true">'.esc_html($initial[0] ?? '?').'</span>'
            .'<a href="'.esc_url($url).'"'.($current ? ' aria-current="page"' : '').'>'.($row['subject'] !== '' ? esc_html($row['subject']) : $tr('无主题','(Nincs tárgy)')).'</a>'
            .'<small><span>'.esc_html($actor).'</span><time title="'.esc_html($date).'">'.esc_html($date).'</time></small></p>';
    }

    public static function close(): void {
        echo '</section><script>'; readfile(__DIR__.'/mailbox-web.js'); echo '</script>';
    }
}
