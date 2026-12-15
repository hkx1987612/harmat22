<?php
declare(strict_types=1);

define('ABSPATH', 'unused-test-root/');
$GLOBALS['fixtureRole'] = 'manager';
function is_user_logged_in(): bool { return $GLOBALS['fixtureRole'] !== 'guest'; }
function current_user_can(string $cap): bool {
    return $cap === 'harmat_manage_sales' && $GLOBALS['fixtureRole'] === 'manager';
}
require __DIR__.'/../../wp-plugins/harmat-sales-manager/sales-mailbox.php';

use Harmat\SalesMailbox\Gateway;
use Harmat\SalesMailbox\Portal;
use Harmat\SalesMailbox\Transport;

final class TestTransport implements Transport {
    public array $calls = [];
    public bool $archived = true;
    public bool $uncertain = false;
    public function headers(string $folder): array { $this->calls[] = ['headers', $folder]; return [['uid'=>4]]; }
    public function read(string $folder, int $uid): ?array {
        $this->calls[] = ['read', $folder, $uid];
        return $uid === 4 ? ['reply_to'=>'customer@example.test','message_id'=>'<mail4@example.test>'] : null;
    }
    public function send(string $to, string $subject, string $body, string $references, array $attachments = [], ?string $html = null): bool {
        if ($attachments) throw new RuntimeException('unexpected attachments in plain mail');
        $this->calls[] = ['send', $to, $subject, $body, $references];
        if ($this->uncertain) throw new RuntimeException('fixture uncertain');
        return $this->archived;
    }
}

$assertions = 0;
function same($actual, $expected): void {
    ++$GLOBALS['assertions'];
    if ($actual !== $expected) throw new RuntimeException('assertion '.$GLOBALS['assertions'].' failed');
}

$transport = new TestTransport();
$claimed = [];
$gate = new Gateway($transport, [Portal::class, 'allowed'](...), fn($token,$nonce) => $nonce === 'good',
    function ($token) use (&$claimed): bool {
        if (isset($claimed[$token])) return false;
        return $claimed[$token] = true;
    });
$form = ['mail_token'=>str_repeat('1',32), 'mail_nonce'=>'good', 'mail_to'=>'customer@example.test', 'mail_subject'=>'Info', 'mail_body'=>'Hello.'];
foreach (['guest', 'agent', 'staff', 'client', 'admin_without_sales_capability'] as $role) {
    $GLOBALS['fixtureRole'] = $role;
    same($gate->read('inbox', 0), [403, []]);
    same($gate->read('sent', 4), [403, []]);
    same($gate->send('POST', $form), 'denied');
}
same($transport->calls, []);
$GLOBALS['fixtureRole'] = 'manager';
same($gate->read('trash', 0), [400, []]);
same($gate->read('inbox', -1), [400, []]);
same($gate->send('GET', $form), 'denied');
same($gate->send('POST', ['mail_nonce'=>'wrong']+$form), 'denied');
same($gate->send('POST', ['mail_token'=>['1']]+$form), 'denied');
same($gate->send('POST', ['mail_subject'=>"Header\r\nBcc: extra@example.test"]+$form), 'invalid');
same($gate->send('POST', ['mail_to'=>'one@example.test,two@example.test']+$form), 'invalid');
same($gate->send('POST', ['mail_body'=>str_repeat('a',20001)]+$form), 'invalid');
same($transport->calls, []);
same($gate->read('inbox', 0), [200, ['rows'=>[['uid'=>4]],'message'=>null]]);
same($gate->read('sent', 4)[1]['message']['message_id'], '<mail4@example.test>');
same($gate->send('POST', ['mail_reply'=>'999']+$form), 'invalid');
same($gate->send('POST', ['mail_reply'=>'4','mail_to'=>'other@example.test']+$form), 'invalid');
same($gate->send('POST', ['mail_reply'=>'4']+$form), 'sent');
same(end($transport->calls), ['send','customer@example.test','Info','Hello.','<mail4@example.test>']);
same($gate->send('POST', $form), 'repeated');
$transport->archived = false;
same($gate->send('POST', ['mail_token'=>str_repeat('2',32)]+$form), 'sent_no_archive');
same($gate->send('POST', ['mail_token'=>str_repeat('2',32)]+$form), 'repeated');
$transport->uncertain = true;
same($gate->send('POST', ['mail_token'=>str_repeat('3',32)]+$form), 'unconfirmed');
same($gate->send('POST', ['mail_token'=>str_repeat('3',32)]+$form), 'repeated');
same(count(array_filter($transport->calls, fn($call)=>$call[0]==='send')), 3);
echo "$assertions mailbox fixture assertions passed; no production mail used.\n";
