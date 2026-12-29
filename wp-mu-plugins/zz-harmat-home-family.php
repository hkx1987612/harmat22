<?php
/**
 * Plugin Name: Harmat Home Family
 * Description: Reversible homepage presentation; native sales shell remains owned by existing modules.
 * Version: 1.1.1
 */
defined('ABSPATH') || exit;

function harmat_home_family_context() {
    foreach (array('WP_CLI', 'DOING_CRON', 'DOING_AJAX', 'REST_REQUEST', 'XMLRPC_REQUEST') as $flag) {
        if (defined($flag) && constant($flag)) return false;
    }
    if (!in_array($_SERVER['REQUEST_METHOD'] ?? '', array('GET', 'HEAD'), true)
        || is_admin() || wp_doing_ajax() || wp_doing_cron() || is_feed() || is_preview()
        || is_404() || is_search() || is_embed() || is_trackback() || !is_main_query()
        || (function_exists('wp_is_json_request') && wp_is_json_request())
        || isset($_GET['elementor-preview']) || !is_front_page() || !is_page(164)
        || get_queried_object_id() !== 164 || (int)get_option('page_on_front') !== 164
        || get_option('show_on_front') !== 'page' || get_page_template_slug(164) !== ''
        || get_post_status(164) !== 'publish' || get_post_field('post_name',164,'raw') !== 'fooldal'
        || get_post_field('post_password',164,'raw') !== '') return false;
    $raw=get_post_field('post_content',164,'raw');
    return is_string($raw) && strlen($raw)===42575
        && hash('sha256',$raw)==='dabadc35c52bd029d1097178a52eebd08a5a5ccca1bb5a9d53c12797a473dedf'
        && function_exists('harmat_sai_property_summary_data')
        && function_exists('hm_migrated_property_floorplan_image_from_uploads');
}

function harmat_home_family_assets() {
    static $verified = null;
    if ($verified !== null) return $verified;
    $directory=__DIR__.'/harmat-home-family';
    $manifest=$directory.'/manifest-showroom.json';
    if (is_link($directory) || !is_file($manifest) || is_link($manifest)
        || hash_file('sha256',$manifest)!=='419f5488b1e4b32f39dc770c5849647ae1561afc2edb0b43f6cf727b365ceafd') return false;
    $pins=json_decode(file_get_contents($manifest),true);
    if (!is_array($pins) || !isset($pins['body.php'],$pins['home-family.css'],$pins['home-family.js'],$pins['home-family-scroll-play.js'],$pins['body-six.php'],$pins['home-family-six.js'],$pins['home-family-six-r2.js'],$pins['home-family-loop.js'],$pins['body-practical.php'],$pins['home-family-practical.js'],$pins['ohegy-park-2024-original.jpg'],$pins['body-showroom.php'],$pins['home-family-showroom.js'],$pins['showroom-exterior-harmat.jpg'])) return false;
    foreach ($pins as $name=>$hash) {
        if (!is_string($name) || !preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9._-]*\z/D',$name)
            || !is_string($hash) || !preg_match('/\A[a-f0-9]{64}\z/D',$hash)
            || !is_file($directory.'/'.$name) || is_link($directory.'/'.$name)
            || hash_file('sha256',$directory.'/'.$name)!==$hash) return false;
    }
    return $verified = $pins;
}

// Each slot has a reviewed alternative with a similar layout. Never fill from
// unavailable listings or advertise a different plan with the original caption.
function harmat_home_family_units($items = null) {
    $items = $items ?? harmat_home_family_stock();
    $choices = [
        [['A1-1-L6','A2-1-L6'], 'Garzon erkéllyel', '带阳台的开间'],
        [['A1-4-L5','A2-4-L5'], 'Külön hálószoba és tágas terasz', '独立卧室，客厅连接露台'],
        [['A4-F-L3','A3-F-L3'], 'Földszinti lakás kertkapcsolattal', '首层，客厅通往花园'],
        [['A2-2-L1','A3-2-L1'], 'Két hálószoba a nappali mellett', '两间卧室与客厅分开布置'],
        [['A1-3-L2','A2-3-L2'], 'Hosszú terasz a nappali előtt', '沿客厅一侧延伸的宽露台'],
        [['A1-1-L8','A2-1-L8'], 'Nappali és három külön szoba', '客厅外另有三个独立房间'],
    ];
    $by_code = array_column($items, null, 'title');
    $units = [];
    foreach ($choices as [$codes, $hu, $zh]) {
        foreach ($codes as $code) {
            $r = $by_code[$code] ?? null;
            if (!$r || ($r['status'] ?? '') !== 'current' || ($r['hidePrice'] ?? true) !== false
                || empty($r['price']) || empty($r['id']) || empty($r['salesArea']) || empty($r['rooms'])
                || ($r['url'] ?? '') !== home_url('/property/'.strtolower($code).'/')) continue;
            $post = get_post($r['id']);
            if (!$post || $post->post_type !== 'property' || $post->post_status !== 'publish'
                || $post->post_password !== '') continue;
            $image = hm_migrated_property_floorplan_image_from_uploads($code,get_post_meta($post->ID,'property_floorplan',true));
            if (!is_string($image) || !str_starts_with($image,'https://harmat22.hu/wp-content/')) continue;
            $units[$code] = ['code'=>$code,'url'=>$r['url'],'rooms'=>$r['rooms'],'sales_area'=>$r['salesArea'],
                'status'=>$r['status'],'price_huf'=>$r['price'],'floorplan_url'=>$image,'feature'=>[$hu,$zh]];
            break;
        }
    }
    return $units;
}
// DOM parsing validates ownership; never serialize the native document or form.
function harmat_home_family_document($html) {
    if (!class_exists('DOMDocument') || !preg_match('~\A\s*<!doctype html>~i',$html)
        || !preg_match('~</html>\s*\z~i',$html)) return false;
    $doc=new DOMDocument();
    if (!$doc->loadHTML('<?xml encoding="UTF-8">'.$html,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING)) return false;
    foreach (array('html','head','body','main','h1') as $tag) {
        if ($doc->getElementsByTagName($tag)->length!==1) return false;
    }
    $ids=array();
    $protected=array('main'=>'main','masthead'=>'header','colophon'=>'footer','h22-offer-modal'=>'div',
        'h22-offer-form'=>'form','hm-cookie-settings-button'=>'button','harmat-internal-language'=>'div');
    foreach ($doc->getElementsByTagName('*') as $node) {
        $id=$node->getAttribute('id');
        if ($id==='') continue;
        if (isset($ids[$id]) && (isset($protected[$id]) || $id==='harmat-home-family')) return false;
        $ids[$id]=$node;
    }
    foreach ($protected as $id=>$tag) {
        if (!isset($ids[$id]) || $ids[$id]->tagName!==$tag) return false;
        if ($id==='main') continue;
        $body=false;
        for ($node=$ids[$id]->parentNode;$node;$node=$node->parentNode) {
            if ($node instanceof DOMElement && $node->tagName==='main') return false;
            if ($node instanceof DOMElement && $node->tagName==='body') $body=true;
        }
        if (!$body) return false;
    }
    for ($node=$ids['h22-offer-form']->parentNode;$node && $node!==$ids['h22-offer-modal'];$node=$node->parentNode) {}
    if (!$node) return false;
    return array($doc,$ids);
}

function harmat_home_family_stock() {
    if (!function_exists('harmat_lakas_budgets') || !function_exists('harmat_lakas_redesign_items')) return [];
    $items = harmat_lakas_redesign_items();
    if (harmat_lakas_offer_active()) $items = harmat_lakas_offer_items($items, harmat_hco_rows());
    return array_values(array_filter($items, static function ($item) {
        return ($item['status'] ?? '') === 'current' && ($item['hidePrice'] ?? true) === false
            && is_int($item['price'] ?? null) && $item['price'] > 0;
    }));
}

