// Read-only December release checks. No analytics, form submissions or off-site requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(__dirname,'../../outputs/2026-12-12-search-release');
const live=process.argv.includes('--live'), mode=live?'live':'stage';
const site='https://harmat22.hu',search='/lakaskereso/';
const prices={'a1-1-l2':[60228000,1050000,70995750,1237722],'a1-2-l2':[60228000,1050000,72143400,1257730],'a1-f-l2':[70696831,1347890,77940450,1485995]};
const records=[];
const digits=s=>Number(s.replace(/[^0-9]/g,''));
const clean=s=>s.replace(/\s+/g,' ').trim();
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function exercise(browser,width){
 const mobile=width<600;
 const ctx=await browser.newContext({viewport:{width,height:mobile?844:1024},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',timezoneId:'Europe/Budapest'});
 const page=await ctx.newPage();
 page.setDefaultTimeout(9000);
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e.message).slice(0,120)));
 await ctx.route('**/*',route=>{
   const r=route.request(),u=new URL(r.url());
   if(r.method()!=='GET'||u.origin!==site||u.searchParams.has('action'))return route.abort();
   if(r.resourceType()==='document'){
     if(u.search||![search,'/property/a1-1-l2/','/property/a1-2-l2/','/property/a1-f-l2/','/','/virtualis-lakasvalaszto/','/virtualis-lakasvalaszto-elso-utem/','/virtualis-lakasvalaszto-a1-epulet/','/elerhetosegeink/'].includes(u.pathname))return route.abort();
     if(!live && u.pathname===search)return route.fulfill({contentType:'text/html; charset=utf-8',path:path.join(out,'stage.html')});
     return route.continue();
   }
   if(!/^\/(wp-content|wp-includes)\//.test(u.pathname)||r.resourceType()==='media'||/analytics|gtag|telemetry|\.mp4$/i.test(u.pathname))return route.abort();
   return route.continue();
 });
 const l=s=>page.locator(s);
 const f=n=>l('[data-filter='+n+']');
 const card=c=>l('article[data-query="'+c+'"]');
 const visible='.hm-lakas-grid [data-card]:not(.is-hidden):not(.hm-smart-hidden)';
 async function go(url){
    const res=await page.goto(site+url,{waitUntil:'domcontentloaded',timeout:33000});
    assert.equal(res.status(),200);
    const cookie=l('#hm-cookie-consent [data-hm-cookie-necessary]');
    if(await cookie.isVisible())await cookie.click();
    assert.equal(await l('#h22-offer-form').count(),1,url+' form');
    await l('#harmat-internal-language').waitFor();
 }
 async function language(lang){
    if(await l('html').getAttribute('lang')!==lang)await l('[data-hil-language="'+lang+'"]').first().click();
    await page.waitForFunction(value=>document.documentElement.lang===value,lang);
    await pause(500);
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
    assert.ok(overflow<=1,page.url()+' horizontal overflow '+overflow);
 }
 async function results(){
    await pause(480);
    return l(visible).evaluateAll(els=>els.map(e=>e.dataset.query));
 }
 try{
 await go(search);
 await l('[data-offers-only]').waitFor();
 assert.equal(await l('article[data-card]').count(),124);
 assert.equal(await l('.hm-sale-price').count(),3);
 const all=await l('article[data-card]').evaluateAll(els=>els.map(e=>({...e.dataset})));
 for(const lang of ['hu','zh-Hans']){
    const zh=lang==='zh-Hans';
    await language(lang);
    const toolbar=clean(await l('.hm-offer-tools').innerText());
    assert.match(toolbar,zh?/只看圣诞特惠.*2026 年 12 月 31 日.*提交询价不等于认购/:/Csak a karácsonyi ajánlatok.*2026. december 31-ig.*nem foglalás/);
    await l('[data-reset]').click();
    await l('button[data-status=current]').click();
    await f('budgetMax').fill('70');
    const expected=all.filter(a=>a.status==='current'&&a.priceHidden==='0'&&+a.price>0&&+a.price<=70000000).map(a=>a.query);
    const available=await results();
    assert.deepEqual(available.slice().sort(),expected.sort());
    await l('[data-offers-only]').check();
    const two=['a1-1-l2','a1-2-l2'];
    assert.deepEqual((await results()).sort(),two);
    await f('floor').selectOption('2');
    assert.deepEqual(await results(),['a1-2-l2']);
    await f('floor').selectOption('1');
    assert.deepEqual(await results(),['a1-1-l2']);
    await f('floor').selectOption('');
    await f('budgetMax').fill('60.227999');
    assert.deepEqual(await results(),[]);
    await f('budgetMax').fill('60.228');
    assert.deepEqual((await results()).sort(),two);
    await f('budgetMax').fill('');
    for(const dir of ['asc','desc']){
      await f('sort').selectOption('price-'+dir);
      const ids=await results();
      assert.equal(ids.length,3);
      assert.deepEqual(ids.map(c=>prices[c][0]),dir==='asc'?[60228000,60228000,70696831]:[70696831,60228000,60228000]);
    }
    await f('sort').selectOption('price-asc');
    await pause(530);
    for(const [code,expectedPrices] of Object.entries(prices)){
      const c=card(code);
      assert(await c.isVisible(),code+' visible');
      assert(!await c.locator('.hm-lakas-price').isVisible());
      const block=c.locator('.hm-sale-price');
      const amounts=await block.locator('strong,:scope > span,s').allTextContents();
      assert.deepEqual(amounts.map(v=>digits(v.split('Ft')[0])),expectedPrices);
      assert.match(await block.innerText(),zh?/圣诞特惠含税总价/:/Karácsonyi bruttó vételár/);
      assert.equal(await c.locator('.hm-sale-caption').innerText(),zh?'效果图':'Látványterv');
      const floor=code.split('-')[1];
      assert.equal(await c.locator('.hm-offer-floor').innerText(),zh?(floor==='f'?'地面层':'地面以上第 '+floor+' 层'):(floor==='f'?'Földszint':floor+'. emelet'));
      assert(await c.evaluate(el=>el.querySelector('.hm-lakas-badge').getBoundingClientRect().right<el.querySelector('.hm-lakas-status').getBoundingClientRect().left));
      const photo=c.locator('.hm-lakas-media img').last();
      const imageUrl=await photo.getAttribute('data-src')||await photo.getAttribute('src');
      assert.ok(imageUrl.includes('Harmat22_latvany-'+({'a1-1-l2':12,'a1-2-l2':14,'a1-f-l2':13})[code]+'-1024x576.jpg'));
      const txt=clean(await c.innerText());
      if(zh)assert.match(txt,/一室一厅.*销售计价面积.*室内面积/);
      else assert(!/\p{Script=Han}/u.test(txt));
      const links=await c.locator('a').evaluateAll(as=>as.map(a=>a.href));
      assert.equal(links[2],site+'/property/'+code+'/#opal-contactform-popup');
      const over=await c.evaluate(el=>[el,...el.querySelectorAll('.hm-sale-price,.hm-sale-price s,.hm-lakas-actions a')].some(n=>n.scrollWidth>n.clientWidth+1));
      assert(!over,code+' overflow');
    }
    for (const code of ['a1-f-l2','a1-2-l2','a1-1-l2']) {
       await card(code).locator('.hm-lakas-media').scrollIntoViewIfNeeded();
       await pause(250);
    }
    await pause(650);
    await page.evaluate(s=>window.scrollBy(0,document.querySelector(s).getBoundingClientRect().top-105),mobile?'[data-query="a1-1-l2"]':'.hm-offer-tools');
    await pause(400);
    const img=card(two[0]).locator('.hm-lakas-media img').last();
    await page.waitForFunction(()=>[...document.querySelectorAll('.hm-sale-caption')].every(c=>{const a=c.parentNode.querySelector('img');return a&&a.complete&&a.naturalWidth>210}),{},{timeout:9000});
    assert(await img.isVisible());
    await page.screenshot({path:path.join(out,mode+'-'+width+'-'+lang+'.png'),animations:'disabled'});
    await l('.hm-lakas-toolbar').screenshot({path:path.join(out,mode+'-'+width+'-'+lang+'-filters.png'),animations:'disabled',style:'#harmat-internal-language,#hm-cookie-settings-button,header{visibility:hidden!important}'});
    await l('[data-reset]').click();
    await f('sqmMax').evaluate(el=>{el.value='1100000';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
    assert.deepEqual((await results()).filter(c=>prices[c]).sort(),two);
    await l('[data-reset]').click();
    await f('query').fill('A1-1-L2');
    await f('query').blur();
    assert.deepEqual(await results(),['a1-1-l2']);
    await l('[data-reset]').click();
    assert.equal((await results()).length,124);
    assert(!await l('[data-offers-only]').isChecked());
    records.push({width,lang,route:search,available70:available.length});
    console.log(mode,width,lang,'filters PASS',available.length);
 }
 await language('hu');
 assert.doesNotMatch(await l('.hm-offer-tools').innerText(),/\p{Script=Han}/u);
 if(!process.argv.includes('--short')){
    for(const route of ['/','/property/a1-1-l2/','/property/a1-2-l2/','/property/a1-f-l2/','/virtualis-lakasvalaszto/','/virtualis-lakasvalaszto-elso-utem/','/virtualis-lakasvalaszto-a1-epulet/','/elerhetosegeink/']){
      await go(route);
      for(const lang of ['hu','zh-Hans']){
        await language(lang);
        assert.equal(await l('.hm-offer-tools').count(),0);
        if(route==='/'||route.startsWith('/property/')){
          const text=clean(await l(route==='/'?'#harmat-christmas-offer':'#harmat-christmas-detail').innerText());
          assert(text.includes(route.includes('a1-f-')?'70 696 831 Ft':'60 228 000 Ft'));
          assert.match(text,lang==='hu'?/december 31/:/12月31日/);
        }
        records.push({route,width,lang});
      }
      if(route==='/property/a1-1-l2/'){
        await l('.harmat-property-hero-actions a').filter({hasText:'索取报价'}).first().click();
        const form=l('#h22-offer-form');
        await form.waitFor({state:'visible'});
        assert.equal(await form.locator('input[type=email]').first().inputValue(),'');
        const close=l('button.mfp-close:visible, #opal-contactform-popup button[aria-label="Close"]:visible').first();
        if(await close.count())await close.click();else await page.keyboard.press('Escape');
        await form.waitFor({state:'hidden'});
      }
      console.log(mode,width,route,'both languages PASS');
    }
 }
 }catch(err){
    await page.screenshot({path:path.join(out,mode+'-issue-'+width+'.png'),timeout:6000}).catch(()=>{});
    console.log('Failure',page.url(),errors.slice(0,2),err.message.slice(0,360));
    throw err;
 }finally{await ctx.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
   for(const width of [1440,390])await exercise(browser,width);
   fs.writeFileSync(path.join(out,mode+(process.argv.includes('--short')?'-short':'')+'.json'),JSON.stringify(records,null,2));
 }finally{await browser.close()}
})().catch(err=>{console.error(err.stack.slice(0,620));process.exitCode=1});
