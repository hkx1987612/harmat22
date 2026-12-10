'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const {chromium} = require(path.join(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const live = process.argv.includes('--live');
const huDraft = process.argv.includes('--hu-draft');
const out = path.join(root, 'outputs/2026-12-10-zh-copy-release');
const backup = path.join(root, 'outputs/2026-12-10-zh-sales-copy-preview/backup');
const locale = path.join(root, 'wp-mu-plugins/harmat-internal-language');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const languageAssets = Object.fromEntries(['bootstrap.js', 'reviewed-copy.js'].map(file => [file, fs.readFileSync(path.join(locale, file), 'utf8').replace(/\r\n/g, '\n')]));
const offer = {prices: {'a1-f-l2': 77940450, 'a1-1-l2': 70995750, 'a1-2-l2': 72143400}, end: Date.parse('2026-12-31T23:00:00Z')};
const documents = new Map();
const paths = ['/', '/lakaskereso/', '/property/a1-f-l2/', '/property/a1-1-l2/', '/property/a1-2-l2/',
  '/property/a1-2-l5/', '/property/a1-1-l3/', '/epitesi-naplo/', '/harmat-lakopark/', '/virtualis-lakasvalaszto/', '/finanszirozas/', '/elerhetosegeink/'];
const tidy = s => s.replace(/\s+/gu, ' ').trim();

if (!live) {
  for (const [name, row] of Object.entries(JSON.parse(fs.readFileSync(path.join(backup, 'manifest.json'))).public)) {
    documents.set(row.route, fs.readFileSync(path.join(backup, 'pages', name + '.html'), 'utf8'));
  }
  for (const route of paths.filter(route => !documents.has(route))) {
    const name = hash('https://harmat22.hu' + route).slice(0, 16) + '.html';
    documents.set(route, fs.readFileSync(path.join(root, 'outputs/2026-12-10-chinese-copy-audit/raw', name), 'utf8'));
  }
}

function staged(data, route) {
  const config = /(<script[^>]+id="harmat-internal-language-config"[^>]*>)([^<]+)(<\/script>)/;
  const bootstrap = /<script[^>]+id="harmat-internal-language-boot-js"[^>]*>/;
  assert.ok(config.test(data) && bootstrap.test(data), route);
  if (huDraft) data = replayHungarianCopy(data, route);
  return data.replace(config, (_, a, json, b) => a + JSON.stringify({...JSON.parse(json), reviewedOffer: offer}) + b)
    .replace(bootstrap, opening => '<script src="https://harmat22.hu/wp-content/mu-plugins/harmat-internal-language/reviewed-copy.js"></script>' + opening);
}

function replayHungarianCopy(data, route) {
  if (!route.startsWith('/property/') && !['/lakaskereso/', '/epitesi-naplo/'].includes(route)) return data;
  const {JSDOM} = require(path.join(root, 'outputs/2026-10-17-chinese-switch/node_modules/jsdom'));
  const view = new JSDOM(data);
  try {
    const doc = view.window.document;
    const areas = {'Eladási terület': 'Értékesítési terület', 'Alapterület': 'Belső alapterület'};
    const rename = (nodes, words) => nodes.forEach(node => {
      const current = tidy(node.textContent);
      if (Object.hasOwn(words, current)) node.textContent = words[current];
    });
    if (route.startsWith('/property/')) {
      const grid = doc.querySelector('.harmat-property-hero-grid');
      const balcony = ['/property/a1-1-l2/', '/property/a1-2-l2/'].includes(route);
      rename(grid.querySelectorAll('dt'), balcony ? {...areas, 'Terasz / erkély': 'Erkély'} : areas);
      rename(doc.querySelectorAll('.harmat-property-room-total > span'), {'Értékesített alapterület': 'Értékesítési terület'});
      const overview = doc.querySelector('.harmat-search-summary p');
      const value = Number(tidy(doc.querySelector('[data-hco-price="original-total"] dd')?.textContent || '').replace(/[^0-9]/g, ''));
      if (overview && value) {
        const duplicate = ' Az aktuális vételár ' + value.toLocaleString('hu-HU').replace(/\s/gu, ' ') + ' Ft.';
        if (overview.textContent.endsWith(duplicate)) overview.textContent = overview.textContent.slice(0, -duplicate.length);
        if (balcony) overview.textContent = overview.textContent.replace('15,81 m²-es terasz / erkély kapcsolódik.', '15,81 m²-es erkély tartozik.');
      }
    } else if (route === '/lakaskereso/') {
      rename(doc.querySelectorAll('.hm-lakas-facts small'), areas);
      rename(doc.querySelectorAll('article[data-query="a1-1-l2"] .hm-lakas-facts small, article[data-query="a1-2-l2"] .hm-lakas-facts small'), {'Terasz / kert': 'Erkély'});
      rename(doc.querySelectorAll('.hm-lakas-range-field > span'), {'m² ár tartomány': 'Négyzetméterár (Ft/m²)'});
    } else {
      const old = 'Helyszíni felvételek a falak, pillérek és födémek építéséről, majd egy rövid körkép a bemutatóterem burkolatmintáiról és fürdőszobai kiállítási darabjairól.';
      const replacement = 'A videó a falak, pillérek és födémek építését mutatja be. A végén a bemutatóterem burkolatmintái és fürdőszobai mintadarabjai láthatók.';
      for (const node of doc.querySelectorAll('[data-hcu-hu]')) {
        if (node.getAttribute('data-hcu-hu') !== old) continue;
        node.setAttribute('data-hcu-hu', replacement);
        node.textContent = replacement;
      }
      const title = 'A megtámasztott munkatér kialakítása';
      for (const node of doc.querySelectorAll('main span, main figcaption')) {
        if (node.childElementCount === 0 && node.textContent.trim() === title) node.textContent = 'A munkagödör megtámasztása';
      }
    }
    return view.serialize();
  } finally { view.window.close(); }
}

