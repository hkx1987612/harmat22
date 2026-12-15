<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;
require_once __DIR__.'/mailbox-attachments.php';

interface Transport {
    public function headers(string $folder): array;
    public function read(string $folder, int $uid): ?array;
    public function send(string $to, string $subject, string $body, string $references, array $attachments = [], ?string $html = null): bool;
}

final class EncryptedMailbox implements Transport {
    public const ADDRESS = 'ertekesites@harmat22.hu';
    private const HOST = 'we040.tarhely.com';
    private const SERVER = '{we040.tarhely.com:993/imap/ssl}';
    private const BODY_LIMIT = 131072;

    public function __construct(private readonly string $password) {}

    public static function configured(): ?self {
        $file = dirname(rtrim(ABSPATH, '/')).'/.harmat-crm-sales-mailbox.json';
        if (!function_exists('imap_open') || !is_readable($file) || !is_file($file) || is_link($file)
            || (fileperms($file) & 0077) || filesize($file) > 2048) return null;
        $settings = json_decode((string)@file_get_contents($file, false, null, 0, 2049), true);
        $password = $settings['password'] ?? null;
        return is_string($password) && $password !== '' && !preg_match('/[\x00\r\n]/', $password) ? new self($password) : null;
    }

    private function connect() {
        foreach ([IMAP_OPENTIMEOUT, IMAP_READTIMEOUT, IMAP_WRITETIMEOUT, IMAP_CLOSETIMEOUT] as $timeout) {
            imap_timeout($timeout, 6);
        }
        $link = @imap_open(self::SERVER, self::ADDRESS, $this->password, OP_HALFOPEN, 1, ['DISABLE_AUTHENTICATOR'=>'GSSAPI']);
        if (!$link) { imap_errors(); imap_alerts(); throw new \RuntimeException('imap unavailable'); }
        return $link;
    }

    private function withConnection(callable $work) {
        $link = $this->connect();
        try { return $work($link); }
        finally { @imap_close($link); imap_errors(); imap_alerts(); }
    }

    private function name($link, string $folder): string {
        if ($folder === 'inbox') return self::SERVER.'INBOX';
        if ($folder !== 'sent') throw new \InvalidArgumentException('unsupported folder');
        $list = @imap_list($link, self::SERVER, '*') ?: [];
        foreach (['Sent', 'INBOX.Sent'] as $name) {
            if (in_array(self::SERVER.$name, $list, true)) return self::SERVER.$name;
        }
        throw new \RuntimeException('sent folder unavailable');
    }

    private function inFolder(string $folder, callable $work) {
        return $this->withConnection(function ($link) use ($folder, $work) {
            if (!@imap_reopen($link, $this->name($link, $folder), OP_READONLY, 1)) {
                throw new \RuntimeException('folder unavailable');
            }
            return $work($link);
        });
    }