// Build the post-holiday selection from the public stock. Before expiry the
// inert template also needs the regular price for tabs left open overnight.
function harmat_home_family_themes(array $stock, int $now): string {
    $start = function_exists('harmat_hco_end') ? harmat_hco_end()
        : (new DateTimeImmutable('2027-01-01', new DateTimeZone('Europe/Budapest')))->getTimestamp();
    $budget = $garden = $family = [];
    $threeRooms = 0;
    foreach ($stock as $row) {
        $code = $row['title'] ?? '';
        $price = $now < $start ? ($row['regularPrice'] ?? $row['price'] ?? null) : ($row['price'] ?? null);
        if (($row['status'] ?? '') !== 'current' || ($row['hidePrice'] ?? true) !== false
            || !is_int($price) || $price <= 0 || !preg_match('/^A[1-4]-(F|[1-9])-L[0-9]+$/D', $code)
            || ($row['url'] ?? '') !== home_url('/property/'.strtolower($code).'/')) continue;
        if ($price <= 50000000) $budget[$code] = $price;
        // Only these two plans have been reviewed for direct garden access.
        if (in_array($code, ['A4-F-L3','A3-F-L3'], true)) $garden[$code] = $price;
        if ((int)($row['rooms'] ?? 0) === 3) {
            ++$threeRooms;
            if ((int)($row['bedrooms'] ?? 0) === 2) $family[$code] = $price;
        }
    }
    $pair = static function(string $hu, string $zh): string {
        return '<span lang="hu">'.esc_html($hu).'</span><span lang="zh-Hans">'.esc_html($zh).'</span>';
    };
    $cards = '';
    foreach ([
        [$budget,'50 millió Ft-ig','5,000 万福林以内','/lakaskereso/?budgetMax=50','uploads/2026/02/Harmat22_latvany-12-1024x576.jpg'],
        [$garden,'Kertkapcsolatos lakás','首层花园住宅','','plugins/harmat22-map-redesign/assets/harmat-3d/xgt_1.jpg'],
        [$family,'Nappali és két hálószoba','两卧一厅',$threeRooms === count($family) ? '/lakaskereso/?rooms=3' : '',
            'uploads/2026/02/Harmat22_latvany-13-1024x576.jpg'],
    ] as [$group,$hu,$zh,$filter,$image]) {
        if (!$group) continue;
        $code = array_search(min($group), $group, true);
        $amount = number_format($group[$code],0,'.',' ').' Ft';
        $url = home_url($filter ?: '/property/'.strtolower($code).'/');
        $label = $filter ? $pair(count($group).' elérhető lakás', count($group).' 套在售') : esc_html($code);
        $total = $filter ? $pair($amount.'‑tól', $amount.' 起') : $amount;
        $cards .= '<a href="'.esc_url($url).'"><img src="'.esc_url(content_url('/'.$image)).'" width="640" height="320" alt="" loading="lazy">'
            .'<span><strong>'.$pair($hu,$zh).'</strong><small>'.$label.'<i aria-hidden="true"> · </i><span>'.$total.'</span></small></span>'
            .'<b aria-hidden="true">&rarr;</b></a>';
    }
    if (!$cards) return '';
    $html = '<section id="hhf-themes" aria-labelledby="hhf-themes-title" data-language-protect><div class="hhf-container">'
        .'<h2 id="hhf-themes-title">'.$pair('Lakásajánlatok','按需求选房').'</h2><div class="hhf-themes-row">'.$cards.'</div>'
        .'<p>'.$pair('Bruttó lakásárak. A látványtervek tájékoztató jellegűek.','住宅含税总价 · 效果图仅供参考').'</p></div></section>';
    return $now < $start ? '<template id="hhf-next-themes" data-start="'.$start.'">'.$html.'</template>' : $html;
}

function harmat_home_family_buying_guide($html, $items = null) {
    $items = $items ?? harmat_home_family_stock();
    $prices = array_column($items,'price');
    $title = '<h1 id="hero-title">Harmat Lakópark</h1>';
    $facts = '<section class="hhf-highlights"';
    if (!$prices || substr_count($html,$title)!==1 || substr_count($html,$facts)!==1) return $html;
    $n = count($prices);
    $links = '';
    foreach (harmat_lakas_budgets() as [$min,$max,$hu,$zh]) {
        $lower = (int)$min * 1000000;
        $upper = $max === '' ? PHP_INT_MAX : (int)$max * 1000000;
        // A price on a tier boundary belongs to the lower tier only.
        $count = count(array_filter($prices,static function($v) use ($lower,$upper) { return $v > $lower && $v <= $upper; }));
        if (!$count) continue;
        $params = array_filter(array('budgetMin'=>$min,'budgetMax'=>$max),'strlen');
        if ($min !== '') $params['budgetOpen'] = '1';
        $url = home_url('/lakaskereso/?'.http_build_query($params));
        $links .= '<a href="'.esc_url($url).'"><span lang="hu">'.esc_html($hu).'</span><span lang="zh-Hans">'.esc_html($zh).'</span>'
            .'<small><span lang="hu">'.$count.' elérhető lakás</span><span lang="zh-Hans">在售 '.$count.' 套</span></small></a>';
    }
    // Only the fields used in the public shortlist. Never serialize the raw CRM rows.
    $public = [];
    if (function_exists('harmat_lakas_varied_order')) $items = harmat_lakas_varied_order($items);
    foreach ($items as $item) {
        $code = $item['title'] ?? '';
        if (!preg_match('/^A[1-4]-(F|[1-9])-L[0-9]+$/D',$code)
            || ($item['url'] ?? '') !== home_url('/property/'.strtolower($code).'/')) continue;
        $public[] = [$code, (int)$item['rooms'], (float)$item['salesArea'], $item['price'], $item['regularPrice'] ?? null];
    }
    $json = count($public)===$n ? esc_attr(wp_json_encode($public)) : '';
    $guide = $links ? '<div class="hhf-budget-strip" id="hhf-budgets" data-language-protect data-stock="'.$json.'"><div class="hhf-container">'
        .'<div class="hhf-criteria"><strong lang="hu">Vételár szerint</strong><strong lang="zh-Hans">按总价选房（福林）</strong></div>'
        .$links.'</div></div>' : '';
    return str_replace($facts, $guide.$facts, $html);
}

