// December campaign: isolated modal and history checks. No external traffic or submissions.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../../outputs/2026-12-13-offer-summary');
const site='https://harmat22.hu',search='/lakaskereso/';
const live=process.argv.includes('--live'),mode=live?'live':'stage';
const fixture=live?null:JSON.parse(fs.readFileSync(path.join(dir,'stage.json')));
const prices={'a1-1-l2':[70995750,60228000],'a1-2-l2':[72143400,60228000],'a1-f-l2':[77940450,70696831]};
const routes=[search,'/',...Object.keys(prices).map(c=>'/property/'+c+'/'),'/property/a1-2-l5/',
  '/virtualis-lakasvalaszto/','/virtualis-lakasvalaszto-elso-utem/','/virtualis-lakasvalaszto-a1-epulet/','/elerhetosegeink/'];
const digits=s=>Number(s.replace(/\D/g,''));
function staged(body,pathname){
  if(pathname===search) body=body.replace(/(<script [^>]*id="harmat-lakas-redesign-js-after"[^>]*>)[\s\S]*?<\/script>/,(_,start)=>start+fixture.finder+'</script>');
  // Keep the entire production form and its hidden values intact.
  for(const re of [/<style id="harmat-unified-offer-modal-css">[\s\S]*?<\/style>/,
    /<div class="h22-offer-summary"[\s\S]*?(?=<form class="h22-offer-form")/,
    /<script id="harmat-unified-offer-modal-js">[\s\S]*?<\/script>/]){
    assert.ok(re.test(body)&&re.test(fixture.modal),'Missing modal fragment');
    body=body.replace(re,()=>fixture.modal.match(re)[0]);
  }
  return body;
}
async function exercise(browser,width){
  const mobile=width<600,ctx=await browser.newContext({viewport:{width,height:mobile?844:980},isMobile:mobile,
    hasTouch:mobile,timezoneId:'Europe/Budapest',serviceWorkers:'block'});
  const p=await ctx.newPage(),l=s=>p.locator(s),wait=ms=>p.waitForTimeout(ms);
  const checked=[],errors=[];
  p.setDefaultTimeout(9500);
  p.on('pageerror',e=>{if(/setSummary|refreshOfferExpiry|restoreOfferFilters|rememberOfferFilters/.test(e.stack))errors.push(e.message)});
  await ctx.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url());
    if(req.method()!=='GET'||u.origin!==site||u.searchParams.has('action'))return r.abort();
    if(req.resourceType()==='document'){
      if(u.search||!routes.includes(u.pathname))return r.abort();
      if(live)return r.continue();
      const res=await r.fetch({maxRedirects:0});
      return r.fulfill({response:res,body:staged(await res.text(),u.pathname)});
    }
    if(!/^\/(wp-content|wp-includes)\//.test(u.pathname)||/analytics|gtag|telemetry|\.mp4$/i.test(u.pathname)||req.resourceType()==='media')return r.abort();
    return r.continue();
  });
  async function go(url){
    const resp=await p.goto(site+url,{waitUntil:'domcontentloaded',timeout:33000});
    assert.equal(resp.status(),200);
    await l('#harmat-internal-language').waitFor();
    const cookie=l('#hm-cookie-consent [data-hm-cookie-necessary]');
    if(await cookie.isVisible())await cookie.click();
    assert.equal(await l('#h22-offer-form').count(),1);
    await wait(350);
  }
  async function language(lang){
    if(await l('html').getAttribute('lang')!==lang)await l('[data-hil-language="'+lang+'"]').first().click();
    await p.waitForFunction(x=>document.documentElement.lang===x,lang);
    await wait(480);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow');
  }
  const offer=l('.h22-special'),summary=l('[data-h22-summary]'),apartment=l('[data-h22-apartment]');
  async function verify(code,lang){
    await offer.waitFor({state:'visible'});
    await wait(310);
    const text=await summary.innerText();
    assert(text.includes(code.toUpperCase()),text);
    assert.deepEqual((await offer.locator('del,strong').allTextContents()).map(digits),prices[code]);
    assert.equal(digits(await l('[name="selected-price"]').first().inputValue()),prices[code][0]);
    assert.match(text,lang==='hu'?/Eredeti bruttó vételár.*Karácsonyi bruttó vételár.*december 31/is:/原含税总价.*圣诞特惠含税总价.*12 月 31/s);
    if(lang==='hu')assert(!/\p{Script=Han}/u.test(text),text);
    else assert(!/bruttó|szoba/.test(text),text);
    assert(await summary.evaluate(el=>[el,...el.querySelectorAll('div,del,strong')].every(n=>n.scrollWidth<=n.clientWidth+1)),'summary overflow');
  }
  const visible='.hm-lakas-grid [data-card]:not(.is-hidden):not(.hm-smart-hidden)';
  const card=l('[data-query="a1-1-l2"]');
  const list=async()=>assert.deepEqual((await l(visible).evaluateAll(els=>els.map(e=>e.dataset.query))).sort(),['a1-1-l2','a1-2-l2']);
  const close=async()=>{await l('[data-h22-offer-close]').click();await offer.waitFor({state:'hidden'})};
  try{
    await go(search);
    for(const lang of ['hu','zh-Hans']){
      await language(lang);
      await l('[data-reset]').click();
      await l('button[data-status=current]').click();
      await l('[data-filter=budgetMax]').fill('70');
      await l('[data-filter=sort]').selectOption('price-asc');
      await l('[data-offers-only]').check();
      await wait(520);
      await list();
      await card.locator('a[href*="#opal-contactform-popup"]').click();
      await verify('a1-1-l2',lang);
      for(const c of ['a1-2-l2','a1-f-l2']){
        await apartment.selectOption(c.toUpperCase());
        await verify(c,lang);
      }
      await apartment.selectOption('A1-1-L6');
      assert(!await offer.isVisible());
      assert((await summary.innerText()).includes('A1-1-L6'));
      await apartment.selectOption('A1-1-L2');
      await l('[data-h22-floor]').selectOption('2');
      assert(!await summary.isVisible());
      await close();
      await card.locator('.hm-lakas-actions a').first().click();
      await p.waitForURL(site+'/property/a1-1-l2/');
      await wait(600);
      await p.goBack({waitUntil:'domcontentloaded',timeout:30000});
      await wait(1150);
      console.log(width,lang,'back',await l('[data-offers-only]').isChecked(),await l(visible).count());
      assert(await l('[data-offers-only]').isChecked());
      assert.equal(await l('[data-filter=budgetMax]').inputValue(),'70');
      assert.equal(await l('[data-filter=sort]').inputValue(),'price-asc');
      assert(await l('button[data-status=current].is-active').count());
      await list();
      await l('[data-reset]').click();
      await wait(400);
      assert(!await l('[data-offers-only]').isChecked());
      assert.equal(await l(visible).count(),124);
      checked.push(search+lang);
    }
    for(const url of routes.slice(1)){
      await go(url);
      const code=url.split('/')[2];
      for(const lang of ['hu','zh-Hans']){
        await language(lang);
        assert.equal(await l('#hm-cookie-settings-button').count(),1);
        assert(await l('#h22-offer-form a[href*="adatvedelmi"]').count());
        if(prices[code]){
          await l('.harmat-property-hero-actions a').first().click();
          await verify(code,lang);
          if(code!=='a1-f-l2')await p.screenshot({path:path.join(dir,[mode,code,width,lang].join('-')+'.png'),animations:'disabled'});
          if(code==='a1-f-l2'&&lang==='zh-Hans'){
            await p.clock.setFixedTime(new Date('2027-01-01T00:00:00+01:00'));
            await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
            assert(!await offer.isVisible());
            assert.equal(digits((await summary.innerText()).split('|').pop()),prices[code][0]);
          }
          await close();
        }
        checked.push(url+lang);
      }
      console.log(width,'ok',url);
    }
    assert.deepEqual(errors,[]);
    return checked;
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const results=[];
    for(const w of [390,1440])results.push(await exercise(browser,w));
    fs.writeFileSync(path.join(dir,mode+'-checks.json'),JSON.stringify(results));
    console.log(mode,results.flat().length,'checks passed');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
