<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;
require_once __DIR__.'/mailbox-translation.php';
require_once __DIR__.'/mailbox-attachments.php';
require_once __DIR__.'/mailbox-ai.php';

final class JuliaMailbox {
    private static function url(array $query = []): string {
        return add_query_arg(['view'=>'mailbox','account'=>'julia'] + $query, home_url('/sales/'));
    }

    private static function run(string $folder, string $ref, int $page, string $part = ''): ?string {
        $dir = dirname(rtrim(ABSPATH, '/')).'/.harmat-crm-julia-mail';
        $script = $dir.'/read.py';
        if (!function_exists('proc_open') || is_link($dir) || is_link($script)
            || !is_readable($script) || (fileperms($dir) & 0077) || (fileperms($script) & 0077)) return null;
        $command = ['/usr/bin/python3', '-I', $script, $folder, $ref, (string)$page];
        if ($part !== '') $command[] = $part;
        $process = @proc_open($command,
            [0=>['file','/dev/null','r'],1=>['pipe','w'],2=>['file','/dev/null','w']], $pipes);
        if (!is_resource($process)) return null;
        // The helper has its own wall-clock deadline; keep a hard output cap as well.
        $limit = $part === '--index' ? 2097152 : ($part === '' ? 524288 : MailboxAttachments::MAX_BYTES + 64);
        $output = stream_get_contents($pipes[1], $limit);
        fclose($pipes[1]);
        if ($output === false || strlen($output) >= $limit) proc_terminate($process);
        $status = proc_close($process);
        return $status === 0 && $output !== false && strlen($output) < $limit ? $output : null;
    }

    private static function read(string $folder, string $ref, int $page): ?array {
        $json = self::run($folder, $ref, $page);
        if ($json === null) return null;
        $data = json_decode($json, true);
        return is_array($data) && isset($data['rows']) ? $data : null;
    }

    public static function forTranslation(string $ref,int $page): ?array {
        if (!Portal::allowed() || !preg_match('/^[a-f0-9]{64}$/D',$ref) || $page<1 || $page>400) return null;
        return self::read('inbox',$ref,$page)['message']??null;
    }

    public static function searchHeaders(string $folder): ?array {
        if (!Portal::allowed() || !in_array($folder, ['inbox','sent'], true)) return null;
        $json = self::run($folder, '', 1, '--index');
        if ($json === null) return null;
        $data = json_decode($json, true);
        return is_array($data['rows'] ?? null) ? ['rows'=>$data['rows'], 'limited'=>!empty($data['has_next'])] : null;
    }

    public static function preview(string $folder, string $ref, int $page, string $part): ?array {
        if (!Portal::allowed() || !MailboxAttachments::validPart($part)) return null;
        $data = self::run($folder, $ref, $page, $part);
        if ($data === null) return null;
        $fields = explode("\n", $data, 2);
        if (count($fields) !== 2 || !MailboxAttachments::validBytes($fields[1], $fields[0])) return null;
        return ['type'=>$fields[0],'bytes'=>$fields[1]];
    }

    public static function render(callable $tr, string $lang = 'zh'): void {
        if (!Portal::allowed() || !in_array($_SERVER['REQUEST_METHOD'] ?? '', ['GET','HEAD'], true)) return;
        $folder = ($_GET['folder'] ?? '') === 'sent' ? 'sent' : 'inbox';
        $ref = $_GET['mail_ref'] ?? '';
        if (!is_string($ref) || !preg_match('/^[a-f0-9]{64}$/D', $ref)) $ref = '';
        $page = filter_var($_GET['mail_page'] ?? 1, FILTER_VALIDATE_INT, ['options'=>['min_range'=>1,'max_range'=>400]]) ?: 1;
        MailboxWeb::open('julia', $folder, 'julia@harmat22.hu', $tr);
        $data = self::read($folder, $ref, $page);
        if ($data === null) { echo '<p role="status">'.$tr('暂时无法读取邮箱。','A postafiók jelenleg nem olvasható.').'</p>'; MailboxWeb::close(); return; }
        $base = ['folder'=>$folder];
        echo '<div data-hmb-split><div class="hmb-list">';
        if (!$data['rows']) echo '<p>'.$tr('没有邮件。','Nincs levél.').'</p>';
        foreach ($data['rows'] as $row) {
            $link = self::url($base+['mail_page'=>$page,'mail_ref'=>$row['ref']]);
            MailboxWeb::row($row, $link, $folder, $ref===$row['ref'], $tr);
        }
        if ($page > 1 || $data['has_next']) {
            echo '<div class="harmat-sales-nav">';
            if ($page > 1) echo '<a href="'.esc_url(self::url($base+['mail_page'=>$page-1])).'">'.$tr('上一页','Előző oldal').'</a>';
            if ($data['has_next']) echo '<a href="'.esc_url(self::url($base+['mail_page'=>$page+1])).'">'.$tr('下一页','Következő oldal').'</a>';
            echo '</div>';
        }
        echo '</div><div class="hmb-reader">';
        if ($data['message']) {
            $mail = $data['message'];
            echo '<article><h3>'.($mail['subject'] !== '' ? esc_html($mail['subject']) : $tr('无主题','(Nincs tárgy)')).'</h3><p>'
                .esc_html($mail['from'].' → '.$mail['to'].' · '.$mail['date']).'</p>';
            if ($folder==='inbox') MailAI::render($mail,'julia',$ref,$page,$lang,$tr);
            if (is_string($mail['body']) && trim($mail['body']) !== '') MailboxTranslation::render($lang, $tr);
            echo '<p data-mail-original style="white-space:pre-wrap;overflow-wrap:anywhere">'
                .($mail['body']===null ? $tr('这封邮件没有可显示的正文，或超出查看大小。','Nincs megjeleníthető üzenetszöveg, vagy a levél túl nagy.') : esc_html($mail['body'])).'</p>';
            if ($mail['truncated']) echo '<p>'.$tr('正文过长，仅显示部分。','Az üzenet hosszúsága miatt csak az eleje látható.').'</p>';
            MailboxAttachments::render($mail['attachments'] ?? [], 'julia', $folder, $ref, $page, $tr);
            echo '</article>';
        } elseif ($ref !== '') {
            echo '<p role="status">'.$tr('这封邮件不在当前页，请刷新列表后再查看。','A levél nincs ezen az oldalon. Frissítse a listát.') .'</p>';
        } else {
            echo '<p class="hmb-empty">'.$tr('未选中邮件','Nincs kiválasztott levél').'</p>';
        }
        echo '</div></div>';
        MailboxWeb::close();
    }
}