async function switchTo(page, language) {
  const button = page.locator(`#harmat-internal-language [data-hil-language="${language}"]`);
  if (await page.locator('html').getAttribute('lang') !== language) await button.click({timeout: 10000});
  await page.waitForFunction(value => document.documentElement.lang === value, language);
}

async function health(page, route) {
  const res = await page.goto('https://harmat22.hu' + route, {waitUntil: 'domcontentloaded', timeout: 35000});
  assert.ok(res?.ok(), route + ' returned ' + res?.status());
  const necessary = page.locator('#hm-cookie-consent [data-hm-cookie-necessary]');
  if (await necessary.isVisible()) await necessary.click({timeout: 7000});
  await switchTo(page, 'zh-Hans');
  await page.waitForFunction(() => window.HarmatReviewedChineseCopy && document.documentElement.lang === 'zh-Hans');
  assert.equal(await page.locator('#h22-offer-form').count(), 1);
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), 'https://harmat22.hu' + route);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(over <= 1, `${route} has ${over}px document overflow`);
  if (route === '/') {
    const text = tidy(await page.locator('#harmat-christmas-offer').innerText());
    assert.match(text, /57\.36 ㎡销售计价面积/);
    assert.match(text, /2026年12月31日（含当日） 完成认购。提交询价不等于认购/);
    assert.match(text, /60 228 000 Ft/);
  } else if (route === '/lakaskereso/') {
    assert.equal(await page.locator('.hm-lakas-grid article[data-query]').count(), 124);
    const card = page.locator('article[data-query="a1-1-l2"]');
    assert.equal(await card.getAttribute('data-price'), '70995750');
    assert.equal(await card.locator('.hm-lakas-price small').textContent(), '原含税总价 · 圣诞特惠见详情');
    assert.match(await card.innerText(), /一室一厅/);
    if (huDraft) assert.match(tidy(await card.locator('.hm-lakas-facts').innerText()), /销售计价面积.*室内面积.*阳台面积/u);
    assert.equal(await page.locator('.hm-lakas-price small').filter({hasText: '圣诞特惠见详情'}).count(), 3);
    await page.locator('input[data-filter="query"]').fill('A1-1-L2');
    await card.waitFor({state: 'visible'});
    assert.equal(await card.getAttribute('data-price'), '70995750');
  } else if (/^\/property\/a1-(?:f|1|2)-l2\/$/.test(route)) {
    const text = tidy(await page.locator('#harmat-christmas-detail').innerText());
    assert.match(text, /原含税总价.*圣诞特惠含税总价/);
    assert.match(text, /2026年12月31日（含当日） 完成认购/);
    assert.match(text, /提交询价不等于认购/);
    assert.match(await page.locator('.harmat-property-hero-grid').innerText(), /一室一厅/);
    if (route === '/property/a1-1-l2/') {
      assert.match(text, /70 995 750 Ft.*60 228 000 Ft/);
      assert.doesNotMatch(await page.locator('.harmat-search-summary p').innerText(), /当前售价|70 995 750/);
    }
  } else if (route === '/epitesi-naplo/') {
    const text = tidy(await page.locator('body').innerText());
    for (const phrase of ['地下室支模施工', huDraft ? '基坑支护' : '基坑支护及作业面布置', '楼板支模、楼板钢筋施工和楼板混凝土浇筑', '基础底板钢筋施工已完成40%']) {
      assert.ok(text.includes(phrase), 'Journal missing: ' + phrase);
    }
    assert.doesNotMatch(text, /地下室层模板施工|设置支护作业空间/);
  } else if (route === '/finanszirozas/') {
    assert.match(await page.locator('body').innerText(), /付款与贷款/);
    assert.match(await page.locator('[data-harmat-public-payment-copy]').innerText(), /主体结构封顶/);
  } else if (route === '/virtualis-lakasvalaszto/') {
    assert.match(await page.locator('body').innerText(), /第一期：选择楼栋/);
  }
  return {route, overflow: over, pass: true};
}

