const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.USERPROFILE,
    '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));

const origin = 'https://harmat22.hu';
const redub = process.argv.includes('--redub');
const technical = redub || process.argv.includes('--technical');
const short = process.argv.includes('--short');
const clip = origin + '/wp-content/uploads/2026/10/construction-updates/' +
    (redub ? '2026-12-14-harmat-home-structure-51s-hu-v3' :
        technical ? '2026-12-05-harmat-home-structure-51s-hu' :
        short ? '2026-11-27-harmat-home-42s-hu' : '2026-11-27-harmat-epitkezes-hu');

async function check(browser, width) {
    const page = await browser.newPage({ viewport: { width, height: 900 },
        isMobile: width < 600, hasTouch: width < 600, serviceWorkers: 'block' });
    const requests = [], responses = [];
    await page.route('**/*', route => {
        const req = route.request();
        return ['GET', 'HEAD'].includes(req.method()) && new URL(req.url()).origin === origin
            ? route.continue() : route.abort();
    });
    page.on('request', req => { if (req.url() === clip + '.mp4') requests.push(req); });
    page.on('response', res => { if (res.url() === clip + '.mp4') responses.push(res.status()); });
    try {
        const res = await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
        assert.equal(res.status(), 200);
        const cookie = page.locator('#hm-cookie-consent [data-hm-cookie-necessary]');
        if (await cookie.isVisible()) await cookie.click();
        const hero = page.locator('#hhf-hero-video');
        assert.equal(await hero.getAttribute('data-src'), origin + '/wp-content/uploads/harmat-video/harmat-home-1080p-v2.mp4');
        assert.equal(await hero.evaluate(v => v.loop), true);
        const section = page.locator('#hhf-epitesi-naplo');
        const player = section.locator('[data-hcu-player]');
        assert.equal(await player.count(), 1);
        assert.equal(await player.getAttribute('data-hcu-video'), clip + '.mp4');
        assert.equal(await player.getAttribute('data-hcu-poster'), clip + '.jpg');
        await player.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => {
            const poster = document.querySelector('#hhf-epitesi-naplo [data-hcu-player] img');
            return poster?.complete && poster.naturalWidth > 0;
        }, undefined, { timeout: 15000 });
        const dimensions = await player.locator('img').evaluate(async img => {
            await img.decode();
            return [img.naturalWidth, img.naturalHeight];
        });
        assert.deepEqual(dimensions, technical ? [1920, 1080] : short ? [760, 428] : [1280, 720]);
        assert.equal(await section.locator('video').count(), 0);
        assert.equal(requests.length, 0, 'Construction video fetched before choosing play');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await player.locator('button[data-hcu-play]').click();
        await page.waitForFunction(() => document.querySelector('#hhf-epitesi-naplo video')?.currentTime > 0.2,
            {}, { timeout: 30000 });
        const media = await player.locator('video').evaluate(v => ({ w: v.videoWidth, h: v.videoHeight,
            duration: v.duration, controls: v.controls, inline: v.playsInline, muted: v.muted,
            fit: getComputedStyle(v).objectFit }));
        assert.ok(Math.abs(media.duration - (technical ? 50.7 : short ? 42 : 168.9)) < 0.1);
        delete media.duration;
        assert.deepEqual(media, { w: 3840, h: 2160, controls: true, inline: true, muted: true, fit: 'contain' });
        assert.ok(responses.includes(206), 'No ranged MP4 response');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        console.log(JSON.stringify({ width, lazy: true, video: '3840x2160', playback: true, overflow: false }));
    } finally {
        await page.close();
    }
}

(async () => {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
        for (const width of [1440, 390]) await check(browser, width);
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
