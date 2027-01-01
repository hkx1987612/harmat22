<?php
/**
 * Plugin Name: Harmat | 3D park entrance
 * Description: Shared public navigation and the Start scene for the virtual selector.
 */
defined('ABSPATH') || exit;

function harmat_park_asset_dir() {
    return '/uploads/harmat-3d-17c6ca903d35/';
}

// Keep the navigation off account, admin, embedded, classic and preview routes.
add_action('wp_enqueue_scripts', static function () {
    if (is_admin() || is_feed() || is_embed() || is_preview()
        || !in_array($_SERVER['REQUEST_METHOD'] ?? '', array('GET', 'HEAD'), true)
        || isset($_GET['classic']) || isset($_GET['hm_home_embed']) || isset($_GET['elementor-preview'])) {
        return;
    }
    $pages = array(
        'elerhetosegeink', 'lakaskereso', 'galeria', 'harmat-lakopark', 'harmat-lakopark-kornyeke',
        'virtualis-lakasvalaszto', 'virtualis-lakasvalaszto-elso-utem', 'virtualis-lakasvalaszto-a1-epulet',
        'virtualis-lakasvalaszto-a2-epulet', 'virtualis-lakasvalaszto-a3-epulet', 'virtualis-lakasvalaszto-a4-epulet',
        'adatvedelmi-tajekoztato', 'cookie-tajekoztato', 'felhasznalasi-feltetelek', 'impresszum',
        'panaszkezeles', 'finanszirozas', 'epitesi-naplo', 'szolgaltatasaink', 'magunkrol',
    );
    if (!is_front_page() && !is_page($pages) && !is_singular('property')) {
        return;
    }
    $base = harmat_park_asset_dir();
    if (!is_readable(WP_CONTENT_DIR . $base . 'global.js') || !is_readable(WP_CONTENT_DIR . $base . 'global.css')) {
        return;
    }
    wp_enqueue_style('h22-public-nav', content_url($base . 'global.css'), array(), null);
    wp_enqueue_script('h22-public-nav', content_url($base . 'global.js'), array(), null, true);
}, 100);

function harmat_park_public_bundle() {
    if (is_admin() || !is_page(8244) || is_preview() || is_feed() || is_embed()
        || !in_array($_SERVER['REQUEST_METHOD'] ?? '', array('GET', 'HEAD'), true)
        || trim((string) wp_parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH), '/') !== 'virtualis-lakasvalaszto'
        || isset($_GET['hm_home_embed']) || isset($_GET['elementor-preview'])
        || isset($_GET['classic'])) {
        return '';
    }

    // The high-resolution selector ships independently of the shared navigation and home tour.
    $bundle = '/uploads/harmat-3d-0870b6ee7113/';
    foreach (array('tour.html', 'tour.js', 'index.html', 'entry.css', 'app.js', 'engine.js', 'wire.js', 'inflate.js',
                   'line-park.bin', 'line-outer.bin', 'line-plans.bin', 'line-A1.bin', 'line-A2.bin', 'line-A3.bin', 'line-A4.bin',
                   'line-fineA1.bin', 'line-fineA2.bin', 'line-fineA3.bin', 'line-fineA4.bin') as $asset) {
        if (!is_readable(WP_CONTENT_DIR . $bundle . $asset)) {
            return '';
        }
    }
    return $bundle;
}