// Rewrite only the two manifest-pinned hero anchors; native popup handling stays unchanged.
function harmat_home_family_hero_actions($html, $items = null) {
    if (!is_string($html)) return false;
    $choose='<a class="hhf-button hhf-button-white" href="#hhf-lakasok"><span data-i18n="chooseApartment">'
        . "Lak\u{00e1}st v\u{00e1}lasztok</span>";
    $journal='<a class="hhf-hero-journal" href="#hhf-epitesi-naplo"><span data-i18n="readJournal">'
        . "\u{00c9}p\u{00ed}t\u{00e9}si napl\u{00f3}</span>"
        . '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 5v14"></path><path d="m19 12-7 7-7-7"></path></svg></a>';
    if (substr_count($html,'<div class="hhf-actions hhf-hero-actions">')!==1
        || substr_count($html,$choose)!==1 || substr_count($html,$journal)!==1) return false;
    $selector='<a class="hhf-button hhf-button-white" href="https://harmat22.hu/virtualis-lakasvalaszto/"><span data-i18n="chooserLink">'
        . "Virtu\u{00e1}lis lak\u{00e1}sv\u{00e1}laszt\u{00f3}</span>";
    $booking='<a class="hhf-button hhf-button-white hhf-hero-booking" href="https://harmat22.hu/lakaskereso/">'
        . '<span lang="hu">Elérhető lakások</span><span lang="zh-Hans">查看在售房源</span>'
        . '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg></a>';
    $html = str_replace(array($choose,$journal),array($selector,$booking),$html);
    return harmat_home_family_buying_guide($html, $items);
}
function harmat_home_family_output($html) {
    if (!is_string($html) || !harmat_home_family_context() || !($pins=harmat_home_family_assets())
        || (http_response_code() && http_response_code()!==200) || strpos($html,'id="harmat-home-family"')!==false) return $html;
    try {
        $parsed=harmat_home_family_document($html);
        if (!$parsed || substr_count($html,'</head>')!==1 || substr_count($html,'</main>')!==1
            || substr_count($html,'<main id="main" class="site-main">')!==1) return $html;
        $start=strpos($html,'<main id="main" class="site-main">');
        $end=strpos($html,'</main>')+7;
        $old=substr($html,$start,$end-$start);
        foreach (array('elementor-164','harmat-native-home-video','harmat-home-featured-title') as $marker) {
            if (strpos($old,$marker)===false) return $html;
        }
        $head=strpos($html,'</head>');
        if ($head>=$start) return $html;
        $seo='<h1 class="harmat-seo-h1">' . "\u{00da}j \u{00e9}p\u{00ed}t\u{00e9}s\u{0171} lak\u{00e1}sok Budapest X. ker\u{00fc}let\u{00e9}ben - Harmat Lak\u{00f3}park</h1>";
        if (substr_count($html,$seo)!==1) return $html;
        $seo_at=strpos($html,$seo);
        if ($seo_at>=$start && $seo_at<$end) return $html;
        foreach (array('masthead','colophon','h22-offer-modal','h22-offer-form','hm-cookie-settings-button','harmat-internal-language') as $id) {
            if (preg_match_all('~<[^>]+\bid=["\x27]'.preg_quote($id,'~').'["\x27][^>]*>~i',$html,$m,PREG_OFFSET_CAPTURE)!==1) return $html;
            if ($m[0][0][1]>=$start && $m[0][0][1]<$end) return $html;
        }
        $stock=harmat_home_family_stock();
        $harmat_home_family_units=harmat_home_family_units($stock);
        $replacement=include __DIR__.'/harmat-home-family/body-showroom.php';
        $contact_image='<figure><img src="https://harmat22.hu/wp-content/mu-plugins/harmat-contact-family/project-location.jpg" width="1000" height="750" alt="A Harmat utca 22. környéke helyszíni felvételen" data-i18n-alt="locationAlt" loading="lazy" decoding="async"><figcaption data-i18n="locationCaption">Helyszíni felvétel · Harmat utca és környéke</figcaption></figure>';
        if (!is_string($replacement) || substr_count($replacement,$contact_image)!==1) return $html;
        $replacement=str_replace($contact_image,
            '<figure><img src="https://harmat22.hu/wp-content/plugins/harmat22-map-redesign/assets/harmat-3d/xgt_5.jpg" width="3840" height="2160" alt="Kert és közösségi tér" data-i18n-alt="panoramaGallery5" loading="lazy" decoding="async"><figcaption data-i18n="rendering">Látványterv</figcaption></figure>',
            $replacement);
        $model_image='<figure><img src="https://harmat22.hu/wp-content/mu-plugins/harmat-contact-family/showroom-model.jpg" width="1000" height="750" alt="A Harmat Lakópark épületmakettje a bemutatóteremben" data-i18n-alt="modelAlt" loading="lazy" decoding="async"><figcaption data-i18n="modelCaption">Helyszíni felvétel · a lakópark makettje a bemutatóteremben</figcaption></figure>';
        if (substr_count($replacement,$model_image)!==1) return $html;
        $replacement=str_replace($model_image,
            '<figure><img src="https://harmat22.hu/wp-content/uploads/2026/02/Harmat22_latvany-8-harmat-1280.webp" width="1280" height="720" alt="A Harmat Lakópark tervezett tetőkertje" data-i18n-alt="rendering" loading="lazy" decoding="async"><figcaption data-i18n="rendering">Látványterv</figcaption></figure>',
            $replacement);
        $replacement=harmat_home_family_hero_actions($replacement,$stock);
        $anchor='<section class="hhf-highlights"';
        if (substr_count($replacement,$anchor)===1) {
            $replacement=str_replace($anchor,harmat_home_family_themes($stock,time()).$anchor,$replacement);
        }
        if (function_exists('harmat_cu_home_teaser')) $replacement=harmat_cu_home_teaser($replacement);
        if (!is_string($replacement) || substr_count($replacement,'id="harmat-home-family"')!==1
            || preg_match('~<(?:form|input|textarea|header|footer|iframe|script|html|head|body)\b~i',$replacement)) return $html;
        $base=content_url('/mu-plugins/harmat-home-family/');
        $replacement=str_replace('__HHF_ASSET_BASE__',esc_url($base),$replacement);
        if (strpos($replacement,'__HHF_')!==false || strpos($replacement,'src="assets/')!==false) return $html;
        $resources='<style id="harmat-home-family-header-flow">'
            . 'body.home.page-id-164.opal-header-absolute #masthead,body.home.page-id-164.opal-header-absolute #masthead > div.site-header{position:relative!important;background:#fff}'
            . 'body.home.page-id-164.opal-header-absolute #my-sticky-header,body.home.page-id-164.opal-header-absolute #my-sticky-header.elementor-sticky__spacer{height:76px!important;min-height:0!important}'
            . 'body.home.page-id-164.opal-header-absolute #my-sticky-header .headerrow,body.home.page-id-164.opal-header-absolute #my-sticky-header .headerrow>.e-con-inner{height:76px!important;min-height:0!important;padding-block:0!important}'
            . 'body.home.page-id-164.opal-header-absolute #my-sticky-header .headerrow>.e-con-inner{align-items:center}'
            . 'body.home.page-id-164.opal-header-absolute #my-sticky-header .headerrow>.e-con-inner>.e-con{height:100%!important;min-height:0!important;padding-block:0!important;justify-content:center}'
            . 'body.home.page-id-164.opal-header-absolute #my-sticky-header .elementor-widget-icon{padding-block:0!important}'
            . 'body.home.page-id-164.opal-header-absolute #my-sticky-header .elementor-widget-opal-site-logo img{width:60px!important;height:60px!important;object-fit:contain}'
            . 'body.home.page-id-164 #harmat-home-family h1,body.home.page-id-164 #harmat-home-family h2,body.home.page-id-164 #harmat-home-family h3{padding:0}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-eyebrow,body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dt,body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>span{font-size:14px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>strong,body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>.hhf-highlight-date{font-size:32px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-highlight-grid .hhf-highlight-unit{font-size:20px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>.hhf-highlight-word{font-size:28px;line-height:1.4;overflow-wrap:anywhere}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-highlight-date>span{font-size:16px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-apartment-top h3{font-size:21px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-apartment-floor,body.home.page-id-164 #harmat-home-family .hhf-price>span,body.home.page-id-164 #harmat-home-family .hhf-fine-print,body.home.page-id-164 #harmat-home-family .hhf-apartment-note,body.home.page-id-164 #harmat-home-family .hhf-journal-date,body.home.page-id-164 #harmat-home-family figcaption{font-size:14px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-status,body.home.page-id-164 #harmat-home-family .hhf-apartment-facts dt{font-size:13px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-apartment-facts dd{font-size:18px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-apartment-link,body.home.page-id-164 #harmat-home-family .hhf-text-link{font-size:15px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-section-heading,body.home.page-id-164 #harmat-home-family .hhf-everyday-heading{margin-bottom:24px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-journal-copy h2,body.home.page-id-164 #harmat-home-family .hhf-showroom-row h2,body.home.page-id-164 #harmat-home-family .hhf-chooser h2{margin-bottom:12px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-section{padding-block:64px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-panorama{padding-top:0}'
            . '@media(max-width:620px){body.home.page-id-164 #harmat-home-family .hhf-section{padding-block:40px}body.home.page-id-164 #harmat-home-family .hhf-panorama{padding-top:0}body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>strong,body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>.hhf-highlight-date{font-size:30px}body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>.hhf-highlight-word{font-size:24px}body.home.page-id-164 #harmat-home-family figcaption{font-size:13px}}'
            . '@media(max-width:360px){body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>.hhf-highlight-word{font-size:22px}}'
            . 'body.home.page-id-164 #harmat-home-family{--muted:#58645d;background:#f8f8f6}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-highlights{background:#f6f5f2}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-apartments{background:#f5f4f2}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-journal{background:#edf2ef}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-everyday{background:#f8f8f6}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-panorama,body.home.page-id-164 #harmat-home-family .hhf-team{background:#fff}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-chooser{background:#e9f0eb}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-contact{background:#f1f0ed}'
            . 'body.home.page-id-164 #harmat-home-family h2{font-size:36px;line-height:1.3}'
            . 'body.home.page-id-164 #harmat-home-family h3{font-size:26px;line-height:1.35}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-apartment-top h3{font-size:21px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-panorama-video-card h3{font-size:23px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-panorama-detail h3{font-size:24px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-journal-copy>p:not(.hhf-eyebrow):not(.hhf-journal-date):not(.hhf-planned-note),body.home.page-id-164 #harmat-home-family .hhf-everyday-heading>p,body.home.page-id-164 #harmat-home-family .hhf-everyday-story>p,body.home.page-id-164 #harmat-home-family .hhf-park-row p:not(.hhf-eyebrow),body.home.page-id-164 #harmat-home-family .hhf-showroom-copy>p:not(.hhf-eyebrow),body.home.page-id-164 #harmat-home-family .hhf-chooser p:not(.hhf-eyebrow),body.home.page-id-164 #harmat-home-family .hhf-team p:not(.hhf-eyebrow),body.home.page-id-164 #harmat-home-family .hhf-contact-intro{font-size:16px;line-height:1.75}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-journal-copy .hhf-planned-note{font-size:14px;line-height:1.7}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-media-label{font-size:13px;line-height:1.5}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-apartment-facts dt,body.home.page-id-164 #harmat-home-family .hhf-apartment-floor{font-size:14px;line-height:1.6}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-price strong:not(.hhf-price-hidden){font-size:24px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-price strong span{font-size:16px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>strong{min-height:46px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-section{padding-block:56px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-panorama{padding-top:56px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-section-heading,body.home.page-id-164 #harmat-home-family .hhf-everyday-heading{margin-bottom:24px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-journal-copy h2,body.home.page-id-164 #harmat-home-family .hhf-showroom-copy h2,body.home.page-id-164 #harmat-home-family .hhf-chooser h2{margin-bottom:16px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-journal-grid,body.home.page-id-164 #harmat-home-family .hhf-everyday-heading,body.home.page-id-164 #harmat-home-family .hhf-park-row,body.home.page-id-164 #harmat-home-family .hhf-showroom-row,body.home.page-id-164 #harmat-home-family .hhf-chooser-grid,body.home.page-id-164 #harmat-home-family .hhf-team-grid,body.home.page-id-164 #harmat-home-family .hhf-contact-grid{gap:48px}'
            . '@media(max-width:1000px) and (min-width:621px){body.home.page-id-164 #harmat-home-family .hhf-apartment-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}}'
            . '@media(max-width:900px){body.home.page-id-164 #harmat-home-family h2{font-size:32px}body.home.page-id-164 #harmat-home-family .hhf-journal-grid,body.home.page-id-164 #harmat-home-family .hhf-everyday-heading,body.home.page-id-164 #harmat-home-family .hhf-park-row,body.home.page-id-164 #harmat-home-family .hhf-showroom-row,body.home.page-id-164 #harmat-home-family .hhf-chooser-grid,body.home.page-id-164 #harmat-home-family .hhf-team-grid,body.home.page-id-164 #harmat-home-family .hhf-contact-grid{gap:28px}}'
            . '@media(max-width:620px){body.home.page-id-164 #harmat-home-family h2{font-size:28px}body.home.page-id-164 #harmat-home-family .hhf-everyday-story h3,body.home.page-id-164 #harmat-home-family .hhf-park-row h3{font-size:23px}body.home.page-id-164 #harmat-home-family .hhf-section{padding-block:40px}body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>strong{min-height:60px}body.home.page-id-164 #harmat-home-family .hhf-panorama{padding-top:40px}}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-hero-booking{background:transparent;border-color:#fff;color:#fff}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-hero-booking:hover{background:#fff;color:var(--forest)}'
            . '@media(max-width:620px){body.home.page-id-164 #harmat-home-family .hhf-hero-actions{flex-direction:column;align-items:stretch;max-width:320px}body.home.page-id-164 #harmat-home-family .hhf-highlight-grid .hhf-highlight-unit{display:block;font-size:16px;line-height:1.25}body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>strong{min-height:64px}}'
            . 'body.home.page-id-164 #harmat-home-family{--muted:#47574e;--body:#35463c}'
            . 'body.home.page-id-164 #harmat-home-family h1,body.home.page-id-164 #harmat-home-family h2,body.home.page-id-164 #harmat-home-family h3{font-weight:600}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dd>strong{font-weight:500}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-eyebrow,body.home.page-id-164 #harmat-home-family .hhf-highlight-grid dt,body.home.page-id-164 #harmat-home-family .hhf-apartment-facts dt,body.home.page-id-164 #harmat-home-family .hhf-apartment-floor,body.home.page-id-164 #harmat-home-family .hhf-journal-date{font-weight:500}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-hero h1{font-size:38px;text-shadow:0 1px 3px rgba(15,33,24,.55)}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-hero-actions .hhf-button{font-size:16px;font-weight:600}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-hero-booking{background:rgba(15,33,24,.3)}'
            . '@media(max-width:620px){body.home.page-id-164 #harmat-home-family .hhf-hero h1{font-size:32px}}'
            . '@media(max-width:360px){body.home.page-id-164 #harmat-home-family .hhf-hero h1{font-size:30px}}'
            . '@media(max-width:767px){body.home.page-id-164.opal-header-absolute #my-sticky-header .headerrow>.e-con-inner{display:grid!important;grid-template-columns:minmax(133px,1fr) 36px minmax(100px,1fr);gap:4px;padding-inline:12px!important;width:100%!important;box-sizing:border-box;flex-wrap:nowrap}body.home.page-id-164.opal-header-absolute #my-sticky-header .headerrow>.e-con-inner>.e-con{width:auto!important;min-width:0;padding-inline:0!important}body.home.page-id-164.opal-header-absolute #my-sticky-header .headerrow>.e-con-inner>.elementor-element-58842f8{align-items:flex-start}body.home.page-id-164.opal-header-absolute #my-sticky-header .headerrow>.e-con-inner>.elementor-element-fba2323{align-items:flex-end}body.home.page-id-164.opal-header-absolute #my-sticky-header .elementor-widget-opal-site-logo img{width:36px!important;height:36px!important}body.home.page-id-164.opal-header-absolute #my-sticky-header .elementor-element-56f08cc{display:block!important;width:100px!important;max-width:100%!important;min-width:0;gap:0!important}body.home.page-id-164.opal-header-absolute #my-sticky-header .elementor-element-56f08cc .elementor-button-wrapper{display:block!important;width:100%!important;max-width:100%!important;min-width:0;gap:0!important}body.home.page-id-164.opal-header-absolute #my-sticky-header .elementor-element-56f08cc a.elementor-button{display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:100%;min-height:40px;padding:8px 6px;font-size:12px;line-height:1.2;letter-spacing:0;text-transform:none!important;white-space:nowrap}body.home.page-id-164 #harmat-internal-language[data-hil-anchor=menu],body.home.page-id-164 #harmat-internal-language[data-hil-anchor=held],body.home.page-id-164 #harmat-internal-language[data-hil-anchor=fallback]{width:84px!important;max-width:84px!important}body.home.page-id-164 #harmat-internal-language[data-hil-anchor=fallback]{left:62px!important;right:auto!important;top:16px!important;bottom:auto!important}body.home.page-id-164 #harmat-internal-language>button[data-hil-language]{flex:1 1 0;width:auto;padding-inline:1px}body.home.page-id-164 #harmat-internal-language>button[data-hil-language=hu]{flex:1.3 1 0}}'
            . '@media(max-width:767px){body.home.page-id-164.opal-header-absolute #my-sticky-header .headerrow{padding-inline:0!important}body.home.page-id-164.opal-header-absolute #my-sticky-header .elementor-widget-icon{padding-inline:0!important}body.home.page-id-164.opal-header-absolute #my-sticky-header .elementor-element-56f08cc{padding-inline:0!important}body.home.page-id-164 #harmat-internal-language>button[data-hil-language=hu]{flex:1.4 1 0}}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-hero{width:100%;max-width:none;margin:0;scroll-margin-top:76px}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-hero-actions .hhf-button{min-width:0;max-width:100%;white-space:normal}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-hero-actions .hhf-button>span{min-width:0}'
            . '@media(min-width:768px){body.home.page-id-164 #harmat-home-family .hhf-hero{height:auto;min-height:0;max-height:none;aspect-ratio:16/9;background:#111a15}body.home.page-id-164 #harmat-home-family .hhf-hero-poster,body.home.page-id-164 #harmat-home-family .hhf-hero-video{object-fit:contain;object-position:center}}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-apartment-toggle{margin-top:24px;max-width:100%;white-space:normal}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-apartment[hidden],body.home.page-id-164 #harmat-home-family .hhf-apartment-toggle[hidden]{display:none!important}'
            . '@media(min-width:621px){body.home.page-id-164 #harmat-home-family .hhf-everyday-grid{grid-template-columns:repeat(2,minmax(0,1fr))}body.home.page-id-164 #harmat-home-family .hhf-everyday-story:nth-child(2){padding-top:0}}'
            . '@supports(grid-template-rows:subgrid){@media(min-width:621px){body.home.page-id-164 #harmat-home-family .hhf-everyday-grid{row-gap:0}body.home.page-id-164 #harmat-home-family .hhf-everyday-story{display:grid;grid-template-rows:subgrid;grid-row:span 3;align-self:stretch;min-width:0}}}'
            . 'body.home.page-id-164 #harmat-home-family .hhf-showroom-copy>a+a{margin-left:24px}body.home.page-id-164 #harmat-home-family img[data-hhf-ohegy]{aspect-ratio:4/3!important;height:auto!important;object-fit:contain!important}body.home.page-id-164 #harmat-home-family .hhf-photo-credit{display:block;margin-top:6px;font-size:11px;line-height:1.6;color:var(--muted);overflow-wrap:anywhere}@media(max-width:767px){body.home.page-id-164 #harmat-home-family .hhf-showroom-copy>a+a{margin-left:0;display:flex;width:fit-content}}'
            . 'body.home.page-id-164 #harmat-home-family img[data-hhf-showroom-exterior]{aspect-ratio:1706/1280!important;height:auto!important;object-fit:contain!important}'
            . '</style>';
        $resources .= harmat_home_family_buying_styles();
        $resources .= harmat_home_family_quiet_film();
        $resources .= harmat_home_family_park_tour($replacement);
        if (strpos($replacement,'data-hcu-home="1"')!==false && function_exists('harmat_cu_resources')) {
            $resources.=harmat_cu_resources(strpos($replacement,'data-hcu-portrait="1"')!==false);
        }
        foreach (array('pannellum.css','home-family.css') as $name) {
            if (!isset($pins[$name])) return $html;
            $resources.='<link rel="stylesheet" href="'.esc_url($base.$name.'?ver='.substr($pins[$name],0,16)).'">';
        }
        foreach (array('pannellum.js','home-family-showroom.js') as $name) {
            if (!isset($pins[$name])) return $html;
            $resources.='<script defer src="'.esc_url($base.$name.'?ver='.substr($pins[$name],0,16)).'"></script>';
        }
        $changes=array(array($start,$end-$start,$replacement),array($head,0,$resources),
            array($seo_at,strlen($seo),str_replace(array('<h1 ','</h1>'),array('<p ','</p>'),$seo)));
        usort($changes,static function($a,$b){return $b[0]<=>$a[0];});
        $result=$html;
        foreach ($changes as $change) $result=substr_replace($result,$change[2],$change[0],$change[1]);
        $verified=harmat_home_family_document($result);
        return $verified && isset($verified[1]['harmat-home-family'])
            && $verified[0]->getElementsByTagName('h1')->item(0)->getAttribute('id')==='hero-title' ? $result : $html;
    } catch (Throwable $error) {
        return $html;
    }
}