async function checkHungarianCopy(page, route) {
  if (!huDraft || (!['/lakaskereso/', '/epitesi-naplo/'].includes(route) && !route.startsWith('/property/'))) return;
  await switchTo(page, 'hu');
  if (route === '/lakaskereso/') {
    const card = page.locator('article[data-query="a1-1-l2"]');
    assert.match(tidy(await card.locator('.hm-lakas-facts').innerText()), /Értékesítési terület.*Belső alapterület.*Erkély/iu);
    assert.equal(await page.locator('.hm-lakas-range-field > span').textContent(), 'Négyzetméterár (Ft/m²)');
  } else if (route === '/epitesi-naplo/') {
    const text = tidy(await page.locator('main').innerText());
    assert.match(text, /A munkagödör megtámasztása/u);
    assert.match(text, /fürdőszobai mintadarabjai/u);
    assert.doesNotMatch(text, /A megtámasztott munkatér kialakítása|fürdőszobai kiállítási darabjairól/u);
  } else {
    assert.match(await page.locator('.harmat-property-hero-grid').innerText(), /Belső alapterület/iu);
  }
  await switchTo(page, 'zh-Hans');
}

async function main() {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  const observations = [];
  try {
    for (const mobile of [false, true]) {
      const context = await browser.newContext({viewport: mobile ? {width: 390, height: 844} : {width: 1440, height: 1000},
        isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block'});
      await context.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        if (request.method() !== 'GET' || url.origin !== 'https://harmat22.hu') return route.abort();
        if (request.resourceType() === 'document') {
          if (!paths.includes(url.pathname) || url.search) return route.abort();
          if (!live) return route.fulfill({contentType: 'text/html; charset=utf-8', body: staged(documents.get(url.pathname), url.pathname)});
          return route.continue();
        }
        if (!url.pathname.startsWith('/wp-content/') || request.resourceType() === 'media' || /(?:analytics|gtag|telemetry|\.mp4$)/i.test(url.pathname)) return route.abort();
        const asset = url.pathname.match(/^\/wp-content\/mu-plugins\/harmat-internal-language\/([^/]+)$/);
        if (!live && asset && languageAssets[asset[1]]) return route.fulfill({contentType: 'application/javascript', body: languageAssets[asset[1]]});
        return route.continue();
      });
      const page = await context.newPage();
      try {
        for (const route of paths) {
          const result = await health(page, route);
          await checkHungarianCopy(page, route);
          observations.push({mobile, ...result});
          console.log(mobile ? '390px' : '1440px', route, 'PASS');
        }
        await health(page, '/property/a1-1-l2/');
        await switchTo(page, 'hu');
        const overview = page.locator('.harmat-search-summary p');
        const hungarian = await overview.innerText();
        if (huDraft) {
          assert.doesNotMatch(hungarian, /Az aktuális vételár|70 995 750 Ft/);
          assert.match(hungarian, /15,81 m²-es erkély tartozik/);
          assert.match(await page.locator('.harmat-property-hero-grid').innerText(), /Belső alapterület/iu);
        } else assert.match(hungarian, /Az aktuális vételár 70 995 750 Ft/);
        await switchTo(page, 'zh-Hans');
        assert.doesNotMatch(await overview.innerText(), /当前售价|70 995 750/);
        await page.locator('.harmat-property-hero-actions a').filter({hasText: '索取报价'}).first().click();
        const form = page.locator('#h22-offer-form');
        await form.waitFor({state: 'visible'});
        assert.equal(await form.locator('input[type=email]').first().inputValue(), '');
        const close = page.locator('button.mfp-close:visible, #opal-contactform-popup button[aria-label="Close"]:visible').first();
        if (await close.count()) await close.click(); else await page.keyboard.press('Escape');
        await form.waitFor({state: 'hidden'});
        if (live) {
          await page.locator('#harmat-christmas-detail').screenshot({path: path.join(out, mobile ? 'mobile-live-property.png' : 'desktop-live-property.png'), animations: 'disabled',
            style: '#harmat-internal-language,#hm-cookie-settings-button{visibility:hidden!important}'});
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
  fs.mkdirSync(out, {recursive: true});
  const receipt = huDraft ? (live ? 'hu-live-browser.json' : 'hu-local-browser.json') : (live ? 'live-browser.json' : 'local-browser.json');
  fs.writeFileSync(path.join(out, receipt), JSON.stringify(observations, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
