// Read-only smoke test. Run with Node and Playwright against the public site.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const site = 'https://harmat22.hu';
const path = '/property/a1-1-l2/';

async function verify(browser, width) {
  const mobile = width < 600;
  const ctx = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 900 },
    isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block'
  });
  try {
    let navigations = 0;
    await ctx.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      if (req.method() !== 'GET' || url.origin !== site || url.searchParams.has('action')) return route.abort();
      if (req.resourceType() === 'document') {
        if (++navigations !== 1 || url.pathname !== path || url.search) return route.abort();
      } else if (!/^\/(wp-content|wp-includes)\//.test(url.pathname) ||
        /analytics|gtag|telemetry|\.mp4$/i.test(url.pathname)) return route.abort();
      return route.continue();
    });
    const page = await ctx.newPage();
    const l = s => page.locator(s);
    await page.goto(site + path, {waitUntil:'domcontentloaded'});
    const consent = l('#hm-cookie-consent [data-hm-cookie-necessary]');
    if (await consent.isVisible()) await consent.click();
    await l('.hl-tools .hl-choice input').check();
    const pair = l('#hm-lakas-related-source article[data-card]').first();
    const other = await pair.getAttribute('data-query');
    const price = await pair.getAttribute('data-price');
    await pair.locator('.hl-choice input').check();
    const open = l('.hl-tools .hl-view');
    for (const lang of ['hu','zh-Hans']) {
      if (await l('html').getAttribute('lang') !== lang) await l('[data-hil-language="'+lang+'"]').first().click();
      await page.waitForFunction(x => document.documentElement.lang === x, lang);
      // Playwright may still need to scroll the button into view before the click.
      const start = open.evaluate(el => new Promise(resolve => {
        el.addEventListener('click', () => resolve(scrollY), {once:true, capture:true});
      }));
      await open.click();
      const y = await start;
      await l('.hl-sheet[open]').waitFor({timeout:3000});
      assert.equal(page.url(), site + path);
      assert.equal(navigations, 1);
      assert.equal(await l('.hl-sheet a').last().innerText(), other.toUpperCase());
      if (price) assert.equal((await l('.hl-sheet .hl-price strong').nth(1).innerText()).replace(/\D/g,''),price);
      assert.equal(await l('.hl-foot .hl-view').innerText(),lang === 'hu' ? 'Vissza a lakáshoz' : '返回房源详情');
      await l('.hl-foot .hl-view').click();
      await l('.hl-sheet').waitFor({state:'hidden'});
      assert(Math.abs(await page.evaluate(() => scrollY)-y) < 3, 'Page moved after comparison');
      console.log(width,lang,'OK');
    }
  } finally { await ctx.close(); }
}

(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try { for (const width of [390,1440]) await verify(browser,width); }
  finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
