<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;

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
    private static function icon(string $name): string {
        $shape = match($name) {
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
            .' data-unknown="'.$tr('无法确认是否已发送。请先核对已发送邮件，不要重发。','A küldés nem igazolható. Ellenőrizze az elküldött leveleket, ne küldje újra.').'"';
        foreach ($errors as $code=>$labels) echo ' data-'.$code.'="'.$tr(...$labels).'"';
        echo '><ul class="hmb-files" hidden></ul><div class="hmb-compose-actions">'
            .'<button type="submit">'.self::icon('sent').$tr('发送邮件','Küldés').'</button>'
            .'<label class="hmb-attach">'.self::icon('paperclip').$attach
            .'<input type="file" name="mail_files[]" aria-label="'.$attach.'" multiple accept="'.MailboxUploads::accept().'"></label>'
            .'<span role="status" data-file-size></span></div>'
            .'<small>PDF · JPG · PNG · GIF · WebP · DOCX · XLSX · PPTX<br>'.$limit.'</small>'
            .'<div role="alert" hidden></div>'
            .'<template><button type="button" class="hmb-icon">'.self::icon('close').'</button></template></div>';
    }

    public static function open(string $account, string $folder, string $address, callable $tr): void {
        $sales = $account === 'sales';
        $title = $folder === 'sent' ? $tr('已发送','Elküldött') : $tr('收件箱','Beérkezett');
        $accountName = $sales ? $tr('销售邮箱','Értékesítési postafiók') : $tr('Júlia 邮箱','Júlia postafiókja');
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
        echo '<nav class="hmb-rail" aria-label="'.$tr('邮箱导航','Postafiók-navigáció').'">';
        echo '<h3>'.$tr('邮箱','Postafiókok').'</h3>';
        foreach (['sales'=>['H',$tr('销售邮箱','Értékesítés')],'julia'=>['J',$tr('Júlia 邮箱','Júlia postafiókja')]] as $id=>$item) {
            echo '<a class="hmb-account" href="'.esc_url(self::url($id)).'"'.($id===$account ? ' aria-current="true"' : '')
                .'><span aria-hidden="true" class="hmb-avatar">'.$item[0].'</span>'.$item[1].'</a>';
        }
        echo '<h3>'.$tr('文件夹','Mappák').'</h3>';
        foreach (['inbox'=>$tr('收件箱','Beérkezett'),'sent'=>$tr('已发送','Elküldött')] as $id=>$label) {
            echo '<a class="hmb-folder" href="'.esc_url(self::url($account,$id)).'"'.($id===$folder ? ' aria-current="page"' : '').'>'.self::icon($id).$label.'</a>';
        }
        if ($sales) echo '<a class="hmb-compose-button" href="'.esc_url(self::url('sales','inbox',['compose'=>'1'])).'">'.$tr('写邮件','Új üzenet').'</a>';
        echo '</nav>';
        echo '<div class="harmat-sales-panel-head hmb-head"><div class="hmb-heading"><h2>'.$title.'</h2><p>'
            .$accountName.(!$sales ? ' <b class="hmb-badge">'.$tr('只读','Csak olvasható').'</b>' : '').'</p></div><span>'.esc_html($address).'</span></div>';
        self::filters($tr);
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
            .'<small><span>'.esc_html($actor).'</span>'.($actor !== '' && $date !== '' ? ' · ' : '').esc_html($date).'</small></p>';
    }

    public static function close(): void {
        echo '</section><script>'; readfile(__DIR__.'/mailbox-web.js'); echo '</script>';
    }
}