// The static introduction precedes the shortcode in the HTML stream.
add_action('wp_head', static function () {
    if (!harmat_park_public_bundle()) {
        return;
    }
    ?>
    <script id="h22-park-boot" data-no-optimize="1">
    document.documentElement.classList.add('h22-entering');
    window.addEventListener('load', () => document.documentElement.classList.remove('h22-entering'), {once:true});
    </script>
    <style id="h22-park-first-paint">
    .h22-entering .harmat-virtual-static-intro {display:none!important}
    .h22-entering #content {min-height:100vh}
    .h22-entering :is(#masthead,#content,#harmat-internal-language,.harmat-local-ai-launch) {opacity:0!important}
    body.h22-park-open #masthead #my-sticky-header:not(.elementor-sticky__spacer) {animation:none!important;visibility:visible!important}
    </style>
    <?php
}, 1);

add_filter('pre_do_shortcode_tag', static function ($previous, $tag, $atts) {
    if ($previous !== false || $tag !== 'lakaspark_360' || !is_array($atts)
        || strtolower((string) ($atts['scene'] ?? '')) !== 'start') {
        return $previous;
    }
    $bundle = harmat_park_public_bundle();
    if (!$bundle) {
        return $previous;
    }

    ob_start();
    ?>
    <style id="h22-park-style">
/* Scoped to the selector host, not to the embedded 3D canvas or other pages. */
body.h22-park-open.h22-common #harmat-internal-language > button[data-hil-language] {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", Arial, sans-serif !important;
  font-weight: 700;
  letter-spacing: 0;
  color: #173c34 !important;
  -webkit-text-fill-color: currentColor;
  background: #fff !important;
  text-shadow: none;
  transition: none;
}
body.h22-park-open.h22-common #harmat-internal-language > button[data-hil-language][aria-pressed="true"] {
  color: #fff !important;
  background: #084c3b !important;
  border-color: #084c3b;
}
body.h22-park-open.h22-common #harmat-internal-language > button[data-hil-language]:focus-visible {
  outline: 2px solid #aa742e;
  outline-offset: -2px;
}

    body.h22-park-open.hd-map-page {--hd-header:64px}
    /* A relative header is already below the admin bar via the WP root margin.
       Only a fixed sticky header needs a top offset. */
    body.h22-park-open.admin-bar #masthead #my-sticky-header:not(.elementor-sticky--active) {top:0!important}
    body.h22-park-open #masthead #my-sticky-header .elementor-widget-opal-site-logo img {
        width:48px!important;height:48px!important
    }
    #h22-park {width:100%;max-width:none;padding:0;margin:0;border:0;position:relative;background:#eef3ed;height:calc(100vh - var(--hd-header,84px));height:calc(100dvh - var(--hd-header,84px));min-height:300px}
    body.admin-bar #h22-park {height:calc(100dvh - var(--hd-header,84px) - var(--wp-admin--admin-bar--height,32px))}
    #h22-park > .hd-map-head {display:none}
    #h22-park-frame {display:block;position:absolute;inset:0;border:0;margin:0;padding:0;width:100%;max-width:none;height:100%!important;max-height:none!important}
    #h22-park[aria-busy="true"] {background:#dfecec}
    #h22-park[aria-busy="true"]:not([data-arrival]) iframe {visibility:hidden}
    #h22-park > .h22-park-alternative {
        position:absolute;z-index:2;top:4px;left:8px;background:#fff;padding:6px;border-radius:4px;
        color:#105644;font-size:16px;text-decoration:underline
    }
    #h22-park + .harmat-virtual-static-intro {max-width:1450px;margin:0 auto;padding:20px 3%;box-sizing:border-box}
    body.h22-park-open.hd-ready .harmat-local-ai-launch[data-hap-ready="1"] {
        position:fixed!important;left:auto!important;margin:0!important;
        top:calc((var(--hd-header,64px) - 44px) / 2 + var(--wp-admin--admin-bar--height,0px))!important;bottom:auto!important;
        right:max(16px,calc((100% - 1450px)/2 + 18px))!important;
        width:44px!important;height:44px;min-height:44px;gap:0;padding:0;font-size:0;box-shadow:none
    }
    body.h22-park-open .harmat-local-ai-launch[data-hap-ready="1"] > :not(.harmat-local-ai-avatar) {display:none}
    @media(min-width:768px) and (max-width:1024px) {
        html body.h22-common.h22-park-open.hd-ready .harmat-local-ai-launch[data-hap-ready="1"] {
            right:196px!important
        }
    }
    @media(max-width:767px) {
        body.h22-park-open.hd-map-page {--hd-header:60px}
        body.h22-park-open #masthead #my-sticky-header .elementor-widget-opal-site-logo img {
            width:44px!important;height:44px!important
        }
        body.h22-park-open.hd-ready .harmat-local-ai-launch[data-hap-ready="1"] {
            right:84px!important
        }
    }
    </style>
    <div id="h22-park" class="lakaspark-app-container" data-language-protect translate="no" data-base="<?php echo esc_url(content_url($bundle)); ?>">
        <noscript><a href="/virtualis-lakasvalaszto/?classic=1">Virtuális lakásválasztó</a> · <a href="/lakaskereso/">Lakáskereső</a></noscript>
    </div>
    <script id="h22-park-loader" data-no-optimize="1">
    (function () {
        'use strict';
        const host = document.getElementById('h22-park');
        if (!host || host.querySelector('iframe')) return;
        const root = document.documentElement;
        const base = new URL(host.dataset.base, location.origin);
        const classicPath = '/virtualis-lakasvalaszto/?classic=1';
        const classic = () => location.replace(classicPath);
        if (base.origin !== location.origin) return classic();
        const frame = document.createElement('iframe');
        const params = new URLSearchParams(location.search);
        const building = params.get('building') || '';
        const url = new URL('index.html', base);
        if (/^A[1-4]$/.test(building)) url.searchParams.set('building', building);
        let lang = root.dataset.harmatLanguage;
        if (!lang) {
            try { lang = sessionStorage.getItem('harmat.public.language.v1'); } catch (_) {}
        }
        if (location.hash === '#zh' || location.hash === '#hu') lang = location.hash === '#zh' ? 'zh-Hans' : 'hu';
        const requested = lang === 'zh-Hans' ? 'zh-Hans' : 'hu';
        url.hash = requested === 'hu' ? 'hu' : 'zh';
        frame.id = 'h22-park-frame';
        frame.allowFullscreen = true;
        frame.title = requested === 'hu' ? 'Virtuális lakásválasztó' : '三维选房';
        const changeOuter = value => {
            const control = document.querySelector('#harmat-internal-language [data-hil-language="' + value + '"]');
            if (control && control.getAttribute('aria-pressed') !== 'true') control.click();
        };
        // One language control in the page header; the tour keeps its own in full screen.
        function sync() {
            const inner = frame.contentDocument;
            const zh = (root.dataset.harmatLanguage || requested) === 'zh-Hans';
            const title = zh ? '三维选房' : 'Virtuális lakásválasztó';
            if (frame.title !== title) frame.title = title;
            const toggle = inner && inner.getElementById('lang');
            if (toggle && toggle.textContent && inner.documentElement.lang.startsWith('zh') !== zh) toggle.click();
        }
        let slowLoad;
        const alternative = document.createElement('a');
        alternative.className = 'h22-park-alternative';
        alternative.href = classicPath;
        // The fast layer and the live renderer share the same frame and controls.
        frame.addEventListener('h22:map', () => { host.dataset.arrival = 'true'; }, {once:true});
        frame.addEventListener('load', () => {
            const doc = frame.contentDocument;
            if (!doc || !doc.getElementById('lang')) return classic();
            const pending = doc.getElementById('pending');
            if (!pending) return classic();
            // Reveal only the completed scene, or the real error/list fallback.
            const reveal = () => {
                if (!pending.hidden && !pending.classList.contains('failed')) return;
                scene.disconnect();
                clearTimeout(slowLoad);
                alternative.remove();
                delete host.dataset.arrival;
                host.removeAttribute('aria-busy');
            };
            const scene = new MutationObserver(reveal);
            scene.observe(pending, {attributes:true, attributeFilter:['hidden','class']});
            reveal();
            const style = doc.createElement('style');
            style.textContent = 'html:not(:fullscreen) #lang{display:none}';
            doc.head.appendChild(style);
            // Keep the tab's existing language and consent-controlled campaign session.
            doc.addEventListener('click', event => {
                const link = event.target.closest('a[href]');
                if (link && link.origin === location.origin && /^\/property\/a[1-4]-(f|[1-4])-l[0-9]+\/$/.test(link.pathname)) {
                    link.target = '_top';
                }
            }, true);
            doc.getElementById('lang').addEventListener('click', event => {
                if (!event.isTrusted) return;
                changeOuter(doc.documentElement.lang.startsWith('zh') ? 'zh-Hans' : 'hu');
            });
            const ready = new MutationObserver(() => {
                if (doc.getElementById('lang').textContent) { ready.disconnect(); sync(); }
            });
            if (doc.getElementById('lang').textContent) sync();
            else ready.observe(doc.getElementById('lang'), {childList:true});
        });
        function mount() {
            document.body.classList.add('h22-park-open');
            const header = document.querySelector('#masthead.site-header');
            const intro = document.querySelector('.harmat-virtual-static-intro');
            if (header) header.after(host);
            root.classList.remove('h22-entering');
            function fit() {
                const top = header ? header.offsetHeight : 0;
                const bar = document.getElementById('wpadminbar');
                const height = Math.max(300, window.innerHeight - top - (bar ? bar.offsetHeight : 0)) + 'px';
                if (host.style.height !== height) host.style.height = height;
            }
            fit();
            if (header && window.ResizeObserver) new ResizeObserver(fit).observe(header);
            window.addEventListener('resize', fit);
            if (intro) {
                host.after(intro);
                for (const link of intro.querySelectorAll('nav a')) {
                    const m = link.pathname.match(/^\/virtualis-lakasvalaszto-(a[1-4])-epulet\/$/);
                    if (m) link.href = '/virtualis-lakasvalaszto/?building=' + m[1].toUpperCase();
                }
            }
            changeOuter(requested);
            let current = root.dataset.harmatLanguage;
            new MutationObserver(() => {
                if (current === root.dataset.harmatLanguage) return;
                current = root.dataset.harmatLanguage;
                if (location.hash === '#zh' || location.hash === '#hu') {
                    history.replaceState(history.state, '', current === 'zh-Hans' ? '#zh' : '#hu');
                }
                sync();
            }).observe(root, {attributes:true, attributeFilter:['data-harmat-language']});
            host.setAttribute('aria-busy', 'true');
            slowLoad = setTimeout(() => {
                alternative.textContent = (root.dataset.harmatLanguage || requested) === 'zh-Hans'
                    ? '打开经典选房' : 'Klasszikus lakásválasztó';
                host.append(alternative);
            }, 12000);
            frame.src = url.href;
            host.append(frame);
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mount, 0), {once:true});
        else mount();
    })();
    </script>
    <?php
    return ob_get_clean();
}, 10, 3);
