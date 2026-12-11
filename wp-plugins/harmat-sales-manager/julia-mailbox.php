<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;
require_once __DIR__.'/mailbox-translation.php';

final class JuliaMailbox {
    private static function url(array $query = []): string {
        return add_query_arg(['view'=>'mailbox','account'=>'julia'] + $query, home_url('/sales/'));
    }

    private static function read(string $folder, string $ref, int $page): ?array {
        $dir = dirname(rtrim(ABSPATH, '/')).'/.harmat-crm-julia-mail';
        $script = $dir.'/read.py';
        if (!function_exists('proc_open') || is_link($dir) || is_link($script)
            || !is_readable($script) || (fileperms($dir) & 0077) || (fileperms($script) & 0077)) return null;
        $process = @proc_open(['/usr/bin/python3', '-I', $script, $folder, $ref, (string)$page],
            [0=>['file','/dev/null','r'],1=>['pipe','w'],2=>['file','/dev/null','w']], $pipes);
        if (!is_resource($process)) return null;
        // The helper has its own wall-clock deadline; keep a hard output cap as well.
        $limit = 524288;
        $json = stream_get_contents($pipes[1], $limit);
        fclose($pipes[1]);
        if ($json === false || strlen($json) >= $limit) proc_terminate($process);
        $status = proc_close($process);
        if ($status !== 0 || $json === false || strlen($json) >= $limit) return null;
        $data = json_decode($json, true);
        return is_array($data) && isset($data['rows']) ? $data : null;
    }

    public static function render(callable $tr, string $lang = 'zh'): void {
        if (!Portal::allowed() || !in_array($_SERVER['REQUEST_METHOD'] ?? '', ['GET','HEAD'], true)) return;
        $folder = ($_GET['folder'] ?? '') === 'sent' ? 'sent' : 'inbox';
        $ref = $_GET['mail_ref'] ?? '';
        if (!is_string($ref) || !preg_match('/^[a-f0-9]{64}$/D', $ref)) $ref = '';
        $page = filter_var($_GET['mail_page'] ?? 1, FILTER_VALIDATE_INT, ['options'=>['min_range'=>1,'max_range'=>400]]) ?: 1;
        echo '<section class="harmat-sales-panel"><div class="harmat-sales-panel-head"><h2>'
            .$tr('Júlia 邮箱（只读）','Júlia postafiókja (csak olvasás)')
            .'</h2><span>julia@harmat22.hu</span></div>';
        echo '<div class="harmat-sales-nav"><a href="'.esc_url(self::url()).'"'.($folder==='inbox' ? ' aria-current="page"' : '').'>'.$tr('收件箱','Beérkezett').'</a>'
            .'<a href="'.esc_url(self::url(['folder'=>'sent'])).'"'.($folder==='sent' ? ' aria-current="page"' : '').'>'.$tr('已发送','Elküldött').'</a></div>';
        $data = self::read($folder, $ref, $page);
        if ($data === null) { echo '<p role="status">'.$tr('暂时无法读取邮箱。','A postafiók jelenleg nem olvasható.').'</p></section>'; return; }
        $base = ['folder'=>$folder];
        echo '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:18px;overflow-wrap:anywhere"><div>';
        if (!$data['rows']) echo '<p>'.$tr('没有邮件。','Nincs levél.').'</p>';
        foreach ($data['rows'] as $row) {
            $link = self::url($base+['mail_page'=>$page,'mail_ref'=>$row['ref']]);
            echo '<p><a href="'.esc_url($link).'"'.($ref===$row['ref'] ? ' aria-current="page"' : '').'>'
                .($row['subject'] !== '' ? esc_html($row['subject']) : $tr('无主题','(Nincs tárgy)')).'</a><br><small>'
                .esc_html(($folder==='inbox' ? $row['from'] : $row['to']).' · '.$row['date']).'</small></p>';
        }
        if ($page > 1 || $data['has_next']) {
            echo '<div class="harmat-sales-nav">';
            if ($page > 1) echo '<a href="'.esc_url(self::url($base+['mail_page'=>$page-1])).'">'.$tr('上一页','Előző oldal').'</a>';
            if ($data['has_next']) echo '<a href="'.esc_url(self::url($base+['mail_page'=>$page+1])).'">'.$tr('下一页','Következő oldal').'</a>';
            echo '</div>';
        }
        echo '</div><div>';
        if ($data['message']) {
            $mail = $data['message'];
            echo '<article><h3>'.($mail['subject'] !== '' ? esc_html($mail['subject']) : $tr('无主题','(Nincs tárgy)')).'</h3><p>'
                .esc_html($mail['from'].' → '.$mail['to'].' · '.$mail['date']).'</p>';
            if (is_string($mail['body']) && trim($mail['body']) !== '') MailboxTranslation::render($lang, $tr);
            echo '<p data-mail-original style="white-space:pre-wrap;overflow-wrap:anywhere">'
                .($mail['body']===null ? $tr('这封邮件没有可显示的正文，或超出查看大小。','Nincs megjeleníthető üzenetszöveg, vagy a levél túl nagy.') : esc_html($mail['body'])).'</p>';
            if ($mail['truncated']) echo '<p>'.$tr('正文过长，仅显示部分。','Az üzenet hosszúsága miatt csak az eleje látható.').'</p>';
            echo '</article>';
        } elseif ($ref !== '') {
            echo '<p role="status">'.$tr('这封邮件不在当前页，请刷新列表后再查看。','A levél nincs ezen az oldalon. Frissítse a listát.') .'</p>';
        }
        echo '</div></div></section>';
    }
}
