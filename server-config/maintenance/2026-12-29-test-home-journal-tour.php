<?php
namespace HarmatConstructionFixture;
if (PHP_SAPI !== 'cli') exit(1);
$plugins = dirname(__DIR__, 2) . '/wp-mu-plugins/';
$argv[1] = $plugins . 'zz-harmat-construction-updates.php';
$bootstrap = file_get_contents(__DIR__ . '/2026-10-18-test-construction-updates.php');
$marker = '$registry = harmat_cu_registry();';
if (substr_count($bootstrap, $marker) !== 1) throw new \RuntimeException('Fixture boundary drift');
eval(substr($bootstrap, 5, strpos($bootstrap, $marker) - 5));
load_candidate($plugins . 'zz-harmat-home-family.php');
load_candidate($plugins . 'zz-harmat-park-entry.php');
$template = file_get_contents($plugins . 'harmat-home-family/body-showroom.php');
$teaser = harmat_cu_home_teaser($template);
$movie = harmat_cu_records()[0];
$film = $movie['file'];
check(substr_count($teaser, $film . '.mp4') === 2 && str_contains($teaser, $film . '.jpg'), 'poster, player and direct fallback');
check(str_contains($teaser, harmat_cu_journal_film($movie)) && substr_count($teaser, 'data-hcu-seek=') === 10, 'same ten chapters as the journal');
check(str_contains($teaser, '#construction-2026-12-27') && str_contains($teaser, 'data-hcu-portrait="1"'), 'date and aspect');
check(str_contains($teaser, 'data-hcu-sound="1"') && str_contains($teaser, 'Frissítve:') && str_contains($teaser, '更新于2026年12月27日'), 'localization');
foreach (['.mp4', '.jpg'] as $suffix) {
    $state['missing_media'] = $film . $suffix;
    $older = harmat_cu_home_teaser($template);
    check(!str_contains($older, $film) && str_contains($older, '#construction-2026-11-27'), 'incomplete film must fall back');
}
unset($state['missing_media']);
$tour = harmat_home_family_park_tour($teaser);
check(str_contains($tour, '园区巡游') && str_contains($teaser, '3D séta'), 'bilingual label');
check(substr_count($teaser, 'data-hhf-tour=')===1 && !str_contains($teaser, '<iframe'), 'lazy tour');
check(str_contains($teaser, harmat_park_asset_dir().'tour.html'), 'active tour');
check(harmat_home_family_park_tour($teaser)==='', 'no duplicate');
check(substr_count($teaser, 'data-panorama-panel=')===substr_count($template, 'data-panorama-panel='), 'keep tabs');
$journal = harmat_cu_journal_markup(harmat_cu_records());
foreach (['title', 'summary'] as $field) {
    foreach (['hu', 'zh'] as $lang) {
        $intro = $movie['home_intro'][$field][$lang];
        check(str_contains($teaser, $intro) && !str_contains($journal, $intro)
            && str_contains($journal, $movie[$field][$lang]), "homepage-only $lang $field");
    }
}
check(str_contains($journal, '新家，正一层层成形') && str_contains($journal, 'Emeletről emeletre'), 'November journal copy');
check(str_contains($journal, '展厅样品仅供参考') && str_contains($journal, 'tájékoztató jellegűek'), 'sample disclaimer');
check(substr_count($journal, 'class="hcu-film-label"')===1 && !str_contains($teaser, 'class="hcu-film-label"'), 'one language caption, journal only');
$quiet = harmat_home_family_quiet_film();
check(substr_count($quiet, 'id="hhf-quiet-film-js"') === 1 && substr_count($quiet, 'id="hhf-quiet-film-css"') === 1, 'scoped hero assets');
check(!str_contains($quiet, '.src=') && !str_contains($quiet, '.play(') && !str_contains($quiet, '.pause('), 'keep native playback ownership');
if (($argv[2] ?? '') === 'film') {
    preg_match('~<section [^>]+data-hcu-home="1".*?</section>~s', $teaser, $section);
    echo json_encode([$section[0], $quiet], JSON_THROW_ON_ERROR);
} elseif (($argv[2] ?? '') === 'journal') {
    echo json_encode([$journal, harmat_cu_styles()], JSON_THROW_ON_ERROR);
} elseif (($argv[2] ?? '') === 'home') {
    preg_match('~<section [^>]+data-hcu-home="1".*?</section>~s', $teaser, $section);
    echo json_encode([$section[0], harmat_cu_resources(true)], JSON_THROW_ON_ERROR);
} elseif (($argv[2] ?? '') === 'preview') {
    preg_match('~<section [^>]+data-hcu-home="1".*?</section>~s', $teaser, $section);
    preg_match('~<div [^>]+id="hhf-panorama-panel-location".*?</div></div>~s', $teaser, $panel);
    preg_match('~<span data-hhf-tour-label.*?</span>~s', $teaser, $label);
    echo json_encode([$section[0], $panel[0], $label[0], $tour.harmat_cu_resources(true)], JSON_THROW_ON_ERROR);
} else {
    echo 'PASS: ' . $checks . " checks\n";
}
