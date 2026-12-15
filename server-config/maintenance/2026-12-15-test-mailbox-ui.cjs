'use strict';
// Render fixture HTML from the local or deployed PHP, including the actual CRM stylesheet and JS.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const live=process.argv.includes('--from-stdin');
const snapshots=path.resolve(__dirname,'../../outputs/2026-12-15-mailbox-ui',live?'post-release':'pre-release');
const forms=JSON.parse(live?fs.readFileSync(0,'utf8'):execFileSync(process.env.MAIL_TEST_PHP||'php',
    [__filename.replace(/cjs$/,'php')],{maxBuffer:8000000,encoding:'utf8'}));
async function run(){
    fs.mkdirSync(snapshots,{recursive:true});
    const browser=await chromium.launch({executablePath:process.platform==='win32'?
        path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'):undefined});
    const faults=[],requests=[];
    try{
        for(const [width,height] of [[1440,940],[1280,800],[390,844],[320,720]]) {
            const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
            page.setDefaultTimeout(4000);
            page.on('pageerror',err=>faults.push(err.message));
            page.on('dialog',dlg=>dlg.dismiss());
            await page.route('**/*',route=>{
                const url=new URL(route.request().url());
                if(url.origin==='https://fonts.googleapis.com' && url.pathname==='/css2'
                    && route.request().resourceType()==='stylesheet' && forms.css.includes(url.href)){
                    return route.fulfill({contentType:'text/css',body:''});
                }
                if (url.origin!=='https://mailbox.example.test' || route.request().method()!=='GET'|| !url.searchParams.has('fixture')) {
                    requests.push(route.request().method());return route.abort();
                }
                const id=url.searchParams.get('fixture');
                const lang=id.split('-')[1];
                const html='<!doctype html><html lang="'+lang+'"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
                  +'<style>'+forms.css+'</style><body class="harmat-sales-portal-body" data-sales-lang="'+lang+'"><main class="harmat-sales-portal-shell">'
                  +forms[id]+'<script>'+forms.js+'</script></main></body></html>';
                return route.fulfill({contentType:'text/html; charset=UTF-8',body:html});
            });
            const loc=s=>page.locator(s);
            const click=s=>loc(s).click();
            const style=async(id)=>{
                const overflow=await page.evaluate(()=>{
                    const bad=[];
                    if (document.documentElement.scrollWidth>innerWidth+1)bad.push('document');
                    for(const q of ['.hmb-panel','.hmb-rail','.hmb-search-area','.hmb-bar','.hmb-reader','.hmb-compose',
                        '.hmb-format-row','.hmb-compose-actions','.hmb-files','.hmb-palette','.hmb-filters']) {
                        const el=document.querySelector(q);
                        if(el?.getClientRects().length && el.scrollWidth>el.clientWidth+1)bad.push([q,el.clientWidth,el.scrollWidth]);
                    }
                    return bad;
                });
                assert.deepEqual(overflow,[],id+' '+width+' '+JSON.stringify(overflow));
                if (width===1440 || width===390) await page.screenshot({path:path.join(snapshots,id+'-'+width+'.png')});
            };
            for(const lang of ['zh','hu'])for(const account of ['sales','julia']){
                const name=account+'-'+lang;
                const view=scene=>page.goto('https://mailbox.example.test/sales/?fixture='+name+'-'+scene);
                await view('list');
                assert.equal(await loc('.hmb-bar h2').textContent(),lang==='zh'?'收件箱':'Beérkezett');
                assert.equal(await loc('.hmb-row').count(),12);
                await style(name+'-list');
                await click('[data-hmb-open]');
                await style(name+'-search');
                await click('[data-hmb-close]');
                if(account==='julia'){
                    assert.equal(await loc('.hmb-compose-button,.hmb-compose,.hmb-reply,[type=file],.hmb-rich').count(),0);
                    assert.ok(await loc('.hmb-badge').isVisible());
                }else{
                    await click('.hmb-compose-button');
                    assert.equal(await loc('.hmb-divider').isVisible(),width>970);
                    await click('[data-hmb-format]');
                    await loc('.ql-editor').fill('Ár és időpont / 户型');
                    await page.keyboard.press('Control+a');
                    await loc('select[data-font]').selectOption('georgia');
                    await loc('select[data-size]').selectOption('20');
                    await click('[data-hmb-color]');
                    await click('button[data-color="#176d62"]');
                    await page.keyboard.press('ArrowRight');
                    const styles=JSON.parse(await loc('[name=mail_styles]').inputValue());
                    assert.equal(styles[0].attributes.size,'20');
                    assert.equal(styles[0].attributes.color,'#176d62');
                    await loc('.ql-editor').evaluate(el=>{
                        const files=new DataTransfer();
                        files.items.add(new File(['%PDF-1.4\n%%EOF'],'Sample.pdf',{type:'application/pdf'}));
                        for(const type of ['dragenter','dragover','drop','drop'])
                            el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:files}));
                    });
                    assert.equal(await loc('.hmb-files li').count(),1);
                    await style(name+'-compose');
                    if(width>970) {
                        await loc('.hmb-divider').press('ArrowRight');
                        await click('[data-hmb-float]');
                        await click('[data-hmb-dock]');
                        assert.equal(await loc('.hmb-divider').getAttribute('aria-valuenow'),'45');
                        await loc('.hmb-divider').press('Enter');
                    }
                    await click('[data-hmb-min]');
                    await click('[data-hmb-restore]');
                    assert.deepEqual(JSON.parse(await loc('[name=mail_styles]').inputValue()),styles);
                    assert.equal(await loc('.hmb-files li').count(),1);
                    await loc('.hmb-compose').evaluate(form=>{form.reset();form.hidden=true});
                }
                await view('reader');
                assert.ok(await loc('[data-mail-original]').isVisible());
                assert.equal(await loc('[data-mail-attachments] a').count(),2);
                assert.equal(await loc('.hmb-divider').isVisible(),width>970);
                assert.equal(await loc('.hmb-reply').count(),account==='sales'?1:0);
                assert.equal(await loc('.hmb-list').isVisible(),width>970);
                await style(name+'-read');
                if(account==='sales'){
                    await view('reply');
                    assert.ok(await loc('.ql-editor').isVisible());
                    assert.ok(!await loc('[name=mail_to]').isEditable());
                    await style(name+'-reply');
                }
                console.log('PASS',width,name);
            }
            await page.close();
            assert.deepEqual(requests,[]);
        }
        assert.deepEqual(faults,[]);
        assert.deepEqual(requests,[]);
        console.log('PASS: isolated desktop/mobile rendering. No external requests or mail transmission.');
    }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
