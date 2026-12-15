<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;

final class MailboxUploads {
    public const MAX_FILES = 5;
    public const MAX_TOTAL = 12 * 1024 * 1024;
    private const OFFICE = [
        'docx'=>['word/document.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        'xlsx'=>['xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        'pptx'=>['ppt/presentation.xml','application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    ];

    public static function accept(): string {
        return '.pdf,.jpg,.jpeg,.png,.gif,.webp,.'.implode(',.', array_keys(self::OFFICE));
    }

    // Validate the package directory only. Never unpack an attachment or publish it to WordPress.
    private static function officeType(string $path, string $ext): string {
        if (@file_get_contents($path, false, null, 0, 4) !== "PK\x03\x04") return '';
        require_once ABSPATH.'wp-admin/includes/class-pclzip.php';
        $entries = @(new \PclZip($path))->listContent();
        if (!is_array($entries)) return '';
        $names = [];
        foreach ($entries as $entry) {
            $name = $entry['filename'];
            if (preg_match('~(?:^|/)(?:vbaProject\.bin|\.\.)(?:/|$)~i', $name)) return '';
            $names[$name] = true;
        }
        [$main, $type] = self::OFFICE[$ext];
        return isset($names['[Content_Types].xml'], $names['_rels/.rels'], $names[$main]) ? $type : '';
    }

    private static function verifiedType(string $path, string $name): string {
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        if (isset(self::OFFICE[$ext])) return self::officeType($path, $ext);
        $type = MailboxAttachments::type('application/octet-stream', $name);
        if ($type === '' || (new \finfo(FILEINFO_MIME_TYPE))->file($path) !== $type) return '';
        if ($type === 'application/pdf') {
            $header = file_get_contents($path, false, null, 0, 12);
            return is_string($header) && MailboxAttachments::validBytes($header, $type) ? $type : '';
        }
        $size = @getimagesize($path);
        return ($size['mime'] ?? '') === $type && $size[0] > 0 && $size[1] > 0 ? $type : '';
    }

    // Reject the whole batch before claiming the one-use send token, including partial PHP uploads.
    public static function collect(array $files, mixed $expected): array|string {
        if ($expected !== null && (!is_string($expected) || !preg_match('/^\d{1,3}$/D', $expected))) return 'upload_error';
        if (!$files) return (int)$expected === 0 ? [] : 'upload_error';
        $batch = $files['mail_files'] ?? null;
        if (count($files) !== 1 || !is_array($batch) || !is_array($batch['error'] ?? null)
            || !array_is_list($batch['error']) || !$batch['error']) return 'upload_error';
        $count = count($batch['error']);
        if ($count > self::MAX_FILES) return 'upload_limit';
        foreach (['name','tmp_name','size'] as $field) {
            if (!is_array($batch[$field] ?? null) || !array_is_list($batch[$field])
                || count($batch[$field]) !== $count) return 'upload_error';
        }
        if ($batch['error'] === [UPLOAD_ERR_NO_FILE] && $batch['name'] === [''] && (int)$expected === 0) return [];
        if ($expected !== null && (int)$expected !== $count) return 'upload_error';
        $total = 0;
        $attachments = [];
        foreach ($batch['error'] as $i=>$error) {
            if (in_array($error, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) return 'upload_limit';
            $path = $batch['tmp_name'][$i];
            $name = $batch['name'][$i];
            $size = $batch['size'][$i];
            if ($error !== UPLOAD_ERR_OK || !is_string($path) || !is_uploaded_file($path)
                || !is_int($size) || $size < 1 || filesize($path) !== $size) return 'upload_error';
            $total += $size;
            if ($size > MailboxAttachments::MAX_BYTES || $total > self::MAX_TOTAL) return 'upload_limit';
            if (!is_string($name) || strlen($name) > 240 || trim($name) !== $name
                || preg_match('~[\p{C}/\\\\:"<>|]~u', $name) !== 0
                || preg_match('/\.(?:exe|cmd|bat|js|php\d*|html?|svg|scr|ps1)\./i', $name)) return 'upload_type';
            $type = self::verifiedType($path, $name);
            if ($type === '') return 'upload_type';
            $attachments[] = ['path'=>$path, 'name'=>$name, 'type'=>$type];
        }
        return $attachments;
    }
}
