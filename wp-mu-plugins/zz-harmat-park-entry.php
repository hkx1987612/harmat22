<?php
/**
 * Plugin Name: Harmat | 3D park entrance
 * Description: Replaces only the Start scene on the public virtual selector, not the original viewer or building pages.
 */
defined('ABSPATH') || exit;

add_filter('pre_do_shortcode_tag', static function ($previous, $tag, $atts) {
    if ($previous !== false || $tag !== 'lakaspark_360' || !is_array($atts)
        || strtolower((string) ($atts['scene'] ?? '')) !== 'start'
        || is_admin() || !is_page(8244) || is_preview() || is_feed() || is_embed()
        || !in_array($_SERVER['REQUEST_METHOD'] ?? '', array('GET', 'HEAD'), true)
        || trim((string) wp_parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH), '/') !== 'virtualis-lakasvalaszto'
        || isset($_GET['hm_home_embed']) || isset($_GET['elementor-preview'])
        || isset($_GET['classic'])) {
        return $previous;
    }

    $bundle = '/uploads/harmat-3d-60782e3f08dc/';
    foreach (array('tour.html', 'tour.js', 'index.html', 'entry.css', 'app.js', 'wire.js', 'park-2d6a24aeb650.bin',
                   'detailed-59e4da5083cd.bin', 'plans-3a71922f92a3.bin') as $asset) {
        if (!is_readable(WP_CONTENT_DIR . $bundle . $asset)) {
            return $previous;
        }
    }

    ob_start();
    ?>
    <style id="h22-park-style">
    #h22-park {width:100%;max-width:none;padding:0;margin:0;border:0;position:relative;background:#eef3ed;height:calc(100vh - var(--hd-header,84px));height:calc(100dvh - var(--hd-header,84px));min-height:300px}
    body.admin-bar #h22-park {height:calc(100dvh - var(--hd-header,84px) - var(--wp-admin--admin-bar--height,32px))}
    #h22-park > .hd-map-head {display:none}
    #h22-park-frame {display:block;position:absolute;inset:0;border:0;margin:0;padding:0;width:100%;max-width:none;height:100%!important;max-height:none!important}
    #h22-park + .harmat-virtual-static-intro {max-width:1450px;margin:0 auto;padding:20px 3%;box-sizing:border-box}
    body.h22-park-open.hd-ready .harmat-local-ai-launch[data-hap-ready="1"] {
        position:fixed!important;left:auto!important;margin:0!important;
        top:calc(20px + var(--wp-admin--admin-bar--height,0px))!important;bottom:auto!important;
        right:max(16px,calc((100% - 1450px)/2 + 18px))!important;
        width:44px!important;height:44px;min-height:44px;gap:0;padding:0;font-size:0;box-shadow:none
    }
    body.h22-park-open .harmat-local-ai-launch[data-hap-ready="1"] > :not(.harmat-local-ai-avatar) {display:none}
    @media(max-width:767px) {
        body.h22-park-open.hd-ready .harmat-local-ai-launch[data-hap-ready="1"] {
            top:calc(15px + var(--wp-admin--admin-bar--height,0px))!important;right:84px!important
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
        const classic = () => location.replace('/virtualis-lakasvalaszto/?classic=1');
        if (base.origin !== location.origin) return classic();
        const frame = document.createElement('iframe');
        const params = new URLSearchParams(location.search);
        const building = params.get('building') || '';
        const url = new URL('index.html', base);
        if (/^A[1-4]$/.test(building)) {
            url.pathname = base.pathname + 'index.html';
            url.searchParams.set('building', building);
        }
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
        frame.addEventListener('load', () => {
            const doc = frame.contentDocument;
            if (!doc || !doc.getElementById('lang')) return classic();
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
