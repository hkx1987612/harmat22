<?php
declare(strict_types=1);

namespace Harmat\CrmUpdate;

defined('ABSPATH') || exit;

final class Channel {
    public const PACKAGE = 'hu.harmat22.crm.mobile';
    public const MAX_BYTES = 16 * 1024 * 1024;
    private const NAME = 'Harmat-CRM-Android.apk';

    public function __construct(private readonly string $root) {}

    private function safeFile(string $path): bool {
        return is_file($path) && !is_link($path) && realpath($path) === $path
            && (fileperms($path) & 0077) === 0;
    }

    public function manifest(): ?array {
        $path = $this->root.'/active.json';
        if (!is_dir($this->root) || is_link($this->root) || (fileperms($this->root) & 0077) !== 0 || !$this->safeFile($path)) return null;
        $raw = @file_get_contents($path, false, null, 0, 16385);
        if ($raw === false || strlen($raw) > 16384) return null;
        $r = json_decode($raw, true, 6);
        if (!is_array($r) || ($r['schema'] ?? 0) !== 1 || ($r['package'] ?? '') !== self::PACKAGE
            || !is_int($r['version_code'] ?? null) || $r['version_code'] < 1 || $r['version_code'] > 2100000000
            || !is_string($r['version_name'] ?? null) || !preg_match('/^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}(?:-test)?$/D', $r['version_name'])
            || !is_int($r['size'] ?? null) || $r['size'] < 1 || $r['size'] > self::MAX_BYTES
            || !is_int($r['min_sdk'] ?? null) || $r['min_sdk'] < 28 || $r['min_sdk'] > 100
            || !is_string($r['sha256'] ?? null) || !preg_match('/^[a-f0-9]{64}$/D', $r['sha256'])
            || !is_string($r['notes_zh'] ?? null) || strlen($r['notes_zh']) > 2000
            || !is_string($r['notes_hu'] ?? null) || strlen($r['notes_hu']) > 2000
            || !preg_match('/^[\P{C}\n\r\t]*$/uD', $r['notes_zh'])
            || !preg_match('/^[\P{C}\n\r\t]*$/uD', $r['notes_hu'])) return null;
        $apk = $this->apkPath($r);
        if (!$this->safeFile($apk) || filesize($apk) !== $r['size']) return null;
        return array_intersect_key($r, array_flip(['schema','package','version_code','version_name','size','min_sdk','sha256','notes_zh','notes_hu']));
    }

    private function apkPath(array $r): string { return $this->root.'/'.$r['version_code'].'/'.self::NAME; }

    public function openApk(array $r, mixed $version, mixed $sha) {
        if (!is_string($version) || $version !== (string)$r['version_code']
            || !is_string($sha) || !hash_equals($r['sha256'], $sha)) return null;
        $path = $this->apkPath($r);
        if (!$this->safeFile($path)) return null;
        $fp = @fopen($path, 'rb');
        if (!$fp) return null;
        $st = fstat($fp);
        $hash = hash_init('sha256');
        if (!$st || $st['size'] !== $r['size'] || hash_update_stream($hash, $fp) !== $r['size']
            || !hash_equals($r['sha256'], hash_final($hash)) || !rewind($fp)) {
            fclose($fp);
            return null;
        }
        return $fp;
    }

    // Called only after the portal's login, role, and initial-password checks.
    public static function serve(array $query, string $method): never {
        nocache_headers();
        header('Cache-Control: private, no-store, max-age=0', true);
        header('X-Content-Type-Options: nosniff', true);
        header('Cross-Origin-Resource-Policy: same-origin', true);
        header('X-Robots-Tag: noindex, nofollow', true);
        header('Referrer-Policy: no-referrer', true);
        if ($method !== 'GET' && $method !== 'HEAD') {
            header('Allow: GET, HEAD');
            status_header(405);
            exit;
        }
        $kind = $query['crm_app_update'] ?? '';
        if (!in_array($kind, ['manifest','apk'], true)) { status_header(404); exit; }
        $channel = new self(dirname(rtrim(ABSPATH, '/')).'/.harmat-crm-app-releases');
        $release = $channel->manifest();
        if ($release === null) { status_header(503); exit; }
        if ($kind === 'manifest') {
            header('Content-Type: application/json; charset=utf-8', true);
            if ($method === 'GET') echo json_encode($release, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
            exit;
        }
        $file = $channel->openApk($release, $query['v'] ?? null, $query['sha'] ?? null);
        if ($file === null) { status_header(404); exit; }
        header('Content-Type: application/vnd.android.package-archive', true);
        header('Content-Disposition: attachment; filename="Harmat-CRM-Android-'.$release['version_name'].'.apk"', true);
        header('Content-Length: '.(string)$release['size'], true);
        if ($method === 'GET') fpassthru($file);
        fclose($file);
        exit;
    }
}
