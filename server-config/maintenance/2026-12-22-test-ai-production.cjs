'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const live=process.argv.includes('--from-stdin');
const forms=JSON.parse(live?fs.readFileSync(0,'utf8'):execFileSync(process.env.MAIL_TEST_PHP||'php',
    [path.join(__dirname,'2026-12-15-test-mailbox-ui.php'),'--mail-ai'],{maxBuffer:8000000,encoding:'utf8'}));
const output=path.resolve(__dirname,'../../outputs/2026-12-22-crm-android-v1.1.3',live?'deployed':'local');
const synthetic=JSON.parse(fs.readFileSync(path.join(output,'../synthetic.json'),'utf8'));
async function main(){
    fs.mkdirSync(output,{recursive:true});
    const browser=await chromium.launch({executablePath:process.platform==='win32'?
        path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'):undefined});
    let checks=0;
    const errors=[];
    try {
        for(const [width,height] of [[1440,940],[390,844],[320,720]]) {
            const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
            page.setDefaultTimeout(4000);
            page.on('pageerror',e=>errors.push(e.message));
            page.on('dialog',d=>d.accept());
            let routeId,lang,box,scope,answer,loads;
            await page.route('**/*',route=>{
                const r=route.request(), url=new URL(r.url());
                if (url.origin==='https://fonts.googleapis.com' && r.resourceType()==='stylesheet')
                    return route.fulfill({contentType:'text/css',body:''});
                if (r.method()!=='GET'||url.origin!=='https://mailbox.example.test'||url.pathname!=='/sales/') {
                    errors.push(r.method()+' '+url.origin);return route.abort();
                }
                if(url.searchParams.get('fixture')===routeId) {
                    const html='<!doctype html><html lang="'+lang+'"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
                        +'<style>'+forms.css+'</style><body class="harmat-sales-portal-body" data-sales-lang="'+lang+'"><main class="harmat-sales-portal-shell">'
                        +forms[routeId]+'<script>'+forms.js+'</script></main></body></html>';
                    return route.fulfill({contentType:'text/html; charset=UTF-8',body:html});
                }
                const ticket=r.headers()['x-harmat-mail-ai']||'';
                if (!/^[a-f0-9]{64}\.[a-z0-9]{10}$/.test(ticket)||url.href.includes(ticket)
                    ||!forms[routeId].includes('data-ai-ticket="'+ticket+'"')||r.postData()
                    ||url.searchParams.get('mail_ai')!==lang||url.searchParams.get('account')!==box
                    ||url.searchParams.get('folder')!=='inbox'||url.searchParams.get('view')!=='mailbox'
                    || !url.searchParams.has(box==='sales'?'mail_uid':'mail_ref')) {
                    errors.push('Wrong request '+scope); return route.abort();
                }
                loads++;
                return route.fulfill({json:answer});
            });
            for(box of ['sales','julia']) for(lang of ['zh','hu']) for (const scene of box==='sales'?['reader','reply']:['reader']) {
                routeId=box+'-'+lang+'-'+scene; scope=routeId+'-'+width; loads=0;
                answer=lang==='zh'?(box==='sales'?synthetic.reschedule:synthetic.storage):
                    {...synthetic.plans,draft:box==='sales'?'您好，我们会与施工方核实。':'unexpected'};
                const loc=s=>page.locator(s);
                await page.goto('https://mailbox.example.test/sales/?fixture='+routeId);
                await loc('[data-ai-result]').waitFor();
                assert.equal(loads,1);
                assert.equal(await loc('[data-ai-text]').textContent(),answer.translation);
                assert.ok((await loc('[data-ai-summary]').textContent()).includes(answer.summary));
                assert.equal(await loc('article [data-mail-original]').count(),1);
                assert.equal(await loc('[data-ai-response]').count(),box==='sales'?1:0);
                if (box==='sales') {
                    if (scene==='reader') await loc('[data-ai-response] summary').click();
                    assert.equal(await loc('[data-ai-draft]').textContent(),answer.draft);
                    if (scene==='reply') {
                        assert.ok(await loc('.hmb-compose [data-ai-insert]').isVisible());
                        if(width!==320) await page.screenshot({path:path.join(output,scope+'.png')});
                        await loc('[data-ai-insert]').click();
                        const input=loc('.hmb-reader form textarea[name=mail_body]');
                        assert.equal((await input.inputValue()).trim(),answer.draft.trim());
                        assert.equal(await loc('input[name=mail_to]').inputValue(),'reply@example.test');
                        const retained=await page.evaluate(()=>{
                            const form=document.querySelector('.hmb-reader form');
                            return !form.hmbSuggest('Do not overwrite');
                        });
                        assert.ok(retained);
                        assert.equal((await input.inputValue()).trim(),answer.draft.trim());
                        assert.ok(await loc('.hmb-compose').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
                    }
                } else assert.equal(await loc('form.hmb-compose,[data-ai-draft],[data-ai-insert]').count(),0);
                assert.deepEqual(await page.evaluate(()=>['html','.hmb-panel','.hmb-reader','.hmai']
                    .filter(q=>{const el=document.querySelector(q);return el.scrollWidth>el.clientWidth+1;})),[],scope);
                if (scene==='reader' && width!==320) await page.screenshot({path:path.join(output,scope+'.png')});
                checks++;
            }
            routeId='sales-zh-reader';lang='zh';box='sales';loads=0;
            answer={state:'numbers'};
            await page.goto('https://mailbox.example.test/sales/?fixture='+routeId);
            await page.locator('[data-ai-retry]').waitFor();
            assert.ok(await page.locator('[data-mail-original]').isVisible());
            assert.ok(!await page.locator('[data-ai-result]').isVisible());
            answer={state:'ok',translation:'<img onerror=alert(1)>',summary:'Test',draft:'<a href="/">Test</a>'};
            await page.locator('[data-ai-retry]').click();
            await page.locator('[data-ai-result]').waitFor();
            assert.equal(await page.locator('.hmai img,.hmai a').count(),0);
            assert.equal(loads,2);
            await page.close();
        }
        assert.deepEqual(errors,[]);
        console.log('PASS '+checks+' HU/ZH inbox/reader/reply cases, retries, drafts, scope and no send.');
    } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
