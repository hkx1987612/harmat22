<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;
require_once __DIR__.'/sales-mailbox-transport.php';
require_once __DIR__.'/mailbox-translation.php';

final class Gateway {
    public function __construct(
        private readonly Transport $transport,
        private readonly \Closure $isManager,
        private readonly \Closure $validNonce,
        private readonly \Closure $reserveSend,
    ) {}

    public function read(string $folder, int $uid): array {
        if (!(($this->isManager)())) return [403, []];
        if (!in_array($folder, ['inbox', 'sent'], true) || $uid < 0) return [400, []];
        return [200, ['rows'=>$this->transport->headers($folder), 'message'=>$uid ? $this->transport->read($folder, $uid) : null]];
    }

    public function send(string $method, array $input): string {
        if (!(($this->isManager)()) || $method !== 'POST') return 'denied';
        $token = $input['mail_token'] ?? '';
        $nonce = $input['mail_nonce'] ?? '';
        if (!is_string($token) || !preg_match('/^[a-f0-9]{32}$/D', $token)
            || !is_string($nonce) || !(($this->validNonce)($token, $nonce))) return 'denied';
        $to = $input['mail_to'] ?? '';
        $subject = $input['mail_subject'] ?? '';
        $body = $input['mail_body'] ?? '';
        if (!is_string($to) || strlen($to) > 254 || !filter_var($to, FILTER_VALIDATE_EMAIL)
            || !is_string($subject) || trim($subject) === '' || strlen($subject) > 640
            || preg_match('/[\x00-\x1F\x7F]/', $subject)
            || !is_string($body) || trim($body) === '' || strlen($body) > 20000 || str_contains($body, "\0")) return 'invalid';
        try {
            $references = '';
            $uid = filter_var($input['mail_reply'] ?? '0', FILTER_VALIDATE_INT, ['options'=>['min_range'=>0]]);
            if ($uid === false) return 'invalid';
            if ($uid) {
                $original = $this->transport->read('inbox', $uid);
                if (!$original || strcasecmp($to, $original['reply_to'] ?? '') !== 0) return 'invalid';
                $references = $original['message_id'] ?? '';
            }
            if (!(($this->reserveSend)($token))) return 'repeated';
            return $this->transport->send($to, $subject, $body, $references) ? 'sent' : 'sent_no_archive';
        } catch (\Throwable $e) {
            return 'unconfirmed';
        }
    }
}

final class Portal {
    public static function allowed(): bool {
        return is_user_logged_in() && current_user_can('harmat_manage_sales');
    }

    private static function url(array $query = []): string {
        return add_query_arg(['view'=>'mailbox'] + $query, home_url('/sales/'));
    }

    private static function managerGateway(Transport $transport): Gateway {
        return new Gateway($transport, [self::class, 'allowed'](...),
            static fn($token, $nonce) => wp_verify_nonce($nonce, 'harmat-mail-send:'.$token) !== false,
            static fn($token) => self::reserveSend($token));
    }

