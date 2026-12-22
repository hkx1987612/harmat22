<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;
require_once __DIR__.'/sales-mailbox-transport.php';
require_once __DIR__.'/mailbox-uploads.php';
require_once __DIR__.'/mailbox-translation.php';
require_once __DIR__.'/mailbox-web.php';
require_once __DIR__.'/mailbox-ai.php';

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

    public function send(string $method, array $input, array $files = []): string {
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
        $html = MailboxFormat::html($body, $input['mail_styles'] ?? '');
        if ($html === false) return 'invalid';
        try {
            $attachments = MailboxUploads::collect($files, $input['mail_file_count'] ?? null);
            if (is_string($attachments)) return $attachments;
        } catch (\Throwable $e) {
            return 'upload_error';
        }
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
            return $this->transport->send($to, $subject, $body, $references, $attachments, $html) ? 'sent' : 'sent_no_archive';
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
        if (array_key_exists('mail_ai', $_GET)) {
            MailAI::respond($method, $account);
            return false;
        }
        if (array_key_exists('mail_preview', $_GET)) {
            self::preview($method, $account);
            return false;
        }
        if (array_key_exists('mail_index', $_GET)) {
            MailboxWeb::indexResponse($account, $method);
        }
        if ($account === 'julia' && $method !== 'GET' && $method !== 'HEAD') {
            header('Allow: GET, HEAD');
            status_header(405);
            return false;
        }
        if ($method === 'POST') {
            $transport = EncryptedMailbox::configured();
            $status = $transport ? self::managerGateway($transport)->send($method, wp_unslash($_POST), $_FILES) : 'unconfigured';
            $url = self::url(['folder'=>str_starts_with($status, 'sent') ? 'sent' : 'inbox', 'mail_result'=>$status]);
            if (($_POST['mail_response'] ?? '') === 'json') {
                wp_send_json(['status'=>$status, 'url'=>$url]);
            }
            wp_safe_redirect($url, 303);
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
        if ($account === 'julia') {
            require_once __DIR__.'/julia-mailbox.php';
            JuliaMailbox::render($tr, $lang);
            return;
        }
        $folder = ($_GET['folder'] ?? '') === 'sent' ? 'sent' : 'inbox';
        $uid = max(0, (int)filter_var($_GET['mail_uid'] ?? 0, FILTER_VALIDATE_INT));
        $status = is_string($_GET['mail_result'] ?? null) ? $_GET['mail_result'] : '';
        $messages = self::UPLOAD_ERRORS + [
            'sent'=>['已发送并存档。','Az üzenet elküldve és archiválva.'],
            'sent_no_archive'=>['邮件已发送，但未存入已发送文件夹。请勿重发。','Az üzenet elküldve, de mentése nem sikerült. Ne küldje újra.'],
            'unconfirmed'=>['无法确认是否已发送。请先核对邮箱，不要直接重发。','A küldés nem igazolható. Újraküldés előtt ellenőrizze a postafiókot.'],
            'invalid'=>['请检查收件人、主题和正文。','Ellenőrizze a címzettet, a tárgyat és az üzenetet.'],
            'denied'=>['发送请求已失效。','A küldési kérelem érvénytelen.'],
            'repeated'=>['发送请求已处理或正在处理，请勿重复提交。','A küldési kérelem feldolgozás alatt áll vagy már lezárult.'],
        ];
        MailboxWeb::open('sales', $folder, EncryptedMailbox::ADDRESS, $tr);
        if (isset($messages[$status])) echo '<p role="status">'.$tr(...$messages[$status]).'</p>';
        $transport = EncryptedMailbox::configured();
        if (!$transport) { echo '<p>'.$tr('邮箱尚未连接。','A postafiók nincs csatlakoztatva.').'</p>'; MailboxWeb::close(); return; }
        $compose = ($_GET['compose'] ?? '') === '1';
        $reply = ($_GET['reply'] ?? '') === '1' && $folder === 'inbox';
        if (!$reply) self::form($tr, [], !$compose);
        try {
            [, $data] = self::managerGateway($transport)->read($folder, $uid);
        } catch (\Throwable $e) {
            echo '<p>'.$tr('暂时无法读取邮箱。','A postafiók jelenleg nem olvasható.').'</p>';
            MailboxWeb::close();
            return;
        }
        echo '<div data-hmb-split><div class="hmb-list">';
        if (!$data['rows']) echo '<p>'.$tr('没有邮件。','Nincs levél.').'</p>';
        foreach ($data['rows'] as $row) {
            $link = self::url(['folder'=>$folder,'mail_uid'=>$row['uid']]);
            MailboxWeb::row($row, $link, $folder, $uid===$row['uid'], $tr);
        }
        echo '</div><div class="hmb-reader">';
        $mail = $data['message'];
        if ($mail) {
            echo '<article><h3>'.esc_html($mail['subject']).'</h3><p>'.esc_html($mail['from'].' · '.$mail['date']).'</p>';
            if ($folder==='inbox') MailAI::render($mail,'sales',(string)$uid,1,$lang,$tr);
            if (is_string($mail['body']) && trim($mail['body']) !== '') MailboxTranslation::render($lang, $tr);
            echo '<p data-mail-original style="white-space:pre-wrap;overflow-wrap:anywhere">'
                .($mail['body']===null ? $tr('此邮件无可显示的纯文本。','A levélnek nincs megjeleníthető egyszerű szövege.') : esc_html($mail['body'])).'</p>';
            MailboxAttachments::render($mail['attachments'] ?? [], 'sales', $folder, (string)$uid, 1, $tr);
            echo '</article>';
            if ($folder==='inbox' && $mail['reply_to'] !== '') {
                if ($reply) self::form($tr, $mail);
                else echo '<a class="hmb-reply" href="'.esc_url(self::url(['mail_uid'=>$uid,'reply'=>'1'])).'">'.MailboxWeb::icon('Reply').$tr('回复','Válasz').'</a>';
            }
        } else {
            echo '<p class="hmb-empty">'.$tr('未选中邮件','Nincs kiválasztott levél').'</p>';
        }
        echo '</div></div>';
        MailboxWeb::close();
    }

    private const UPLOAD_ERRORS = [
        'upload_error'=>['附件未完整上传，邮件未发送。请重新选择文件。','A feltöltés nem sikerült, a levél nem ment el. Válassza ki újra a fájlokat.'],
        'upload_limit'=>['附件数量或大小超限，邮件未发送。','Túl sok vagy túl nagy a melléklet. A levél nem ment el.'],
        'upload_type'=>['附件格式或文件名不符合要求，邮件未发送。','Nem megfelelő fájltípus vagy fájlnév. A levél nem ment el.'],
    ];

    private static function form(callable $tr, array $reply = [], bool $hidden = false): void {
        $token = bin2hex(random_bytes(16));
        $from = $tr('发件人','Feladó');
        $subject = $reply ? 'Re: '.preg_replace('/^Re:\s*/i', '', $reply['subject']) : '';
        $title=$reply ? $tr('回复邮件','Válasz') : $tr('新邮件','Új levél');
        MailboxFormat::assets();
        echo '<form class="hmb-compose" method="post" enctype="multipart/form-data" action="'.esc_url(self::url()).'"'
            .' aria-label="'.$title.'" data-discard="'.$tr('放弃这封邮件和所选附件？','Elveti a levelet a csatolt fájlokkal együtt?').'"'.($hidden?' hidden':'').'>';
        echo '<div class="hmb-window"><strong>'.$title.'</strong><div hidden>'
            .MailboxWeb::tool('float','PictureInPicture2',$tr('切换到浮窗','Megnyitás lebegő ablakban'),true)
            .MailboxWeb::tool('dock','PanelRight',$tr('停靠到右侧','Rögzítés a jobb oldalon'),true)
            .MailboxWeb::tool('min','Minus',$tr('最小化','Kis méret'))
            .MailboxWeb::tool('max','Maximize2',$tr('放大','Nagyítás'))
            .MailboxWeb::tool('restore','Minimize2',$tr('还原','Visszaállítás'),true)
            .MailboxWeb::tool('discard','close',$tr('关闭写信窗口','Bezárás')).'</div></div>';
        echo '<div class="hmb-origin"><span>'.$from.'</span>'.esc_html(EncryptedMailbox::ADDRESS).'</div>';
        echo '<input type="hidden" name="mail_token" value="'.esc_attr($token).'"><input type="hidden" name="mail_nonce" value="'.esc_attr(wp_create_nonce('harmat-mail-send:'.$token)).'">';
        echo '<input type="hidden" name="mail_reply" value="'.esc_attr((string)($reply['uid'] ?? 0)).'">';
        echo '<label><span>'.$tr('收件人','Címzett').'</span><input type="email" name="mail_to" required maxlength="254" value="'.esc_attr($reply['reply_to'] ?? '').'"'.($reply ? ' readonly' : '').'></label>';
        echo '<label><span>'.$tr('主题','Tárgy').'</span><input required maxlength="160" name="mail_subject" value="'.esc_attr($subject).'"></label>';
        echo '<textarea aria-label="'.$tr('正文','Üzenet').'" name="mail_body" rows="8" maxlength="5000" required></textarea>';
        echo '<div class="hmb-rich" hidden></div><input type="hidden" name="mail_styles" value="">';
        MailboxWeb::uploadControls($tr, self::UPLOAD_ERRORS);
        echo '</form><script>'; readfile(__DIR__.'/mailbox-uploads.js'); echo '</script>';
    }
}
