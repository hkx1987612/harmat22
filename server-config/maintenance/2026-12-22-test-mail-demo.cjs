'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');

const live = process.argv.includes('--from-stdin');
const output = path.join(__dirname, '../../outputs/2026-12-22-mail-demo', live ? 'deployed' : 'local');
const forms = JSON.parse(live ? fs.readFileSync(0,'utf8') : execFileSync(
    process.env.MAIL_TEST_PHP || 'php', [path.join(__dirname,'2026-12-15-test-mailbox-ui.php')],
    {encoding:'utf8', maxBuffer:8000000}));

async function test() {
    fs.mkdirSync(output, {recursive:true});
    const browser = await chromium.launch({executablePath:process.platform === 'win32' ?
        path.join(process.env.ProgramFiles, 'Google','Chrome','Application','chrome.exe') : undefined});
    const faults = [];
    let opens = 0;
    try {
        for (const [width, height] of [[1440,940],[390,844],[320,720]]) {
            const page = await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
            page.setDefaultTimeout(3500);
            page.on('pageerror',err => faults.push(err.message));
            await page.route('**/*',route => {
                const req = route.request(), url = new URL(req.url());
                if (url.origin === 'https://fonts.googleapis.com' && req.resourceType() === 'stylesheet')
                    return route.fulfill({contentType:'text/css',body:''});
                const id = url.searchParams.get('fixture');
                if (req.method() !== 'GET' || url.origin !== 'https://mailbox.example.test' || !forms[id]) {
                    faults.push(req.method()+' '+url.origin); return route.abort();
                }
                const lang = id.split('-')[1];
                const html = '<!doctype html><html lang="'+lang+'"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
                    +'<style>'+forms.css+'</style><body class="harmat-sales-portal-body" data-sales-lang="'+lang+'"><main class="harmat-sales-portal-shell">'
                    +forms[id]+'<script>'+forms.js+'</script></main></body></html>';
                return route.fulfill({contentType:'text/html; charset=UTF-8',body:html});
            });
            for (const box of ['sales','julia']) for (const lang of ['zh','hu']) {
                const name = box+'-'+lang+'-list', sales = box === 'sales';
                const key = name+'-'+width;
                await page.goto('https://mailbox.example.test/sales/?fixture='+name);
                const start = page.locator('.hmb-rail .hma-start'), dialog = page.locator('#hma-lab');
                const count = sales ? 5 : 2;
                assert.equal(await start.innerText(),lang==='zh'?'AI 模拟来信':'AI-mintalevelek');
                assert.equal(await page.locator('.hmb-row').count(),12);
                assert.equal(await dialog.isVisible(),false);
                assert.equal(await dialog.getAttribute('data-hma-box'),box);
                assert.equal(await dialog.locator('form,a,[type=submit],[type=file],img,iframe').count(),0);
                assert.equal(await dialog.locator('textarea').count(),sales?count:0);
                assert.equal(await dialog.locator('[data-draft-toggle]').count(),sales?count:0);
                if (width!==320) await page.screenshot({path:path.join(output,key+'.png')});
                await start.click();
                await dialog.waitFor();
                const select = dialog.locator('select');
                assert.equal(await select.locator('option').count(),count);
                for (let i=0;i<count;i++) {
                    if (i) await select.selectOption({index:i});
                    const item = dialog.locator('[data-hma-case]:visible');
                    assert.equal(await item.getAttribute('data-hma-case'),await select.inputValue());
                    assert.ok((await item.locator('.hma-summary span').textContent()).length>8);
                    const segments = await item.locator('[data-segment]').all();
                    assert.ok(segments.length>=2);
                    for (const part of segments) {
                        assert.match(await part.locator('[lang=zh-CN]').innerText(),/[\u4e00-\u9fff0-9]/);
                        assert.match(await part.locator('[lang=hu]').innerText(),/[a-zA-Z0-9]/);
                    }
                    if (i===0 && width!==320) await page.screenshot({path:path.join(output,key+'-open.png')});
                    if (sales) {
                        await item.locator('[data-draft-toggle]').click();
                        const editor = item.locator('textarea'), meaning = item.locator('[data-meaning]');
                        const original = await editor.inputValue();
                        assert.ok(original.length>60);
                        assert.ok(await meaning.isVisible());
                        await editor.fill('Próba');
                        assert.ok(!await meaning.isVisible());
                        await item.locator('[data-restore]').click();
                        assert.equal(await editor.inputValue(),original);
                        assert.ok(await meaning.isVisible());
                        await editor.fill('Próba');
                    }
                    const overflow = await page.evaluate(()=>['html','.hmb-panel','.hmb-rail','.hma-lab','.hma-body']
                        .filter(q=>{const el=document.querySelector(q); return el.scrollWidth > el.clientWidth + 1;}));
                    assert.deepEqual(overflow,[],key+' '+JSON.stringify(overflow));
                    opens++;
                }
                await dialog.locator('[data-dismiss]').click();
                await dialog.waitFor({state:'hidden'});
                await page.waitForFunction(()=>[...document.querySelectorAll('#hma-lab textarea')].every(e=>e.value===e.defaultValue));
                assert.equal(await page.locator('.hmb-row').count(),12);
                assert.equal(await page.locator('.hmb-compose:visible').count(),0);
            }
            await page.close();
        }
        assert.deepEqual(faults,[]);
        console.log('PASS '+opens+' sample reads, two languages, 1440/390/320, sales drafts, Julia read-only, no outbound requests');
    } finally { await browser.close(); }
}
test().catch(error=>{console.error(error);process.exitCode=1;});
