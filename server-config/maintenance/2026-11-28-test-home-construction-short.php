<?php
namespace HarmatConstructionFixture;
if (PHP_SAPI !== 'cli') exit(1);
$bootstrap = file_get_contents(__DIR__ . '/2026-10-18-test-construction-updates.php');
$marker = '$registry = harmat_cu_registry();';
if (substr_count($bootstrap, $marker) !== 1) throw new \RuntimeException('Fixture boundary drift');
eval(substr($bootstrap, 5, strpos($bootstrap, $marker) - 5));

$harmat_home_family_units = array();
$body = include dirname($candidate) . '/harmat-home-family/body.php';
$short = $argv[2] ?? '2026-11-27-harmat-home-42s-hu';
$headings = isset($argv[2]) ? ['Szerkezetépítés 51 másodpercben', '51 秒看主体结构施工'] : ['Építkezés 42 másodpercben', '42 秒看施工现场'];
$long = '2026-11-27-harmat-epitkezes-hu';
$home = harmat_cu_home_teaser($body);
$pattern = '~<section[^>]+data-hcu-home="1"[\s\S]*?</section>~';
check(preg_match($pattern, $home, $match) === 1, 'one homepage construction section');
$teaser = $match[0];
check(substr_count($teaser, 'data-hcu-player') === 1 && str_contains($teaser, $short . '.mp4') && str_contains($teaser, $short . '.jpg') && !str_contains($teaser, $long), 'short video and matching still');
check(str_contains($teaser, $headings[0]) && str_contains($teaser, $headings[1]) && !str_contains($teaser, '<video'), 'bilingual headline and no eager video');
check(str_contains($teaser, '/epitesi-naplo/#construction-2026-11-27') && str_contains($teaser, 'Teljes videó az építési naplóban'), 'direct link to completed long version');
check(harmat_cu_home_teaser($home) === $home, 'idempotent home rendering');
$rest = preg_replace($pattern, '', $home, 1);
check($rest === preg_replace('~    <section class="hhf-section hhf-journal"[^>]*>[\s\S]*?    </section>~', '', $body, 1), 'homepage outside construction unchanged');
foreach (array('.jpg', '.mp4') as $ext) {
    $state['missing_media'] = $short . $ext;
    $fallback = harmat_cu_home_teaser($body);
    check(str_contains($fallback, $long . '.mp4') && !str_contains($fallback, $short), 'missing ' . $ext . ' keeps verified long version');
}
unset($state['missing_media']);
$records = harmat_cu_records(null, '2026-11-27', static function () { return true; });
$journal = harmat_cu_journal_markup($records);
check(count($records) === 9 && $records[0]['file'] === $long && str_contains($journal, $long . '.mp4') && !str_contains($journal, $short), 'journal still owns only its original long version');
echo 'PASS ' . $checks . " short construction assertions\n";