function harmat_home_family_buffer() {
    if (!harmat_home_family_context() || !harmat_home_family_assets() || headers_sent()) return;
    // Keep the curated six stable; the finder still contains all current listings.
    remove_action('wp_footer','harmat_har_footer',1250);
    $intact=true;
    ob_start(static function($html,$phase) use (&$intact) {
        if (!($phase & PHP_OUTPUT_HANDLER_FINAL) || ($phase & (PHP_OUTPUT_HANDLER_CLEAN|PHP_OUTPUT_HANDLER_FLUSH))) $intact=false;
        return $intact ? harmat_home_family_output($html) : $html;
    });
}
add_action('template_redirect','harmat_home_family_buffer',-4000);

// Reuse the published viewer, keeping the pinned showroom and its tab controls intact.
function harmat_home_family_park_tour(string &$markup): string {
    if (!function_exists('harmat_park_asset_dir')) return '';
    $base = harmat_park_asset_dir();
    if (!is_readable(WP_CONTENT_DIR . $base . 'tour.html') || !is_readable(WP_CONTENT_DIR . $base . 'tour.js')) return '';
    $tab = '<span data-i18n="panoramaLocation">Környezet</span>';
    $location = 'id="hhf-panorama-panel-location"';
    $notice = '<div class="hhf-panorama-panel" id="hhf-panorama-panel-notice"';
    foreach (array($tab, $location, $notice) as $marker) {
        if (substr_count($markup, $marker) !== 1) return '';
    }
    $start = strpos($markup, '>', strpos($markup, $location));
    $end = strpos($markup, $notice);
    if ($start === false || $end <= $start) return '';
    $slot = '<div data-hhf-tour="' . esc_url(content_url($base . 'tour.html')) . '" data-language-protect="">'
        . '<a href="/virtualis-lakasvalaszto/">Virtuális lakásválasztó</a></div></div>';
    $markup = substr_replace($markup, $slot, $start + 1, $end - $start - 1);
    $markup = str_replace($tab, '<span data-hhf-tour-label data-language-protect="">3D séta</span>', $markup);
    return <<<'HTML'
<style id="hhf-park-tour-css">
#harmat-home-family [data-hhf-tour]{width:100%;height:100%;display:grid;place-items:center}
#harmat-home-family [data-hhf-tour] iframe{display:block;width:100%;height:100%;border:0;position:absolute;inset:0}
#harmat-home-family [data-hhf-tour] a{color:white;text-decoration:underline}
</style>
<script id="hhf-park-tour-js">
document.addEventListener('DOMContentLoaded',function(){
    const root=document.getElementById('harmat-home-family');
    const panel=document.getElementById('hhf-panorama-panel-location');
    const slot=panel && panel.querySelector('[data-hhf-tour]');
    const label=root && root.querySelector('[data-hhf-tour-label]');
    if(!slot || !label) return;
    const link=slot.querySelector('a');
    let frame;
    function sync(){
        const zh=root.lang.startsWith('zh');
        const title=zh?'园区巡游':'3D séta';
        if(label.textContent!==title) label.textContent=title;
        link.textContent=zh?'打开虚拟选房':'Virtuális lakásválasztó';
        link.href='/virtualis-lakasvalaszto/'+(zh?'#zh':'#hu');
        if(panel.hidden){
            if(frame) frame.remove();
            frame=null;
            link.hidden=false;
        }else if(!frame){
            frame=document.createElement('iframe');
            frame.title=title;
            frame.allowFullscreen=true;
            frame.src=slot.dataset.hhfTour+(zh?'#zh':'#hu');
            frame.onload=function(){
                if(this!==frame) return;
                const doc=this.contentDocument;
                if(!doc || !doc.getElementById('world')){
                    this.remove();
                    frame=null;
                    link.hidden=false;
                    return;
                }
                doc.getElementById('homes').target='_top';
                sync();
            };
            link.hidden=true;
            slot.appendChild(frame);
        }else{
            frame.title=title;
            const doc=frame.contentDocument;
            const toggle=doc && doc.getElementById('lang');
            if(toggle && doc.documentElement.lang.startsWith('zh')!==zh) toggle.click();
        }
    }
    const observer=new MutationObserver(sync);
    observer.observe(root,{attributes:true,attributeFilter:['lang']});
    observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
    sync();
});
</script>
HTML;
}