    private static function reserveSend(string $token): bool {
        $dir = dirname(rtrim(ABSPATH, '/')).'/.harmat-crm-mailbox-attempts';
        if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) return false;
        if (is_link($dir) || (fileperms($dir) & 0077) !== 0) return false;
        $now = time();
        foreach (new \FilesystemIterator($dir) as $entry) {
            if (!$entry->isLink() && $entry->isFile() && preg_match('/^[a-f0-9]{64}$/D', $entry->getFilename())
                && $entry->getMTime() < $now - 3 * DAY_IN_SECONDS) @unlink($entry->getPathname());
        }
        // Exclusive creation deduplicates concurrent retries before SMTP is called.
        $fp = @fopen($dir.'/'.hash('sha256', get_current_user_id().':'.$token), 'x');
        if (!$fp) return false;
        fclose($fp);
        return true;
    }

    public static function prepare(): bool {
        nocache_headers();
        header('Cache-Control: private, no-store, max-age=0', true);
        header('Referrer-Policy: no-referrer', true);
        if (!self::allowed()) { status_header(403); return false; }
        $method = $_SERVER['REQUEST_METHOD'] ?? '';
        $account = $_GET['account'] ?? 'sales';
        if ($account !== 'sales' && $account !== 'julia') { status_header(400); return false; }
        if (array_key_exists('mail_preview', $_GET)) {
            self::preview($method, $account);
            return false;
        }
        if ($account === 'julia' && $method !== 'GET' && $method !== 'HEAD') {
            header('Allow: GET, HEAD');
            status_header(405);
            return false;
        }
        if ($method === 'POST') {
            $transport = EncryptedMailbox::configured();
            $status = $transport ? self::managerGateway($transport)->send($method, wp_unslash($_POST)) : 'unconfigured';
            wp_safe_redirect(self::url(['folder'=>str_starts_with($status, 'sent') ? 'sent' : 'inbox', 'mail_result'=>$status]), 303);
            return false;
        }
        if ($method !== 'GET' && $method !== 'HEAD') { status_header(405); return false; }
        return true;
    }

    private static function preview(string $method, string $account): void {
        if (!in_array($method, ['GET','HEAD'], true)) {
            header('Allow: GET, HEAD');
            status_header(405);
            return;
        }
        $selection = MailboxAttachments::selection($account, $_GET);
        if ($selection === null) { status_header(404); return; }
        [$folder,$message,$id,$page] = $selection;
        try {
            if ($account === 'julia') {
                require_once __DIR__.'/julia-mailbox.php';
                $attachment = JuliaMailbox::preview($folder, $message, $page, $id);
            } else {
                $attachment = EncryptedMailbox::configured()?->preview($folder, (int)$message, $id);
            }
        } catch (\Throwable $e) {
            $attachment = null;
        }
        MailboxAttachments::response($attachment ?? [], $method);
    }

    public static function render(string $lang): void {
        if (!self::allowed()) return;
        $hu = $lang === 'hu';
        $tr = static fn(string $zh, string $huText) => esc_html($hu ? $huText : $zh);
        $account = $_GET['account'] ?? 'sales';
        if ($account !== 'sales' && $account !== 'julia') return;
        if ($account === 'julia' && !in_array($_SERVER['REQUEST_METHOD'] ?? '', ['GET','HEAD'], true)) return;
        echo '<nav class="harmat-sales-nav" aria-label="'.$tr('邮箱','Postafiókok').'">'
            .'<a href="'.esc_url(self::url()).'"'.($account==='sales' ? ' aria-current="page"' : '').'>'.$tr('销售邮箱','Értékesítési levelezés').'</a>'
            .'<a href="'.esc_url(self::url(['account'=>'julia'])).'"'.($account==='julia' ? ' aria-current="page"' : '').'>'.$tr('Júlia 邮箱（只读）','Júlia postafiókja (csak olvasás)').'</a></nav>';
        if ($account === 'julia') {
            require_once __DIR__.'/julia-mailbox.php';
            JuliaMailbox::render($tr, $lang);
            return;
        }
        $folder = ($_GET['folder'] ?? '') === 'sent' ? 'sent' : 'inbox';
        $uid = max(0, (int)filter_var($_GET['mail_uid'] ?? 0, FILTER_VALIDATE_INT));
        $status = is_string($_GET['mail_result'] ?? null) ? $_GET['mail_result'] : '';
        $messages = [
            'sent'=>['已发送并存档。','Az üzenet elküldve és archiválva.'],
            'sent_no_archive'=>['邮件已发送，但未存入已发送文件夹。请勿重发。','Az üzenet elküldve, de mentése nem sikerült. Ne küldje újra.'],
            'unconfirmed'=>['无法确认是否已发送。请先核对邮箱，不要直接重发。','A küldés nem igazolható. Újraküldés előtt ellenőrizze a postafiókot.'],
            'invalid'=>['请检查收件人、主题和正文。','Ellenőrizze a címzettet, a tárgyat és az üzenetet.'],
            'denied'=>['发送请求已失效。','A küldési kérelem érvénytelen.'],
            'repeated'=>['发送请求已处理或正在处理，请勿重复提交。','A küldési kérelem feldolgozás alatt áll vagy már lezárult.'],
        ];
        echo '<section class="harmat-sales-panel"><div class="harmat-sales-panel-head"><h2>'.$tr('销售邮箱','Értékesítési levelezés').'</h2><span>'.esc_html(EncryptedMailbox::ADDRESS).'</span></div>';
        if (isset($messages[$status])) echo '<p role="status">'.$tr(...$messages[$status]).'</p>';
        $transport = EncryptedMailbox::configured();
        if (!$transport) { echo '<p>'.$tr('邮箱尚未连接。','A postafiók nincs csatlakoztatva.').'</p></section>'; return; }
        echo '<div class="harmat-sales-nav"><a href="'.esc_url(self::url()).'"'.($folder==='inbox' ? ' aria-current="page"' : '').'>'.$tr('收件箱','Beérkezett').'</a>'
            .'<a href="'.esc_url(self::url(['folder'=>'sent'])).'"'.($folder==='sent' ? ' aria-current="page"' : '').'>'.$tr('已发送','Elküldött').'</a>'
            .'<a href="'.esc_url(self::url(['compose'=>'1'])).'">'.$tr('写邮件','Új üzenet').'</a></div>';
        $compose = ($_GET['compose'] ?? '') === '1';
        $reply = ($_GET['reply'] ?? '') === '1' && $folder === 'inbox';
        if ($compose) self::form($tr);
        try {
            [, $data] = self::managerGateway($transport)->read($folder, $uid);
        } catch (\Throwable $e) {
            echo '<p>'.$tr('暂时无法读取邮箱。','A postafiók jelenleg nem olvasható.').'</p></section>';
            return;
        }
        echo '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:18px;overflow-wrap:anywhere"><div>';
        if (!$data['rows']) echo '<p>'.$tr('没有邮件。','Nincs levél.').'</p>';
        foreach ($data['rows'] as $row) {
            $link = self::url(['folder'=>$folder,'mail_uid'=>$row['uid']]);
            echo '<p><a href="'.esc_url($link).'">'.($row['subject'] !== '' ? esc_html($row['subject']) : $tr('无主题','(Nincs tárgy)')).'</a><br><small>'.esc_html(($folder==='inbox' ? $row['from'] : $row['to']).' · '.$row['date']).'</small></p>';
        }
        echo '</div><div>';
        $mail = $data['message'];
        if ($mail) {
            echo '<article><h3>'.esc_html($mail['subject']).'</h3><p>'.esc_html($mail['from'].' · '.$mail['date']).'</p>';
            MailboxAttachments::render($mail['attachments'] ?? [], 'sales', $folder, (string)$uid, 1, $tr);
            if (is_string($mail['body']) && trim($mail['body']) !== '') MailboxTranslation::render($lang, $tr);
            echo '<p data-mail-original style="white-space:pre-wrap;overflow-wrap:anywhere">'
                .($mail['body']===null ? $tr('此邮件无可显示的纯文本。','A levélnek nincs megjeleníthető egyszerű szövege.') : esc_html($mail['body'])).'</p></article>';
            if ($folder==='inbox' && $mail['reply_to'] !== '') {
                if ($reply) self::form($tr, $mail);
                else echo '<a href="'.esc_url(self::url(['mail_uid'=>$uid,'reply'=>'1'])).'">'.$tr('回复','Válasz').'</a>';
            }
        }
        echo '</div></div></section>';
    }

    private static function form(callable $tr, array $reply = []): void {
        $token = bin2hex(random_bytes(16));
        $from = $tr('发件人','Feladó');
        $subject = $reply ? 'Re: '.preg_replace('/^Re:\s*/i', '', $reply['subject']) : '';
        echo '<form method="post" action="'.esc_url(self::url()).'" style="display:grid;max-width:640px;gap:8px;margin:12px 0">';
        echo '<p>'.$from.'：'.esc_html(EncryptedMailbox::ADDRESS).'</p>';
        echo '<input type="hidden" name="mail_token" value="'.esc_attr($token).'"><input type="hidden" name="mail_nonce" value="'.esc_attr(wp_create_nonce('harmat-mail-send:'.$token)).'">';
        echo '<input type="hidden" name="mail_reply" value="'.esc_attr((string)($reply['uid'] ?? 0)).'">';
        echo '<label>'.$tr('收件人','Címzett').'<input style="display:block;width:100%" type="email" name="mail_to" required maxlength="254" value="'.esc_attr($reply['reply_to'] ?? '').'"'.($reply ? ' readonly' : '').'></label>';
        echo '<label>'.$tr('主题','Tárgy').'<input style="display:block;width:100%" required maxlength="160" name="mail_subject" value="'.esc_attr($subject).'"></label>';
        echo '<label>'.$tr('正文','Üzenet').'<textarea style="display:block;width:100%" name="mail_body" rows="8" maxlength="5000" required></textarea></label>';
        echo '<button type="submit" style="justify-self:start">'.$tr('发送邮件','Küldés').'</button></form>';
    }
}
