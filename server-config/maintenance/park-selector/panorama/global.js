// Only on the public pages selected by the WordPress hook. Leave the
// Elementor menu trigger, sales contact, language and offer controls intact.
(()=>{
 const start=()=>{
   const head=document.querySelector('#masthead #my-sticky-header:not(.elementor-sticky__spacer)');
   const row=head?.querySelector('.headerrow > .e-con-inner');
   const find=key=>row?.querySelector(':scope > .elementor-element-'+key);
   if(!row||!find('58842f8')||!find('298657c')||!find('fba2323')||row.hasAttribute('data-h22-nav'))return;
   const source=row.querySelector(':scope > .hd-nav');
   const home=row.querySelector(':scope > .hhf-shortcuts');
   const menu=source||document.createElement('nav');
   menu.setAttribute('data-language-protect','');menu.setAttribute('translate','no');
   const destinations=[
     ['/','Kezdőlap','首页'],['/lakaskereso/','Lakáskereső','按预算选房'],
     ['/virtualis-lakasvalaszto/','Virtuális lakásválasztó','虚拟选房'],
     ['/epitesi-naplo/','Építési napló','施工进展'],['/harmat-lakopark-kornyeke/','Környék','周边配套']
   ];
   const links=destinations.map(([href])=>{
     const a=[...menu.children].find(el=>el.getAttribute('href')===href)||document.createElement('a');
     if(!a.parentElement){a.href=href;menu.append(a)}
     if(location.pathname===href||href==='/virtualis-lakasvalaszto/'&&location.pathname.startsWith('/virtualis-lakasvalaszto-'))a.setAttribute('aria-current','page');
     return a;
   });
   if(!source)find('298657c').after(menu);
   menu.classList.add('h22-links');
   // The existing home-only anchors keep their language and expiry handlers.
   let summary;
   if(home){
     const details=document.createElement('details');
     details.className='h22-shortcuts';
     summary=document.createElement('summary');
     details.append(summary,home);links[1].after(details);
     const close=()=>{details.open=false};
     home.addEventListener('click',close);
     document.addEventListener('pointerdown',e=>{if(details.open&&!details.contains(e.target))close()});
     document.addEventListener('keydown',e=>{if(details.open&&e.key==='Escape'){close();summary.focus()}});
     details.addEventListener('focusout',e=>{if(!details.contains(e.relatedTarget))close()});
   }
   const root=document.documentElement;
   const offer=head.querySelector('a[href^="#opal-contactform-popup"] .elementor-button-text');
   if(offer)offer.setAttribute('data-language-protect','');
   let previous;
   function localize(){
     const zh=(root.dataset.harmatLanguage||root.lang).startsWith('zh');
     if(previous===zh)return;
     previous=zh;
     if(offer)offer.textContent=zh?'获取报价':'Ajánlatkérés';
     menu.setAttribute('aria-label',zh?'主导航':'Főmenü');
     links.forEach((a,i)=>{
       const text=destinations[i][zh?2:1];if(a.textContent!==text)a.textContent=text;
     });
     if(summary){
       summary.title=zh?'精选户型与优惠':'Kiemelt lakások és ajánlatok';
       summary.setAttribute('aria-label',summary.title);
     }
   }
   localize();
   new MutationObserver(localize).observe(root,{attributes:true,attributeFilter:['lang','data-harmat-language']});
   row.dataset.h22Nav='1';
   document.body.classList.add('h22-common');
   const bar=document.querySelector('#wpadminbar');
   if(bar){
     const fit=()=>document.body.style.setProperty('--h22-bar',Math.max(0,bar.getBoundingClientRect().bottom)+'px');
     fit();window.addEventListener('resize',fit,{passive:true});
     window.addEventListener('scroll',fit,{passive:true});
   }
   // The language controller anchors its floating switch to the live menu icon.
   requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(start,0),{once:true});
 else setTimeout(start,0);
})();