// Keep links outside the film. Playback, visibility and the cinema still belong to the showroom.
function harmat_home_family_quiet_film(): string {
    return <<<'HHF_QUIET_FILM'
<style id="hhf-quiet-film-css">
#harmat-home-family[lang="zh-Hans"] .hhf-reels [lang="hu"],
#harmat-home-family:not([lang="zh-Hans"]) .hhf-reels [lang="zh-Hans"]{display:none}
#harmat-home-family #hhf-kezdolap .hhf-reels{display:flex;align-items:center;gap:20px;position:relative}
#harmat-home-family #hhf-kezdolap .hhf-reels a{display:flex;align-items:center;min-height:44px;gap:9px;color:white;font:600 16px/1.3 "Segoe UI","Microsoft YaHei",sans-serif;text-decoration:none}
#harmat-home-family #hhf-kezdolap .hhf-reels svg{height:25px;width:25px;color:inherit;stroke-width:1.55;border:none;background:none;fill:none;padding:0;flex-shrink:0;border-radius:0}
#harmat-home-family #hhf-kezdolap .hhf-reels small{font-size:14px;font-weight:400;font-variant-numeric:tabular-nums;color:#f8e6cc}
#harmat-home-family #hhf-kezdolap .hhf-reels a:is(:hover,:focus-visible) span{text-decoration:underline;text-underline-offset:4px}
#harmat-home-family #hhf-kezdolap .hhf-chapter-link::before{content:"";height:18px;border-left:1px solid #ffffff73;margin-right:11px}
#harmat-home-family #hhf-epitesi-naplo{scroll-margin-top:76px}
@media(max-width:740px){
  #harmat-home-family #hhf-epitesi-naplo .hcu-home-film #hhf-journal-title{font:400 26px/1.2 Georgia,"Microsoft YaHei",serif;margin:12px 0}
  #harmat-home-family #hhf-epitesi-naplo .hcu-home-film #hhf-journal-title+p{font:400 15px/1.55 "Segoe UI","Microsoft YaHei",sans-serif}
}

/* The film has exactly one fixed footprint; the two rows of links stay interactive. */
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)){
  --frame:min(56.25vw,clamp(480px,69vh,950px));
  --side:clamp(32px,5vw,110px);
  --base:clamp(124px,11vw,250px);
  --title:68px;
  min-height:0;height:auto;background:#103e34;
}
@supports (height:1svh) {
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)){--frame:min(56.25vw,clamp(480px,69svh,950px))}
}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-inner{
  width:100%;margin:0;max-width:none;padding:var(--frame) var(--side) 0;
  display:grid;grid-template-columns:max-content 1fr max-content max-content;
  min-height:0;height:auto;align-items:center;gap:0 24px;
}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) :is(.hhf-hero-copy,.hhf-hero-bottom){display:contents;position:static;text-shadow:none}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) :is(.hhf-hero-poster,.hhf-hero-video){
  height:var(--frame);width:100%;object-fit:cover;object-position:50% bottom;mask-image:none;inset:0 auto auto 0;
}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen))::before{
  content:"";position:absolute;inset:0 0 auto;height:var(--frame);z-index:-1;
  background:linear-gradient(90deg,rgba(8,28,23,.68),rgba(8,28,23,.34) 35%,transparent 71%);
  mask-image:none;
}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reveal{position:absolute;top:0;left:0;z-index:1;width:100%;height:var(--frame);padding:0;border:0;background:transparent;box-shadow:none;touch-action:manipulation;cursor:default}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reveal:focus-visible{outline:2px solid white;outline-offset:-4px}
#harmat-home-family #hhf-kezdolap:fullscreen .hhf-reveal{display:none}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #hero-title,
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-location{
 position:absolute;left:var(--side);top:auto;bottom:calc(100% - var(--frame) + var(--base));margin:0;
 text-shadow:0 1px 5px #06191550;pointer-events:none;color:white;
}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #hero-title{font:400 var(--title)/1.1 Georgia,serif;letter-spacing:0}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-location{
  bottom:calc(100% - var(--frame) + var(--base) + var(--title)*1.1 + 11px);
  font:500 16px/1.35 "Segoe UI","Microsoft YaHei",sans-serif;
}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) :is(.hhf-location,#hero-title),
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen))::before{transition:opacity .24s ease;opacity:1}
#harmat-home-family #hhf-kezdolap[data-quiet] :is(.hhf-location,#hero-title),
#harmat-home-family #hhf-kezdolap[data-quiet]::before{opacity:0;transition-duration:.85s}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions{grid-column:1;grid-row:1;display:flex;flex-wrap:nowrap;gap:12px;margin:16px 0;max-width:none}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions .hhf-button{padding:10px 18px;font-size:16px;min-height:46px;border-radius:4px;gap:12px}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions .hhf-button:not(.hhf-hero-booking){background:transparent}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #harmat-home-assistant-actions{grid-column:2;grid-row:1;margin:0}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #harmat-home-assistant-actions>.harmat-local-ai-launch[data-hap-ready="1"]{background:transparent!important;color:#fff!important;padding:5px 0!important;min-height:44px;text-shadow:none;gap:7px;font-size:15px}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #harmat-home-assistant-actions button:hover{text-decoration:underline}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels{grid-column:3;grid-row:1}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-film-controls{grid-column:4;grid-row:1}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-film-controls>span{position:absolute;right:var(--side);top:calc(var(--frame) - 48px);font:500 13px/1.3 "Segoe UI","Microsoft YaHei",sans-serif;background:#06191596;border-radius:3px;padding:5px 9px;pointer-events:none;transition:opacity .24s}
#harmat-home-family #hhf-kezdolap[data-quiet] .hhf-film-controls>span{opacity:0;transition-duration:.85s}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-video-button{background:transparent;width:44px;height:44px;color:white}
#harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-video-button:hover{background:white;color:#103e34}
@media(min-width:1001px) and (max-width:1230px) {
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)){--title:54px;--side:24px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-inner{column-gap:18px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions .hhf-button{font-size:15px;padding-inline:14px;gap:8px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels{gap:12px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels a{font-size:15px;gap:6px}
}
@media(max-width:1000px){
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)){--frame:56.25vw;--side:24px;--base:12vw;--title:44px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) :is(.hhf-hero-poster,.hhf-hero-video){object-fit:contain;object-position:center}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-inner{grid-template-columns:minmax(0,1fr) max-content;gap:0 20px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:16px 0 8px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions .hhf-button{padding:8px 4px;gap:4px;overflow-wrap:normal}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #harmat-home-assistant-actions{margin-top:8px;justify-content:center}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels{grid-column:1;grid-row:2;height:60px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-film-controls{grid-column:2;grid-row:2;justify-content:center}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-film-controls>span{right:12px;top:calc(var(--frame) - 36px);font-size:12px}
}
@media(max-width:680px){
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)){--side:18px;--title:31px;--base:calc(var(--frame) - 70px)}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen))::before{background:linear-gradient(to bottom,#081f1ce0,#081f1c95 53px,transparent 111px)}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-location{font-size:13px;bottom:calc(100% - var(--frame) + var(--base) + var(--title)*1.1 + 3px)}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-inner{grid-template-columns:minmax(0,1fr) 44px 44px;column-gap:3px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions{grid-column:1/-1;max-width:none;width:100%;margin:14px 0 4px;gap:9px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions .hhf-button{font-size:14px;padding-inline:3px;line-height:1.2}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions svg{display:none}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #harmat-home-assistant-actions{grid-column:2;grid-row:2;margin:0}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #harmat-home-assistant-actions button span:not(.harmat-local-ai-avatar){position:absolute;overflow:hidden;clip-path:inset(50%);width:1px;height:1px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #harmat-home-assistant-actions>.harmat-local-ai-launch[data-hap-ready="1"]{width:44px!important;justify-content:center}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) #harmat-home-assistant-actions button svg{height:21px;width:21px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels{gap:12px;height:58px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels a{gap:6px;font-size:14px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels small{font-size:12px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels svg{height:21px;width:21px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-chapter-link::before{margin-right:6px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-film-controls{grid-column:3;grid-row:2}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-film-controls>span{position:absolute;top:10px;right:12px;padding:3px 6px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-video-button{width:42px;height:42px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-video-button:hover{background:#143e33}
}
@media(max-width:439px){
  #harmat-home-family:not([lang="zh-Hans"]) #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels small{display:none}
}
@media(max-width:368px){
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)){--side:13px;--title:27px;--base:calc(var(--frame) - 61px)}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-location{font-size:12px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-film-controls>span{font-size:11px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-hero-actions .hhf-button{font-size:13px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels{gap:7px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels a{font-size:13px;gap:4px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-chapter-link::before{margin-right:3px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels svg{height:18px;width:18px}
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) .hhf-reels small{display:none}
}
@media(prefers-reduced-motion:reduce){
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen)) :is(.hhf-location,#hero-title,.hhf-film-controls>span),
  #harmat-home-family #hhf-kezdolap:not(:is(:fullscreen,:-webkit-full-screen))::before{transition:none!important}
}
</style>
<script id="hhf-quiet-film-js" data-no-optimize="1">
(() => {
  // Lucide CirclePlay and ListVideo, using the same icon set as the preview.
  const icons={"playlist":["svg",{"xmlns":"http://www.w3.org/2000/svg","width":24,"height":24,"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round"},[["path",{"d":"M12 12H3"}],["path",{"d":"M16 6H3"}],["path",{"d":"M12 18H3"}],["path",{"d":"m16 12 5 3-5 3v-6Z"}]]],"play":["svg",{"xmlns":"http://www.w3.org/2000/svg","width":24,"height":24,"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","stroke-width":2,"stroke-linecap":"round","stroke-linejoin":"round"},[["circle",{"cx":"12","cy":"12","r":"10"}],["polygon",{"points":"10 8 16 12 10 16 10 8"}]]]};
  function icon([name,attrs,children=[]]) {
    const node=document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [key,val] of Object.entries(attrs))node.setAttribute(key,val);
    node.append(...children.map(icon));
    if(name==='svg')node.setAttribute('aria-hidden','true');
    return node;
  }
  function init() {
    const home=document.getElementById('harmat-home-family');
    const hero=home?.querySelector('#hhf-kezdolap');
    const movie=hero?.querySelector('.hhf-hero-video');
    if(!movie || hero.querySelector('.hhf-reveal'))return;
    bindTitle(home,hero,movie);
    const film=hero.querySelector('.hhf-project-film');
    const entry=home.querySelector('#hhf-epitesi-naplo[data-hcu-home]'), chapters=entry?.querySelector('.hcu-chapters');
    const duration=chapters?.querySelector(':scope > span')?.textContent.trim();
    if(!film || home.querySelector('.hhf-reels'))return;
    const group=document.createElement('div'), jump=document.createElement('a');
    group.className='hhf-reels';
    film.before(group);
    group.append(film);
    film.querySelector('svg')?.replaceWith(icon(icons.play));
    function stamp(text) {
      const t=document.createElement('small');t.textContent=text;return t;
    }
    film.append(stamp('1:30'));
    if(!duration)return;
    group.append(jump);
    jump.href='#'+entry.id;
    jump.className='hhf-chapter-link';
    jump.dataset.languageProtect='';
    jump.append(icon(icons.playlist));
    for(const [lang,copy] of [['hu','Építési napló'],['zh-Hans','施工日志']]){
      const label=document.createElement('span');label.lang=lang;label.textContent=copy;jump.append(label);
    }
    jump.append(stamp(duration.replace(/^0/,'')));
  }
  function bindTitle(home,hero,movie) {
    const reveal=document.createElement('button');
    reveal.type='button';
    reveal.className='hhf-reveal';
    reveal.setAttribute('aria-controls','hero-title');
    hero.append(reveal);
    let timer=0,over=false,keyboard=false;
    const show=()=>{
      clearTimeout(timer);
      hero.removeAttribute('data-quiet');
      if(!over&&!keyboard&&!movie.paused&&!movie.ended&&!movie.error&&!document.hidden) {
        timer=setTimeout(()=>hero.setAttribute('data-quiet',''),3000);
      }
    };
    const sync=()=>{
      reveal.setAttribute('aria-label',home.lang.startsWith('zh')?'显示项目名称和地址':'A lakópark nevének és címének megjelenítése');
      show();
    };
    new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['lang']});
    sync();
    function hover(e){
      if(e.pointerType!=='mouse'||over)return;
      over=true;
      show();
    }
    function leave(e){
      if(e.pointerType!=='mouse'||!over)return;
      over=false;
      show();
    }
    // A stationary pointer already above the movie on load is not an interaction.
    reveal.addEventListener('pointermove',hover);
    reveal.addEventListener('pointerleave',leave);
    reveal.addEventListener('pointercancel',leave);
    reveal.addEventListener('focus',()=>{keyboard=reveal.matches(':focus-visible');show()});
    reveal.addEventListener('blur',()=>{if(keyboard){keyboard=false;show()}});
    reveal.addEventListener('click',e=>{
      if(e.detail>0)keyboard=false;
      if(e.pointerType==='touch'||e.pointerType==='pen')over=false;
      show();
    });
    for(const ev of ['playing','pause','error','ended'])movie.addEventListener(ev,show);
    document.addEventListener('visibilitychange',()=>{over=false;show()});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
</script>
HHF_QUIET_FILM;
}

function harmat_home_family_buying_styles() {
    return <<<'CSS'
<style id="harmat-home-buying">
#harmat-home-family[lang="zh-Hans"] :is(.hhf-budget-strip,.hhf-hero-booking,.hhf-location,.hhf-project-film,.hhf-apartment) [lang="hu"],
#harmat-home-family:not([lang="zh-Hans"]) :is(.hhf-budget-strip,.hhf-hero-booking,.hhf-location,.hhf-project-film,.hhf-apartment) [lang="zh-Hans"]{display:none}
/* Reserve the header and assistant row before Elementor and the chat widget finish loading. */
body.home.page-id-164.opal-header-absolute #masthead{height:76px}
body.home.page-id-164.opal-header-absolute #my-sticky-header{display:flex;padding:0}
/* Keep the copy clear of the full film's bottom captions and centred opening logo. */
#harmat-home-family #hhf-kezdolap{height:auto;min-height:0;aspect-ratio:auto;--caption-zone:max(115px,10.6vw + 16px);--hero-height:clamp(550px,74vh,900px);--hero-gutter:48px}
@supports(height:1svh){
  #harmat-home-family #hhf-kezdolap{--hero-height:clamp(550px,74svh,900px);--caption-zone:max(115px,10.6vw + 16px,var(--hero-height)*.19 + 16px)}
}
@media(min-width:768px){
  #harmat-home-family #hhf-kezdolap .hhf-hero-inner{width:100%;max-width:none;padding-inline:var(--hero-gutter)}
  #harmat-home-family #hhf-kezdolap .hhf-hero-bottom{left:var(--hero-gutter);right:var(--hero-gutter)}
}
@media(max-width:1000px){
  #harmat-home-family #hhf-kezdolap{--hero-gutter:24px}
}
#harmat-home-family #hhf-kezdolap :is(.hhf-hero-poster,.hhf-hero-video){object-fit:cover;object-position:6% bottom}
#harmat-home-family #hhf-kezdolap::before{background:linear-gradient(90deg,#081a15c7,#08191480 34%,#09181109 70%),linear-gradient(0deg,#081c1699,transparent 30%);mask-image:linear-gradient(to top,#000,transparent calc(var(--caption-zone)*.41),#0001 calc(var(--caption-zone)*.78),#000 calc(var(--caption-zone) + 46px))}
#harmat-home-family #hhf-kezdolap .hhf-hero-inner{height:auto;min-height:var(--hero-height);padding-block:52px var(--caption-zone);justify-content:flex-end}
#harmat-home-family #hhf-kezdolap .hhf-hero-bottom{min-height:44px;bottom:clamp(6px,5vw - 46px,20px);text-shadow:0 1px 5px #000}
#harmat-home-family #hhf-kezdolap #harmat-home-assistant-actions button{text-shadow:0 1px 4px #000}
#harmat-home-family .hhf-rows .hhf-sales-area{display:inline-block}
#harmat-home-family #hhf-kezdolap .hhf-hero-copy{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(60px,auto);max-width:720px;top:auto}
#harmat-home-family #hhf-kezdolap #hero-title{font:400 70px/1.12 Georgia,serif;letter-spacing:0;text-transform:none;margin-top:12px}
#harmat-home-family #hhf-kezdolap .hhf-hero-actions{margin-top:24px;gap:12px}
#harmat-home-family #hhf-kezdolap .hhf-hero-actions .hhf-button{padding:12px 18px;border-radius:5px;font:650 16px/1.25 "Segoe UI","Microsoft YaHei",sans-serif;letter-spacing:0;text-transform:none;justify-content:center;white-space:normal;min-width:0}
#harmat-home-family #hhf-kezdolap .hhf-hero-actions .hhf-hero-booking{order:-1;background:#fff;color:#143e33}
#harmat-home-family #hhf-kezdolap .hhf-hero-actions .hhf-button:not(.hhf-hero-booking){background:#112e289c;color:#fff;border:1px solid #ffffffb3}
#harmat-home-family #hhf-kezdolap .hhf-hero-actions .hhf-button:hover{text-decoration:underline}
#harmat-home-family .hhf-budget-strip{background:#fcfcf9;border-bottom:1px solid #d6e2db}
#harmat-home-family .hhf-budget-strip .hhf-container{display:flex;align-items:stretch;gap:10px;padding-block:25px;color:#143e33;font:600 17px/1.35 "Segoe UI","Microsoft YaHei",sans-serif}
#harmat-home-family .hhf-budget-strip strong{font-size:20px;font-weight:600}
#harmat-home-family .hhf-budget-strip a{display:flex;flex-direction:column;justify-content:center;flex:1 1 0;position:relative;padding:12px 28px 12px 18px;gap:7px;border-left:1px solid #d5ded8;color:#19483b;font-size:18px;text-decoration:none;font-variant-numeric:tabular-nums}
#harmat-home-family .hhf-budget-strip a::after{content:"";position:absolute;top:calc(50% - 4px);right:16px;width:8px;height:8px;border:solid currentColor;border-width:1.5px 1.5px 0 0;transform:rotate(45deg)}
#harmat-home-family .hhf-budget-strip small{font-size:14px;font-weight:400;color:#475f56}
#harmat-home-family .hhf-budget-strip a:is(:hover,:focus-visible){background:#19483b;color:#fff}
#harmat-home-family .hhf-budget-strip a:is(:hover,:focus-visible) small{color:#fff}
@media(max-width:1100px){
  #harmat-home-family .hhf-budget-strip .hhf-container{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
  #harmat-home-family .hhf-budget-strip .hhf-criteria{grid-column:1/-1;flex-direction:row;justify-content:space-between;align-items:center}
  #harmat-home-family .hhf-budget-strip a{font-size:16px}
}
@media(min-width:1201px) and (max-width:1400px){
  #harmat-home-family #hhf-kezdolap #hero-title{font-size:58px}
}
@media(min-width:1001px) and (max-width:1200px){
  #harmat-home-family #hhf-kezdolap #hero-title{font-size:46px}
}
@media(max-width:1000px){
  #harmat-home-family #hhf-kezdolap #hero-title{font-size:40px}
}
@media(max-width:850px){
  #harmat-home-family #hhf-kezdolap::before{background:linear-gradient(0deg,#091f1bd9 0%,#091f1b9c 66%,#091f1b12)}
  #harmat-home-family #hhf-kezdolap{--caption-zone:115px}
  #harmat-home-family #hhf-kezdolap .hhf-hero-inner{min-height:510px;min-height:clamp(454px,min(65svh,141vw),566px);padding-block:60px var(--caption-zone)}
  #harmat-home-family #hhf-kezdolap .hhf-hero-video{object-position:8% bottom}
  #harmat-home-family #hhf-kezdolap .hhf-hero-bottom{bottom:3px}
  #harmat-home-family #hhf-kezdolap .hhf-hero-actions{display:grid;align-items:stretch;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:18px}
  #harmat-home-family #hhf-kezdolap .hhf-hero-actions .hhf-button{padding:8px 4px;gap:4px;font-size:14px;text-align:center;min-height:46px;overflow-wrap:anywhere}
  #harmat-home-family #hhf-kezdolap .hhf-hero-actions .hhf-button svg{display:none}
  #harmat-home-family .hhf-budget-strip .hhf-container{grid-template-columns:1fr 1fr;gap:7px;padding-block:14px}
  #harmat-home-family .hhf-budget-strip strong{font-size:16px}
  #harmat-home-family .hhf-budget-strip a{padding:10px 20px 10px 10px;font-size:15px;border:1px solid #dce5dc;border-radius:5px;background:#eff5f1}
  #harmat-home-family .hhf-budget-strip a::after{right:11px;width:6px;height:6px}
  #harmat-home-family .hhf-budget-strip small{font-size:13px}
  #harmat-home-family .hhf-budget-strip a:last-child:nth-of-type(odd){grid-column:1/-1}
}
/* On phones, a cover crop cannot retain both the centre mark and left-hand captions. */
@media(max-width:680px){
  #harmat-home-family #hhf-kezdolap .hhf-hero-video{height:auto;aspect-ratio:16/9;object-fit:contain;object-position:center top;mask-image:linear-gradient(to bottom,#000 95%,transparent)}
  #harmat-home-family #hhf-kezdolap .hhf-hero-poster{object-position:center bottom}
  #harmat-home-family #hhf-kezdolap .hhf-hero-inner{min-height:max(56.25vw + 325px,min(65svh,141vw,566px))}
  #harmat-home-family #hhf-kezdolap::before{background:linear-gradient(to bottom,transparent 52vw,#0e2c23ed 56.25vw,#091e18cf 75%,#071914dc);mask-image:none}
}
</style>
CSS;
}
