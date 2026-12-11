<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit(1);
define('ABSPATH', __DIR__.'/');

function wp_strip_all_tags(string $text): string {
    return trim(strip_tags(preg_replace('@<(script|style)[^>]*?>.*?</\1>@si', '', $text) ?? ''));
}

$plugin = dirname(__DIR__, 2).'/wp-plugins/harmat-sales-manager';
require $plugin.'/mailbox-translation.php';
require $plugin.'/sales-mailbox-transport.php';

function verify(bool $condition, string $test): void {
    if (!$condition) throw new RuntimeException($test);
}

$plain = (new ReflectionMethod(\Harmat\SalesMailbox\EncryptedMailbox::class, 'htmlText'))
    ->invoke(null, '<p>One &amp; two</p><p><a href="https://example.invalid/track">Three</a><script>hidden</script></p>');
verify($plain === "One & two\n\nThree", 'HTML copy retains visible text only');

$mail = [
    'zh'=>"Jó napot kívánok! Szeretnék érdeklődni a lakásról.\n\nKöszönöm szépen.",
    'hu'=>"您好！我想了解一下这套公寓。\n\n谢谢。",
];
foreach ($mail as $lang=>$body) {
    $tr = static fn($zh, $hu) => htmlspecialchars($lang === 'hu' ? $hu : $zh, ENT_QUOTES, 'UTF-8');
    ob_start();
    \Harmat\SalesMailbox\MailboxTranslation::render($lang, $tr);
    $toolbar = ob_get_clean();
    $from = $lang === 'hu' ? 'zh' : 'hu';
    $to = $lang === 'hu' ? 'hu' : 'zh';
    verify(str_contains($toolbar, 'value="'.$from.'" selected')
        && str_contains($toolbar, 'value="'.$to.'" selected'), 'both defaults included');
    $doc = new DOMDocument();
    @$doc->loadHTML('<?xml encoding="UTF-8">'.$toolbar);
    $xpath = new DOMXPath($doc);
    verify($xpath->query('//*[@data-mail-source]/option[@selected]')->item(0)->getAttribute('value') === $from,
        'correct source default');
    verify($xpath->query('//*[@data-mail-target]/option[@selected]')->item(0)->getAttribute('value') === $to,
        'correct target default');
    verify($xpath->query('//form|//iframe|//script[@src]')->length === 0, 'no form or external script');
    verify(str_contains($toolbar, $lang === 'hu' ? 'Levél fordítása' : '翻译正文'), 'locale copy');
    if (isset($argv[1])) {
        $out = $argv[1];
        if (!is_dir($out) && !mkdir($out, 0700, true)) exit(2);
        $page = '<!doctype html><html lang="'.$lang.'"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
            .'<title>Harmat CRM | Translation QA</title><body style="font:16px system-ui;color:#243631;background:#eff0eb">'
            .'<main style="max-width:680px;margin:32px auto;padding:18px"><h1>Harmat CRM | Translation QA</h1>'
            .'<article><h2>DEMO · '.($lang === 'hu' ? 'Kínai levél' : '匈牙利语邮件').'</h2>'.$toolbar
            .'<p data-mail-original style="white-space:pre-wrap">'.htmlspecialchars($body, ENT_QUOTES, 'UTF-8').'</p></article></main></body></html>';
        file_put_contents($out.'/'.$lang.'.html', $page);
    }
}
echo "PASS localized mailbox controls and plain HTML fallback (synthetic only)\n";