    private static function header($value): string {
        $value = substr((string)$value, 0, 2000);
        $decoded = @iconv_mime_decode($value, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
        return trim(preg_replace('/[\r\n\x00]/', ' ', $decoded === false ? $value : $decoded) ?? '');
    }

    private static function summary(object $header): array {
        return ['uid' => (int)$header->uid, 'subject' => self::header($header->subject ?? ''),
            'from' => self::header($header->from ?? ''), 'to' => self::header($header->to ?? ''),
            'date' => self::header($header->date ?? '')];
    }

    public function headers(string $folder): array {
        return $this->inFolder($folder, static function ($link): array {
            $count = imap_num_msg($link);
            if ($count === false) throw new \RuntimeException('message count unavailable');
            if ($count === 0) return [];
            $rows = @imap_fetch_overview($link, max(1, $count - 29).':'.$count);
            if ($rows === false) throw new \RuntimeException('message list unavailable');
            return array_map([self::class,'summary'], array_reverse($rows));
        });
    }

    public function searchHeaders(string $folder): array {
        return $this->inFolder($folder, static function ($link): array {
            $count = imap_num_msg($link);
            if ($count === false) throw new \RuntimeException('message count unavailable');
            if ($count === 0) return ['rows'=>[], 'limited'=>false];
            $limit = MailboxWeb::INDEX_LIMIT;
            $rows = @imap_fetch_overview($link, max(1, $count - $limit + 1).':'.$count);
            if ($rows === false) throw new \RuntimeException('message list unavailable');
            return ['rows'=>array_map([self::class,'summary'], array_reverse($rows)), 'limited'=>$count > $limit];
        });
    }

    private static function plainPart(object $part, string $subtype, string $index = '1', int $depth = 0): ?array {
        if ($depth > 8 || strtoupper((string)($part->disposition ?? '')) === 'ATTACHMENT') return null;
        if ((int)($part->type ?? -1) === 0 && strtoupper((string)($part->subtype ?? '')) === $subtype) {
            return [(object)$part, $index];
        }
        if ((int)($part->type ?? -1) !== 1) return null;
        foreach (array_slice((array)($part->parts ?? []), 0, 50) as $j => $child) {
            $next = $depth === 0 ? (string)($j + 1) : $index.'.'.($j + 1);
            $candidate = self::plainPart($child, $subtype, $next, $depth + 1);
            if ($candidate !== null) return $candidate;
        }
        return null;
    }

    private static function decode(string $raw, object $part): string|false {
        return match ((int)($part->encoding ?? 0)) {
            ENCBASE64 => base64_decode($raw, true), ENCQUOTEDPRINTABLE => quoted_printable_decode($raw), default => $raw,
        };
    }

    private static function plainText($link, int $uid, object $tree): ?string {
        $found = self::plainPart($tree, 'PLAIN') ?? self::plainPart($tree, 'HTML');
        if ($found === null) return null;
        [$part, $section] = $found;
        if (!isset($part->bytes) || $part->bytes > self::BODY_LIMIT) return null;
        $raw = @imap_fetchbody($link, $uid, $section, FT_UID | FT_PEEK);
        if (!is_string($raw) || strlen($raw) > self::BODY_LIMIT) return null;
        $decoded = self::decode($raw, $part);
        if (!is_string($decoded)) return null;
        $charset = 'UTF-8';
        foreach (($part->parameters ?? []) as $param) {
            if (strtolower($param->attribute) === 'charset' && preg_match('/^[A-Za-z0-9._-]{1,40}$/D', $param->value)) {
                $charset = $param->value;
                break;
            }
        }
        $text = @iconv($charset, 'UTF-8//IGNORE', $decoded);
        if (!is_string($text)) return null;
        $text = str_replace("\0", '', $text);
        return strtoupper((string)($part->subtype ?? '')) === 'HTML' ? self::htmlText($text) : $text;
    }

    private static function htmlText(string $html): string {
        $html = preg_replace('~</?(?:br|p|div|li|tr|h[1-6])\b[^>]*>~i', "\n", $html) ?? '';
        return trim(html_entity_decode(wp_strip_all_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }

    private static function attachments(object $tree): array {
        $result = [];
        $remaining = 160;
        $visit = static function (object $node, string $index = '', int $depth = 0) use (&$visit, &$remaining, &$result): void {
            if ($depth > 8 || $remaining-- <= 0 || count($result) >= MailboxAttachments::MAX_ITEMS) return;
            $primary = (int)($node->type ?? -1);
            if ($primary === 1) {
                foreach (array_slice((array)($node->parts ?? []), 0, 50) as $i=>$child) {
                    if ($remaining <= 0 || count($result) >= MailboxAttachments::MAX_ITEMS) break;
                    $visit($child, ($index === '' ? '' : $index.'.').($i+1), $depth+1);
                }
                return;
            }
            if ($primary !== 3 && $primary !== 5) return;
            $name = '';
            foreach (array_merge((array)($node->dparameters ?? []), (array)($node->parameters ?? [])) as $parameter) {
                if (!in_array(strtolower((string)($parameter->attribute ?? '')), ['filename','name'], true)) continue;
                $name = self::header($parameter->value ?? '');
                break;
            }
            $mime = ($primary === 3 ? 'application/' : 'image/').($node->subtype ?? '');
            $type = MailboxAttachments::type($mime, $name);
            if ($type === '' || ($node->bytes ?? 0) < 1 || $node->bytes > MailboxAttachments::MAX_BYTES * 3) return;
            $id = $index === '' ? '1' : $index;
            $result[$id] = ['id'=>$id,'type'=>$type,'name'=>$name,'part'=>$node];
        };
        $visit($tree);
        return $result;
    }

    public function preview(string $folder, int $uid, string $id): ?array {
        if ($uid < 1 || !MailboxAttachments::validPart($id)) return null;
        return $this->inFolder($folder, static function ($link) use ($uid, $id): ?array {
            $tree = @imap_fetchstructure($link, $uid, FT_UID);
            $entry = $tree ? (self::attachments($tree)[$id] ?? null) : null;
            if ($entry === null) return null;
            $raw = @imap_fetchbody($link, $uid, $id, FT_UID | FT_PEEK);
            if (!is_string($raw) || strlen($raw) > MailboxAttachments::MAX_BYTES * 3) return null;
            $data = self::decode($raw, $entry['part']);
            return is_string($data) && MailboxAttachments::validBytes($data, $entry['type'])
                ? ['type'=>$entry['type'],'bytes'=>$data] : null;
        });
    }

    private static function replyAddress(string $from): string {
        $result = @imap_rfc822_parse_adrlist($from, 'invalid.invalid');
        if (!is_array($result) || count($result) !== 1) return '';
        $address = ($result[0]->mailbox ?? '').'@'.($result[0]->host ?? '');
        return str_ends_with($address, '@invalid.invalid') || !filter_var($address, FILTER_VALIDATE_EMAIL) ? '' : $address;
    }

    public function read(string $folder, int $uid): ?array {
        return $this->inFolder($folder, static function ($link) use ($uid): ?array {
            $rows = @imap_fetch_overview($link, (string)$uid, FT_UID);
            if (!$rows || (int)$rows[0]->uid !== $uid) return null;
            $header = $rows[0];
            $id = (string)($header->message_id ?? '');
            $tree = @imap_fetchstructure($link, $uid, FT_UID);
            $parts = $tree ? self::attachments($tree) : [];
            $items = array_map(static fn(array $part): array => array_intersect_key($part, ['id'=>1,'type'=>1,'name'=>1]), array_values($parts));
            return self::summary($header) + ['body'=>$tree ? self::plainText($link, $uid, $tree) : null,
                'attachments'=>$items,
                'reply_to'=>self::replyAddress((string)($header->from ?? '')),
                'message_id'=>preg_match('/^<[A-Za-z0-9.!#$%&*+_=?^~-]+@[A-Za-z0-9.-]+>$/D', $id) ? $id : ''];
        });
    }

    private static function message(string $to, string $subject, string $body, string $references, array $attachments, ?string $html = null): \PHPMailer\PHPMailer\PHPMailer {
        require_once ABSPATH.WPINC.'/PHPMailer/Exception.php';
        require_once ABSPATH.WPINC.'/PHPMailer/PHPMailer.php';
        require_once ABSPATH.WPINC.'/PHPMailer/SMTP.php';

        $mail = new \PHPMailer\PHPMailer\PHPMailer(true);
        $mail->isSMTP();
        $mail->CharSet = 'UTF-8';
        $mail->setFrom(self::ADDRESS, 'Harmat Lakópark', false);
        $mail->addAddress($to);
        $mail->Subject = $subject;
        $mail->Body = $html ?? $body;
        if ($html !== null) {
            $mail->isHTML(true);
            $mail->AltBody = $body;
            $mail->Encoding = $mail::ENCODING_QUOTED_PRINTABLE;
        }
        foreach ($attachments as $file) {
            if (!$mail->addAttachment($file['path'], $file['name'], $mail::ENCODING_BASE64, $file['type'])) {
                throw new \RuntimeException('attachment unavailable');
            }
        }
        if ($references !== '') {
            $mail->addCustomHeader('In-Reply-To', $references);
            $mail->addCustomHeader('References', $references);
        }
        return $mail;
    }

    public function send(string $to, string $subject, string $body, string $references, array $attachments = [], ?string $html = null): bool {
        return $this->withConnection(function ($link) use ($to, $subject, $body, $references, $attachments, $html): bool {
            $sentFolder = $this->name($link, 'sent');
            $mail = self::message($to, $subject, $body, $references, $attachments, $html);
            $mail->Host = self::HOST;
            $mail->Port = 465;
            $mail->SMTPSecure = $mail::ENCRYPTION_SMTPS;
            $mail->SMTPAuth = true;
            $mail->Username = self::ADDRESS;
            $mail->Password = $this->password;
            $mail->Timeout = 12;
            if (!$mail->send()) throw new \RuntimeException('delivery unconfirmed');
            // SMTP accepted delivery. A failed Sent append must never cause a resend.
            try { return @imap_append($link, $sentFolder, $mail->getSentMIMEMessage(), '\\Seen'); }
            catch (\Throwable $e) { return false; }
        });
    }
}
