<?php
namespace HarmatConstructionFixture;
if (PHP_SAPI !== 'cli') exit(1);
$bootstrap = file_get_contents(__DIR__ . '/2026-10-18-test-construction-updates.php');
$marker = '$registry = harmat_cu_registry();';
if (substr_count($bootstrap, $marker) !== 1) throw new \RuntimeException('Fixture boundary drift');
eval(substr($bootstrap, 5, strpos($bootstrap, $marker) - 5));

$records = harmat_cu_records(null, '2026-12-27');
$older = harmat_cu_records(null, '2026-12-26');
check(count($records) === 10 && array_slice($records, 1) === $older, 'prior nine entries unchanged');
$movie = $records[0];
check(empty($movie['journal_only']) && $movie['sound'] && $movie['date_is_publication'], 'shared with home, original sound');
check($older[0]['id'] === '2026-11-27' && !in_array($movie, harmat_cu_share_records(), true), 'previous film and sharing selection');
check(array_column($movie['chapters'], 0) === [0,34.68,69.72,106.48,143.60,181.96,200.48,243.44,311.12,363.20], 'verified cue points');
$markup = harmat_cu_journal_markup($records);
check(substr_count($markup, 'data-hcu-seek=') === 10 && !str_contains($markup, '<video'), 'chapters without preloading');
check(substr_count($markup, 'data-hcu-sound="1"') === 2, 'two sound-enabled players');
check(str_contains($markup, 'Így készül a vasbeton födém') && str_contains($markup, '钢筋混凝土楼板施工'), 'both languages');
foreach (['.mp4', '.jpg'] as $suffix) {
    $state['missing_media'] = $movie['file'] . $suffix;
    check(harmat_cu_records(null, '2026-12-27') === $older, 'missing file must hide entry');
}
unset($state['missing_media']);
if (($argv[2] ?? '') === 'preview') {
    echo '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
        harmat_cu_styles(),$markup,harmat_cu_runtime(true);
} else {
    echo "PASS: $checks checks\n";
}
