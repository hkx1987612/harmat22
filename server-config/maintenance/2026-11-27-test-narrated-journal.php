<?php
namespace HarmatConstructionFixture;
if (PHP_SAPI !== 'cli') exit(1);
$bootstrap = file_get_contents(__DIR__ . '/2026-10-18-test-construction-updates.php');
$marker = '$registry = harmat_cu_registry();';
if (substr_count($bootstrap, $marker) !== 1) throw new \RuntimeException('Fixture boundary drift');
eval(substr($bootstrap, 5, strpos($bootstrap, $marker) - 5));

$ready = static function ($file) { return true; };
$records = harmat_cu_records(null, '2026-11-27', $ready);
check(count($records) === 9 && $records[0]['id'] === '2026-11-27', 'one new first journal entry');
check(harmat_cu_records(null, '2026-11-26', $ready) === array_slice($records, 1), 'eight original entries are unchanged');
check(empty($records[0]['journal_only']) && $records[0]['exclude_from_sharing'] && $records[0]['sound'] && $records[0]['date_is_publication'], 'featured clip keeps journal metadata and share cover policy');
$journal = harmat_cu_journal_markup($records);
check(substr_count($journal, 'data-hcu-sound="1"') === 1 && strpos($journal, 'Közzétéve: 2026. november 27.') !== false && !str_contains($journal, '<video'), 'only new player can start with audio; date is labelled; no eager video');
$graph = harmat_cu_schema(array());
check($graph[0]['duration'] === 'PT168.9S' && $graph[0]['uploadDate'] === '2026-11-27' && !isset($graph[0]['dateCreated']), 'no invented footage date');
check(harmat_cu_schema($graph) === $graph, 'video metadata remains idempotent');
check(harmat_cu_share_image('fallback') === HARMAT_CU_MEDIA_BASE . '2026-10-30-harmat-site.jpg', 'existing share cover preserved');
$harmat_home_family_units = array();
$body = include dirname($candidate) . '/harmat-home-family/body.php';
$state['missing_media'] = ($argv[2] ?? '2026-11-27-harmat-home-42s-hu') . '.mp4';
$home = harmat_cu_home_teaser($body);
check(is_string($home) && strpos($home, '#construction-2026-11-27') !== false && strpos($home, '#construction-2026-10-30') === false, 'only the current journal video is featured');
$found = preg_match('~<section[^>]+data-hcu-home="1"[\s\S]*?</section>~', $home, $teaser);
check($found === 1 && substr_count($teaser[0], 'data-hcu-player') === 1 && str_contains($teaser[0], '2026-11-27-harmat-epitkezes-hu.mp4') && str_contains($teaser[0], '2026-11-27-harmat-epitkezes-hu.jpg'), 'matching video and poster on one player');
check(str_contains($teaser[0], 'Közzétéve: 2026. november 27.') && str_contains($teaser[0], '发布于：2026年11月27日') && !str_contains($teaser[0], '<video'), 'bilingual publication label and no eager video in homepage teaser');
check(harmat_cu_home_teaser($home) === $home, 'homepage replacement remains idempotent');
echo 'PASS ' . $checks . " narrated journal assertions\n";
