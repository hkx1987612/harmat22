<?php
declare(strict_types=1);
// Loopback-only multipart fixture. No WordPress boot, mailbox credentials, IMAP or SMTP.
if (PHP_SAPI !== 'cli-server' || $_SERVER['REMOTE_ADDR'] !== '127.0.0.1') exit;
define('ABSPATH', getenv('MAIL_TEST_WP').'/');
define('WPINC', 'wp-includes');
function esc_html($s): string { return htmlspecialchars((string)$s, ENT_QUOTES|ENT_SUBSTITUTE, 'UTF-8'); }
function esc_url($s): string { return esc_html($s); }
function esc_attr($s): string { return esc_html($s); }
function home_url($path): string { return $path; }
function add_query_arg($args,$url): string { return $url.'?'.http_build_query($args); }
function wp_create_nonce($action): string { return substr(hash('sha256',$action),0,10); }
function is_user_logged_in(): bool { return true; }
function current_user_can($cap): bool { return $cap==='harmat_manage_sales' && !isset($_GET['staff']); }
function status_header($code): void { http_response_code($code); }
function nocache_headers(): void { header('Cache-Control: no-store'); }
require __DIR__.'/../../wp-plugins/harmat-sales-manager/sales-mailbox.php';
use Harmat\SalesMailbox\{Portal, Gateway, MailboxWeb, EncryptedMailbox, Transport};

final class FixtureMailer implements Transport {
    public array $receipt = [];
    public function headers(string $folder): array { return []; }
    public function read(string $folder, int $uid): ?array {
        return $uid===7 ? ['uid'=>7,'subject'=>'Alaprajz','reply_to'=>'reply@example.test','message_id'=>'<7@example.test>'] : null;
    }
    public function send(string $to, string $subject, string $body, string $references, array $attachments = [], ?string $html = null): bool {
        $compose = new ReflectionMethod(EncryptedMailbox::class, 'message');
        $mail = $compose->invoke(null, $to, $subject, $body, $references, $attachments, $html);
        $mail->preSend();
        $mime = $mail->getSentMIMEMessage();
        if ($html !== null && (!str_contains($mime,'multipart/alternative') || !str_contains($mime,'text/plain')
            || !str_contains($mime,'text/html') || $mail->AltBody !== $body || $mail->Body !== $html)) {
            throw new RuntimeException('Formatted body mismatch');
        }
        $files = [];
        foreach ($attachments as $item) {
            $encoded = chunk_split(base64_encode(file_get_contents($item['path'])));
            if (!str_contains($mime,$encoded) || !str_contains($mime,'Content-Type: '.$item['type'])) {
                throw new RuntimeException('MIME attachment mismatch');
            }
            $files[] = $item['name'];
        }
        $this->receipt = ['files'=>$files,'parts'=>substr_count($mime, 'Content-Disposition: attachment'),
            'html'=>$html,'text'=>$body,'formatted'=>str_contains($mime,'text/html'),
            'thread'=>str_contains($mime,'In-Reply-To: <7@example.test>'),'to'=>$to];
        return true;
    }
}

$mailer = new FixtureMailer();
if (isset($_GET['staff']) || ($_GET['account'] ?? '')==='julia') {
    if (!Portal::prepare()) exit;
}
if ($_SERVER['REQUEST_METHOD']==='POST') {
    $claims = 0;
    $gate = new Gateway($mailer, [Portal::class,'allowed'](...),
        fn($token,$nonce)=>wp_create_nonce('harmat-mail-send:'.$token)===$nonce,
        function () use (&$claims) { return ++$claims===1; });
    $status = $gate->send('POST', $_POST, $_FILES);
    header('Content-Type: application/json');
    echo json_encode(['status'=>$status, 'url'=>'/sales/?mail_result='.$status,'claims'=>$claims]+$mailer->receipt);
    exit;
}
if (isset($_GET['mail_result'])) { echo 'fixture sent'; exit; }
$lang = ($_GET['lang'] ?? 'zh')==='hu'?'hu':'zh';
$tr = fn($zh,$hu)=>esc_html($lang==='hu'?$hu:$zh);
echo '<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0}button,input,textarea{font:inherit}</style>';
echo '<body class="harmat-sales-portal-body" data-sales-lang="'.$lang.'" lang="'.($lang==='hu'?'hu-HU':'zh-CN').'"><main class="harmat-sales-portal-shell">';
if (getenv('MAIL_TEST_CSS')) {
    echo '<style>'; readfile(getenv('MAIL_TEST_CSS')); echo '</style>';
}
MailboxWeb::open('sales','inbox','sales@example.test',$tr);
$reply = isset($_GET['reply']);
if ($reply) echo '<div data-hmb-split><div class="hmb-list"></div><div class="hmb-reader">';
(new ReflectionMethod(Portal::class,'form'))->invoke(null,$tr,$reply ? $mailer->read('inbox',7) : []);
if ($reply) echo '</div></div>';
MailboxWeb::close();
echo '</main></body>';
