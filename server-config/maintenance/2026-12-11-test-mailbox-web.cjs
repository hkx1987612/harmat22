'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const script = path.join(__dirname, '2026-12-11-test-mailbox-web.php');
const fixture = mode => execFileSync('php', [script, mode], {encoding:'utf8', shell:process.platform==='win32'});
const synthetic = 'https://mailbox.example.test/sales/';

async function check() {
    console.log(fixture('test').trim());
    const chrome = path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe');
    const browser = await chromium.launch({executablePath:chrome, headless:true});
    const context = await browser.newContext();
    const page = await context.newPage();
    const failures = [];
    let indexCalls = [];
    page.on('pageerror', error => failures.push(error.message));
    await context.addInitScript(() => {
        globalThis.Translator = {create: async () => ({translate: async () => '模拟译文', destroy() {}})};
    });
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        assert.equal(url.origin, new URL(synthetic).origin);
        assert.equal(route.request().method(), 'GET');
        const account = url.searchParams.get('account') === 'julia' ? 'julia' : 'sales';
        const lang = url.searchParams.get('sales_lang') === 'hu' ? 'hu' : 'zh';
        if (url.searchParams.has('mail_index')) {
            indexCalls.push(account);
            assert.deepEqual([...url.searchParams.keys()].filter(k => /sender|subject|query|start|end/.test(k)), []);
            return route.fulfill({contentType:'application/json',body:fixture('index-'+account)});
        }
        return route.fulfill({contentType:'text/html; charset=UTF-8',body:fixture(account+'-'+lang)});
    });
    try {
        for (const [account, lang] of [['sales','zh'],['sales','hu'],['julia','zh'],['julia','hu']]) {
            await page.setViewportSize({width:1440,height:900});
            await page.goto(synthetic+'?view=mailbox&account='+account+'&sales_lang='+lang);
            const list = page.locator('.hmb-row');
            assert.equal(await list.count(),2);
            await page.locator('.hmb-search input').fill('kiss');
            await page.locator('.hmb-search input').press('Enter');
            await page.waitForFunction(() => document.querySelectorAll('.hmb-row').length===1);
            assert.match(await list.first().textContent(),/Harmat alaprajz/);
            const currentLink = new URL(await list.first().locator('a').getAttribute('href'));
            assert.equal(currentLink.searchParams.has('mail_ref'),account==='julia');
            if (account==='julia') assert.equal(currentLink.searchParams.get('mail_page'),'2');
            await page.locator('[data-hmb-open]').click();
            await page.locator('[name=sender]').fill('Kiss');
            await page.locator('[name=start]').fill('2026-12-11');
            await page.locator('[name=end]').fill('2026-12-10');
            await page.locator('#hmb-filters button[type=submit]').click();
            assert.ok(await page.locator('[data-hmb-date-error]').isVisible());
            await page.locator('[name=end]').fill('2026-12-11');
            await page.locator('#hmb-filters button[type=submit]').click();
            assert.ok(await page.locator('#hmb-filters').isHidden());
            await page.locator('[data-mail-translate]').click();
            await page.locator('[data-mail-result]').waitFor({state:'visible'});
            assert.equal(await page.locator('[data-mail-result]').textContent(),'模拟译文');
            await page.locator('[data-mail-toggle]').click();
            assert.equal(await page.locator('[data-mail-original]').textContent(),'Ez egy próbaüzenet.');
            assert.equal(await page.locator('[data-mail-attachments] a').count(),2);
            assert.equal(await page.locator('.hmb-compose-button').count(),account==='sales'?1:0);
            await page.locator('[data-hmb-clear]').click();
            assert.equal(await list.count(),2);
            for (const width of [1440,820,720,390,320]) {
                await page.setViewportSize({width,height:900});
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
                const fontSize = locator => locator.evaluate(el => getComputedStyle(el).fontSize);
                assert.equal(await fontSize(page.locator('[data-mail-original]')),width<=720?'17px':'18px');
                assert.equal(await fontSize(page.locator('[data-mail-result]')),width<=720?'17px':'18px');
                assert.equal(await fontSize(page.locator('.hmb-reader h3')),width<=720?'21px':'25px');
                assert.equal(await fontSize(list.first().locator('a')),'16px');
                const bounds = await page.locator('.hmb-list, .hmb-reader').evaluateAll(nodes =>
                    nodes.map(node => node.getBoundingClientRect().toJSON()));
                const [inbox, reader] = bounds;
                assert.ok(width<=970 ? inbox.width===0 && reader.width>0 : inbox.width>0 && inbox.right<=reader.left);
                await page.locator('[data-hmb-open]').click();
                assert.ok(await page.locator('#hmb-filters').isVisible());
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
                await page.locator('[data-hmb-close]').click();
            }
            await page.locator('.hmb-search input').fill('kiss');
            await page.locator('.hmb-search input').press('Enter');
            await list.first().waitFor({state:'visible', timeout:3000});
            assert.equal(await list.count(),1);
            assert.ok(await page.locator('.hmb-reader').isHidden());
            await page.locator('[data-hmb-clear]').click();
        }
        assert.deepEqual(indexCalls,['sales','sales','julia','julia']);
        assert.deepEqual(failures,[]);
        console.log('PASS: Chrome search, account isolation, translation toggle, attachment controls and width checks');
    } finally { await browser.close(); }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
