'use strict';
// Run with MAIL_TEST_WP pointing to a test WordPress tree containing PHPMailer and PclZip.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { chromium } = require('playwright');
const Zip = require('jszip');

const root = path.resolve(__dirname, '../..');
const out = path.join(root,'outputs','2026-12-15-mailbox-send');
const wp = process.env.MAIL_TEST_WP || path.join(out,'wp');
const png = {name:'图片-Éva.png',mimeType:'image/png',buffer:Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')};
const pdf = {name:'A1-户型图.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n')};
const fake = {...pdf,buffer:Buffer.from('not a PDF')};
const base = 'http://127.0.0.1:18764';

async function office(ext,body,macro=false) {
    const zip = new Zip();
    for (const name of ['[Content_Types].xml','_rels/.rels',body]) zip.file(name,'<fixture/>');
    if (macro) zip.file('word/vbaProject.bin','fixture');
    return {name:'Árlista.'+ext,mimeType:'application/octet-stream',buffer:await zip.generateAsync({type:'nodebuffer'})};
}

async function check(browser) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    let receipt;
    await page.route('**/*', async route => {
        if (new URL(route.request().url()).origin!==base) return route.abort();
        if (route.request().method()!=='POST') return route.continue();
        const response=await route.fetch();
        receipt=await response.json();
        return route.fulfill({response});
    });
    const form = page.locator('.hmb-compose');
    const field = form.locator('input[name="mail_files[]"]');
    const send = form.locator('button[type=submit]');
    const remove = form.locator('.hmb-files button');
    const message = form.locator('[role=alert]');
    const submit = async () => {
        receipt=undefined;
        const reply = page.waitForResponse(r => r.request().method()==='POST',{timeout:5000});
        await send.click();
        await reply;
        return receipt;
    };
    const doc = await office('docx','word/document.xml');
    const xls = await office('xlsx','xl/workbook.xml');
    const ppt = await office('pptx','ppt/presentation.xml');
    const macro = await office('docx','word/document.xml',true);
    for (const lang of ['zh','hu']) for (const reply of [false,true]) {
        await page.goto(base+'/sales/?lang='+lang+(reply?'&reply=1':''));
        assert.equal(await field.getAttribute('aria-label'),lang==='zh'?'添加附件':'Fájl csatolása');
        if (!reply) await form.locator('[name=mail_to]').fill('demo@example.test');
        else assert.ok(await form.locator('[name=mail_to]').isEditable()===false);
        await form.locator('[name=mail_subject]').fill('Harmat árlista');
        await form.locator('.ql-editor').fill('模拟邮件 / Próba');
        const rich=reply || lang==='zh';
        if(rich){
            await page.keyboard.press('Control+a');
            await form.locator('[data-hmb-format]').click();
            await form.locator('[data-font]').selectOption('georgia');
            await form.locator('select[data-size]').selectOption('20');
            await form.locator('[data-hmb-bold]').click();
            await form.locator('[data-hmb-color]').click();
            await form.locator('button[data-color="#176d62"]').click();
        }
        if (lang==='zh' || reply) {
            await form.locator(".ql-editor").evaluate((element,files)=>{
                const transfer = new DataTransfer();
                for (const f of files) transfer.items.add(new File([new Uint8Array(f.bytes)],f.name,{type:f.mimeType,lastModified:1001}));
                for (const type of ['dragenter','dragover','drop','drop']) {
                    if (element.dispatchEvent(new DragEvent(type,{dataTransfer:transfer,bubbles:true,cancelable:true})))
                        throw new Error('Editor did not accept '+type);
                }
            },[png,pdf].map(({name,mimeType,buffer})=>({name,mimeType,bytes:[...buffer]})));
            assert.equal(await remove.count(),2);
            assert.ok(await form.locator('.hmb-drop').isHidden());
            assert.equal(await form.locator("textarea").inputValue(),'模拟邮件 / Próba');
        } else {
            await form.locator('.hmb-photo input').setInputFiles([png]);
            await field.setInputFiles([pdf]);
        }
        await field.setInputFiles([doc,xls,ppt]);
        assert.equal(await remove.count(),5);
        await page.waitForFunction(()=>document.querySelector('.hmb-files img')?.naturalWidth===1);
        for (const width of [1440,820,720,390,320]) {
            await page.setViewportSize({width,height:900});
            assert.ok(await form.evaluate(f=>document.documentElement.scrollWidth<=innerWidth &&
                f.scrollWidth<=f.clientWidth+1 && Array.from(f.querySelectorAll('button,.hmb-attach')).every(el=>{
                    const r=el.getBoundingClientRect();
                    return !el.getClientRects().length || (r.x>=0 && r.right<=innerWidth+1 && r.height>=32);
                })),lang+' '+width+' '+reply);
            if ([1440,390].includes(width) && !reply) await form.screenshot({path:path.join(out,'compose-'+lang+'-'+width+'.png')});
        }
        await remove.last().click();
        await field.setInputFiles({...pdf,name:'bad.exe'});
        assert.ok(await send.isDisabled() && await message.isVisible());
        await remove.last().click();
        await field.setInputFiles({...fake,name:'fake.pdf'});
        const blocked = await submit();
        assert.equal(blocked.status,'upload_type');
        assert.equal(blocked.claims,0);
        await message.waitFor({state:'visible'});
        assert.equal(await form.locator('textarea').inputValue(),'模拟邮件 / Próba');
        await remove.last().click();
        await field.setInputFiles(ppt);
        const sent=await submit();
        assert.equal(sent.status,'sent',JSON.stringify(sent));
        assert.deepEqual(sent.files,[png,pdf,doc,xls,ppt].map(f=>f.name));
        assert.equal(sent.parts,5);
        assert.equal(sent.thread,reply);
        assert.equal(sent.claims,1);
        assert.equal(sent.to,reply?'reply@example.test':'demo@example.test');
        assert.equal(sent.formatted,rich);
        assert.equal(sent.text,'模拟邮件 / Próba');
        if(rich){
            for(const value of ['font-family:Georgia','color:#176d62','font-size:20px','font-weight:bold','模拟邮件 / Próba'])
                assert.ok(sent.html.includes(value),value);
        }
        await page.waitForURL('**/?mail_result=sent');
    }
    await page.goto(base+'/sales/');
    const values=await form.evaluate(f=>Object.fromEntries(new FormData(f)));
    const post=async(files,expect,fields={})=>{
        const body=new FormData();
        for (const [k,v] of Object.entries({...values,mail_to:'demo@example.test',mail_subject:'Test',mail_body:'Test',...fields})) {
            if (k!=='mail_files[]') body.append(k,v);
        }
        for (const f of files) body.append('mail_files[]',new Blob([f.buffer],{type:f.mimeType}),f.name);
        const reply=await (await fetch(base+'/sales/',{method:'POST',body})).json();
        assert.equal(reply.status,expect,JSON.stringify(reply));
        assert.equal(reply.claims,expect==='sent'?1:0);
    };
    await post([],'sent');
    await post([],'sent',{mail_styles:JSON.stringify([{insert:'Test',attributes:{color:'#bb3333'}}])});
    await post([],'invalid',{mail_styles:JSON.stringify([{insert:'other text',attributes:{bold:true}}])});
    await post([],'invalid',{mail_styles:JSON.stringify([{insert:'Test',attributes:{font:'unrecognized'}}])});
    await post([],'invalid',{mail_styles:JSON.stringify([{insert:'Test',attributes:{color:'custom string'}}])});
    await post([],'invalid',{mail_styles:JSON.stringify([{insert:'Test',attributes:{size:'900'}}])});
    await post([],'invalid',{mail_styles:JSON.stringify([{insert:'Test',attributes:{link:'not supported'}}])});
    await post([],'invalid',{mail_styles:'invalid'});
    await post([png],'sent');
    await post([pdf,png],'denied',{mail_nonce:'invalid'});
    await post([pdf,png],'invalid',{mail_reply:'7'});
    await post([pdf],'upload_error',{mail_file_count:'2'});
    await post([],'upload_error',{mail_file_count:'1'});
    await post([png,fake],'upload_type');
    await post([macro],'upload_type');
    await post([{...xls,name:'fake.docx'}],'upload_type');
    await post([{...png,name:'photo.svg'}],'upload_type');
    await post([{...png,name:'photo.jpg'}],'upload_type');
    await post([{...png,name:'file.php.png'}],'upload_type');
    await post([{...png,buffer:Buffer.alloc(0)}],'upload_error');
    await post(Array(6).fill(png),'upload_limit');
    await post([{...pdf,buffer:Buffer.alloc(8*1024*1024+1)}],'upload_limit');
    const large={...pdf,buffer:Buffer.concat([pdf.buffer,Buffer.alloc(6*1024*1024)])};
    await post([large,large],'upload_limit');
    for (const [query,status] of [['staff=1',403],['account=julia',405]]) {
        assert.equal((await fetch(base+'/sales/?'+query,{method:'POST'})).status,status);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: ZH/HU compose and reply, 5 widths, mixed multipart MIME, retry, limits, nonce and permissions. No SMTP.');
}

async function run() {
    assert.ok(fs.existsSync(path.join(wp,'wp-includes/PHPMailer/PHPMailer.php')));
    const php=process.env.MAIL_TEST_PHP || execFileSync('php',['-r','echo PHP_BINARY;'],
        {shell:process.platform==='win32',encoding:'utf8'}).trim();
    const args=process.platform==='win32'?['-d','extension_dir='+path.join(path.dirname(php),'ext'),'-d','extension=fileinfo','-d','extension=mbstring']:[];
    const server=spawn(php,[...args,'-d','upload_max_filesize=16M','-d','post_max_size=24M','-d','display_errors=0',
        '-S',new URL(base).host,path.join(__dirname,'2026-12-15-test-mailbox-send.php')],
        {env:{...process.env,MAIL_TEST_WP:wp},windowsHide:true});
    let browser;
    try {
        const [start]=await once(server.stderr,'data');
        assert.match(start.toString(),/Development Server.*started/);
        server.stderr.on('data',data=>{if (/PHP (Fatal|Warning|Parse)/.test(data)) console.error(data.toString());});
        browser=await chromium.launch({headless:true,executablePath:process.platform==='win32'?
            path.join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'):undefined});
        await check(browser);
    } finally { server.kill(); await browser?.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
