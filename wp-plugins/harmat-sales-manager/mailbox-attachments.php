<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;

final class MailboxAttachments {
    public const MAX_BYTES = 8 * 1024 * 1024;
    public const MAX_ITEMS = 20;
    private const TYPES = [
        'application/pdf'=>'pdf','image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp','image/gif'=>'gif',
    ];

    public static function validPart(string $value): bool {
        return (bool)preg_match('/^[1-9][0-9]?(?:\.[1-9][0-9]?){0,7}$/D', $value);
    }

    public static function type(string $mime, string $name): string {
        $mime = strtolower($mime);
        if ($mime === 'image/jpg') return 'image/jpeg';
        if (isset(self::TYPES[$mime])) return $mime;
        if ($mime !== 'application/octet-stream') return '';
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        if ($ext === 'jpeg') $ext = 'jpg';
        return array_search($ext, self::TYPES, true) ?: '';
    }

    public static function validBytes(string $bytes, string $type): bool {
        if (!isset(self::TYPES[$type]) || $bytes === '' || strlen($bytes) > self::MAX_BYTES) return false;
        return match ($type) {
            'application/pdf' => (bool)preg_match('/^%PDF-[12]\.[0-9](?:\r|\n)/', substr($bytes, 0, 12)),
            'image/jpeg' => str_starts_with($bytes, "\xFF\xD8\xFF"),
            'image/png' => str_starts_with($bytes, "\x89PNG\r\n\x1A\n"),
            'image/webp' => str_starts_with($bytes, 'RIFF') && substr($bytes, 8, 4) === 'WEBP',
            'image/gif' => str_starts_with($bytes, 'GIF87a') || str_starts_with($bytes, 'GIF89a'),
        };
    }

    private static function nonce(string $account, string $folder, string $message, string $part, int $page): string {
        return 'harmat-preview:'.$account.':'.$folder.':'.$message.':'.$part.':'.$page;
    }

    public static function render(array $items, string $account, string $folder, string $message, int $page, callable $tr): void {
        $base = ['view'=>'mailbox','account'=>$account,'folder'=>$folder]
            + ($account === 'julia' ? ['mail_ref'=>$message,'mail_page'=>$page] : ['mail_uid'=>$message]);
        $links = [];
        foreach (array_slice($items, 0, self::MAX_ITEMS) as $item) {
            $id = $item['id'] ?? '';
            $type = $item['type'] ?? '';
            if (!is_string($id) || !self::validPart($id) || !is_string($type) || !isset(self::TYPES[$type])) continue;
            $raw = is_string($item['name'] ?? null) ? $item['name'] : '';
            $title = trim(preg_replace('~[\p{C}/\\\\]~u', '_', $raw) ?? '');
            preg_match('/^.{0,150}/u', $title, $short);
            $title = empty($short[0]) ? 'attachment.'.self::TYPES[$type] : $short[0];
            $url = add_query_arg($base+['mail_preview'=>$id,'preview_token'=>wp_create_nonce(self::nonce($account,$folder,$message,$id,$page))], home_url('/sales/'));
            $image = str_starts_with($type, 'image/');
            $links[] = '<li style="margin:5px 0"><a href="'.esc_url($url).'" target="_blank" rel="noopener noreferrer"'
                .($image ? ' data-mail-preview-image' : '').'>'.esc_html($title).'</a> <small>'
                .($image ? $tr('图片','Kép') : 'PDF').'</small></li>';
        }
        if (!$links) return;
        echo '<section data-mail-attachments style="margin:12px 0;overflow-wrap:anywhere"><strong>'.$tr('邮件附件','Mellékletek').'</strong><ul style="padding-left:22px">'
            .implode('', $links).'</ul><dialog data-mail-image-dialog style="max-width:min(92vw,1000px);max-height:90vh;padding:14px;box-sizing:border-box">'
            .'<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><strong data-mail-image-name></strong>'
            .'<button type="button" class="harmat-sales-secondary-action" data-mail-close>'.$tr('关闭','Bezárás').'</button></div>'
            .'<p data-mail-image-error role="status" hidden>'.$tr('无法预览这张图片。','A kép előnézete nem érhető el.').'</p>'
            .'<img data-mail-image alt="" style="display:block;max-width:100%;max-height:74vh;width:auto;height:auto;margin:10px auto 0;object-fit:contain"></dialog></section>';
        echo '<script>';
        readfile(__DIR__.'/mailbox-attachments.js');
        echo '</script>';
    }

    public static function selection(string $account, array $query): ?array {
        $folder = $query['folder'] ?? 'inbox';
        $part = $query['mail_preview'] ?? '';
        $token = $query['preview_token'] ?? '';
        if (!in_array($folder, ['inbox','sent'], true) || !is_string($part) || !self::validPart($part)
            || !is_string($token) || !preg_match('/^[a-z0-9]{10}$/D', $token)) return null;
        if ($account === 'julia' && !isset($query['mail_uid'])) {
            $message = $query['mail_ref'] ?? '';
            if (!is_string($message) || !preg_match('/^[a-f0-9]{64}$/D', $message)) return null;
            $page = filter_var($query['mail_page'] ?? 1, FILTER_VALIDATE_INT, ['options'=>['min_range'=>1,'max_range'=>400]]);
            if ($page === false) return null;
        } elseif ($account === 'sales' && !array_key_exists('mail_ref', $query) && !array_key_exists('mail_page', $query)) {
            $message = $query['mail_uid'] ?? '';
            if (!is_string($message) || !preg_match('/^[1-9][0-9]{0,9}$/D', $message) || (int)$message > 4294967295) return null;
            $page = 1;
        } else {
            return null;
        }
        if (wp_verify_nonce($token, self::nonce($account,$folder,$message,$part,$page)) === false) return null;
        return [$folder,$message,$part,$page];
    }

    public static function response(array $attachment, string $method): void {
        $type = $attachment['type'] ?? '';
        $bytes = $attachment['bytes'] ?? '';
        if (!is_string($type) || !is_string($bytes) || !self::validBytes($bytes, $type)) {
            status_header(404);
            return;
        }
        // Binary previews leave the portal's HTML response buffer before sending bytes.
        while (ob_get_level() > 0) {
            $buffer = ob_get_status();
            if (!(($buffer['flags'] ?? 0) & PHP_OUTPUT_HANDLER_REMOVABLE) || !ob_end_clean()) break;
        }
        header('Content-Type: '.$type, true);
        header('Content-Disposition: inline; filename="mail-attachment.'.self::TYPES[$type].'"', true);
        header('Content-Length: '.(string)strlen($bytes), true);
        header('X-Content-Type-Options: nosniff', true);
        header('Cross-Origin-Resource-Policy: same-origin', true);
        header("Content-Security-Policy: default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'", true);
        header('X-Robots-Tag: noindex, nofollow', true);
        if ($method === 'GET') echo $bytes;
        // The CRM's normal response wrapper post-processes only HTML.
        exit;
    }
}
