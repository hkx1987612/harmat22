// Public apartment discovery. Keep the existing map engine, filters, links and sales handlers.
(() => {
  'use strict';
  function start() {
    if (document.body.matches('.hd-ready,.harmat-virtual-home-embed')) return;
    document.body.classList.add('hd-ready');
    const one = (selector, root=document) => root.querySelector(selector);
    const all = (selector, root=document) => Array.from(root.querySelectorAll(selector));
    const make = (tag, cls) => {
      const node = document.createElement(tag);
      node.className = cls;
      node.setAttribute('data-language-protect','');
      if (tag === 'button') node.type = 'button';
      return node;
    };
    const app=one('.lakaspark-app-container');
    // On the map, use the site's switch, not a browser translator's change to <html lang>.
    const hu = () => app ? document.documentElement.dataset.harmatLanguage!=='zh-Hans'
      : !document.documentElement.lang.startsWith('zh');
    const copy = (a,b) => hu() ? a : b;
    const translations = [];
    function label(node,a,b) {
      translations.push(()=>{node.textContent=copy(a,b);});
      return node;
    }
    function localize() { translations.forEach(fn=>fn()); }
    const source = one('#hd-stock');
    let stock = {};
    if (source) {
      try { stock = JSON.parse(source.textContent) || {}; } catch (_) { /* Keep native cards. */ }
    }
    const header = one('#my-sticky-header:not(.elementor-sticky__spacer) .headerrow > .e-con-inner');
    if (header?.children.length===3 && !one('.hd-nav',header)) {
      const nav = make('nav','hd-nav');
      if (app) nav.setAttribute('translate','no');
      for (const [path, a, b] of [
        ['/','Kezdőlap','首页'], ['/lakaskereso/','Lakáskereső','按预算选房'],
        ['/virtualis-lakasvalaszto/','Virtuális lakásválasztó','虚拟选房'],
        ['/epitesi-naplo/','Építési napló','施工进展'],
        ['/harmat-lakopark-kornyeke/','Környék','周边配套']
      ]) {
        const link=label(make('a',''),a,b);
        link.href=path;
        if (location.pathname===path || (app && path==='/virtualis-lakasvalaszto/')) link.setAttribute('aria-current','page');
        nav.append(link);
      }
      header.children[1].after(nav);
      header.classList.add('hd-nav-ready');
      document.body.classList.add('hd-links');
    }
    const finder = one('[data-hm-lakas-page]');
    if (finder) {
      const bar=one('.hm-lakas-resultbar',finder);
      const grid=one('.hm-lakas-grid',finder);
      const cards=all('[data-card]',grid);
      const views=make('div','hd-modes');
      views.setAttribute('role','group');
      translations.push(()=>views.setAttribute('aria-label',copy('Nézet','浏览方式')));
      const modes=[['photo','Képek','效果图'],['plan','Alaprajzok','户型图'],['list','Lista','列表']];
      function mode(next) {
        if (!modes.some(([key])=>key===next)) next='photo';
        finder.dataset.hdView=next;
        for (const button of views.children) button.setAttribute('aria-pressed',String(button.dataset.view===next));
        if (next==='plan') {
          for (const card of cards) {
            const src=stock[card.dataset.query]?.plan;
            const host=one('.hm-lakas-media',card);
            if (!src || !host || one('.hd-plan',host)) continue;
            const url=new URL(src,location.href);
            if (url.origin!==location.origin) continue;
            const img=make('img','hd-plan');
            img.alt=card.dataset.query.toUpperCase();
            img.loading='lazy';
            img.decoding='async';
            img.onload=()=>host.classList.add('hd-plan-ok');
            img.onerror=()=>{host.classList.remove('hd-plan-ok');img.remove();};
            img.src=url.href;
            host.append(img);
          }
        }
        try { history.replaceState({...history.state,hdView:next},''); } catch (_) {}
      }
      for (const [key,a,b] of modes) {
        const button=label(make('button',''),a,b);
        button.dataset.view=key;
        button.onclick=()=>mode(key);
        views.append(button);
      }
      bar.append(views);
      // Only a history traversal should restore a previously selected view.
      const returning = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
      mode(returning ? history.state?.hdView : 'photo');
      // The finder already persists filters and pagination. Restore the exact card on back navigation.
      grid.addEventListener('click',e=>{
        const anchor=e.target.closest('a');
        const card=anchor?.closest('[data-card]');
        if (!card || anchor.pathname!=='/property/'+card.dataset.query+'/' || e.ctrlKey || e.metaKey || e.shiftKey) return;
        try { history.replaceState({...history.state,hdBack:card.dataset.query},''); } catch (_) {}
      });
      const back=history.state?.hdBack;
      if (back && returning) {
        const card=cards.find(el=>el.dataset.query===back);
        if (card) window.addEventListener('pageshow',()=>requestAnimationFrame(()=>{
          const r=card.getBoundingClientRect();
          if (r.height && (r.top<75 || r.top>innerHeight-100)) card.scrollIntoView({block:'center',behavior:'instant'});
        }),{once:true});
      }
    }

    const hero=one('.harmat-property-hero');
    const plan=one('.harmat-property-detail-image');
    if (hero && plan && one('img',plan) && plan.origin===location.origin && !hero.contains(plan)) {
      const holder=make('div','hd-plan-focus');
      const open=make('button','hd-zoom');
      const image=one('img',plan).cloneNode();
      open.append(image,label(make('span',''),'Alaprajz nagyítása','放大户型图'));
      holder.append(open);
      hero.prepend(holder);
      hero.classList.add('hd-details');
      open.onclick=()=>{
        const view=make('dialog','hd-plan-dialog');
        const close=make('button','hd-close');
        close.textContent=copy('Bezárás','关闭');
        const zoom=image.cloneNode();
        zoom.onclick=()=>zoom.classList.toggle('hd-full-size');
        close.onclick=()=>view.close();
        view.setAttribute('aria-label',copy('Alaprajz','户型图'));
        view.append(close,zoom);
        document.body.append(view);
        view.onclose=()=>view.remove();
        view.showModal();
      };
    }

    if (app) {
      document.body.classList.add('hd-map-page');
      const managed=(node,a,b)=>{
        if (!node) return;
        node.setAttribute('translate','no');
        label(node,a,b);
      };
      managed(one('#my-sticky-header a[href^="#opal-contactform-popup"] .elementor-button-text'),'Ajánlatkérés','获取报价');
      // Share the viewer's width and header clearance; keep the original links and popup handler.
      const intro=one('.harmat-virtual-static-intro');
      if (intro) {
        app.before(intro);
        intro.setAttribute('translate','no');
        const nav=one('nav',intro);
        translations.push(()=>{
          intro.setAttribute('aria-label',copy('Virtuális lakásválasztó','虚拟选房'));
          nav?.setAttribute('aria-label',copy('Épület kiválasztása','选择楼栋'));
        });
        managed(one('span',intro),'Virtuális lakásválasztó','虚拟选房');
        managed(one('h2',intro),'I. ütem · Épületválasztás','一期选房');
        managed(one('p',intro),'Az A1–A4 épületekben összesen 124 lakás található.','一期共 124 套住宅，分布在 A1 至 A4 栋。');
        for (const link of all('nav a',intro)) {
          const id=link.pathname.match(/^\/virtualis-lakasvalaszto-(a[1-4])-epulet\/$/i)?.[1].toUpperCase();
          if (id) managed(link,id+' épület',id+' 栋');
          else if (link.pathname==='/lakaskereso/') managed(link,'Összes lakás','全部房源');
          else if (link.hash.startsWith('#opal-contactform-popup')) managed(link,'Ajánlatkérés','获取报价');
        }
      }
      const viewer=one('#buildingViewer',app);
      const list=one('#apartmentList',app);
      const data=window.LakasparkData;
      const scene=String(data?.scene||'').toUpperCase();
      const building=/^A[1-4]$/.test(scene);
      const overview=scene==='START';
      const phases=one('.lakaspark-building-links',app);
      if (overview && phases) {
        managed(one('span',phases),'Ütem','分期');
        managed(one('a[href="/virtualis-lakasvalaszto-elso-utem/"]',phases),'I. ütem','查看一期');
        translations.push(()=>phases.setAttribute('aria-label',copy('Ütem kiválasztása','选择分期')));
      }
      const points=all('#compassLabels span',app);
      const directions=['ÉNy','É','ÉK','K','DK','D','DNy','Ny','ÉNy'];
      const mandarin=['西北','北','东北','东','东南','南','西南','西','西北'];
      if (points.length===directions.length && points.every((p,i)=>p.style.left===i*12.5+'%')) {
        points.forEach((point,i)=>{
          point.setAttribute('data-language-protect','');
          label(point,directions[i],mandarin[i]);
        });
      }
      const head=make('div','hd-map-head');
      head.setAttribute('translate','no');
      const title=make('strong','');
      if (building) label(title,scene+' épület',scene+' 栋');
      else if (overview) label(title,'Helyszínrajz','园区总平面图');
      else label(title,'I. ütem · A1–A4','一期 · A1 至 A4 栋');
      const full=make('button','hd-expand');
      head.append(title,full);
      app.prepend(head);
      // The original controls inside the dialog must stay visible to the HU/ZH runtime.
      const dialog=document.createElement('dialog');
      dialog.className='hd-map-dialog';
      const marker=document.createComment('viewer');
      function fit() {
        requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
      }
      const fullLabel=()=>{
        full.textContent=dialog.open ? copy('Bezárás','退出全屏') : copy('Teljes képernyő','全屏查看');
        if (dialog.open) dialog.setAttribute('aria-label',title.textContent);
        full.setAttribute('aria-expanded',String(dialog.open));
      };
      translations.push(fullLabel);
      full.onclick=()=>{
        if (dialog.open) { dialog.close(); return; }
        app.before(marker);
        dialog.setAttribute('aria-label',title.textContent);
        document.body.append(dialog);
        dialog.append(app);
        dialog.showModal();
        document.documentElement.classList.add('hd-map-open');
        fullLabel();
        full.focus({preventScroll:true});
        fit();
      };
      dialog.onclose=()=>{
        marker.replaceWith(app);
        dialog.remove();
        document.documentElement.classList.remove('hd-map-open');
        fullLabel();
        full.focus({preventScroll:true});
        fit();
      };
      if (building && viewer && list) {
        const layout=one('#mainLayout',app);
        const toggle=one('#topListToggleBtn',app);
        if (layout && toggle) {
          layout.classList.remove('list-closed');
          toggle.setAttribute('aria-controls',list.id);
          const syncList=()=>{
            toggle.setAttribute('aria-expanded',String(!layout.classList.contains('list-closed')));
            fit();
          };
          syncList();
          new MutationObserver(syncList).observe(layout,{attributes:true,attributeFilter:['class']});
        }
        const tally=make('div','hd-legend');
        const buckets=[
          ['available','Elérhető','在售'],
          ['reserved','Foglalva','已预订'],
          ['sold','Eladva','已售']
        ].map(([status,a,b])=>{
          const item=make('span','hd-'+status);
          tally.append(item);
          return {status,item,a,b};
        });
        head.insertBefore(tally,full);
        const selected=make('div','hd-selected');
        selected.setAttribute('aria-live','polite');
        selected.hidden=true;
        viewer.after(selected);
        const expires=Number(source?.dataset.validUntil)*1000;
        function read(card) {
          const code=card?.dataset.id?.toLowerCase();
          if (!code || !Object.hasOwn(stock,code) || !card.classList.contains('status-available')) return;
          const u=stock[code];
          const price=expires && Date.now()>=expires && u.regular ? u.regular : u.price;
          const summary=[u.rooms+copy(' szoba',' 间（含客厅）'),copy('Belső: ','室内 ')+u.inside];
          if (price>0) summary.push(price.toLocaleString('hu-HU')+' Ft');
          return {code,u,summary};
        }
        function paint() {
          for (const {status,item,a,b} of buckets) {
            const count=all('.apt-card.status-'+status,list).length;
            item.textContent=copy(a,b)+' '+count;
            item.hidden=count===0;
          }
          for (const card of all('.apt-card',list)) {
            const info=read(card);
            if (!info) continue;
            const target=one('.apt-card-content',card);
            if (!target) continue;
            const price=one('.hd-total',target)||make('strong','hd-total');
            if (info.summary.length===3) {
              price.textContent=info.summary[2];
              if (!price.isConnected) target.insertBefore(price,one(':scope > a',target));
            }
          }
          const card=one('.apt-card.active',list);
          const info=read(card);
          selected.hidden=!info;
          selected.replaceChildren();
          if (!info) return;
          const link=make('a','');
          const heading=make('strong','');
          heading.textContent=info.code.toUpperCase();
          const facts=make('span','');
          facts.textContent=info.summary.join(' · ');
          link.href='/property/'+info.code+'/';
          link.textContent=copy('Adatlap','查看详情');
          selected.append(heading,facts,link);
        }
        let pending;
        const refresh=()=>{
          cancelAnimationFrame(pending);
          pending=requestAnimationFrame(paint);
        };
        // Map rotation and filtering rebuild cards. Observe only native selection changes.
        new MutationObserver(records=>{
          if (records.some(r=>r.target===list || (r.target.matches('.apt-card') &&
            r.target.classList.contains('active')!==r.oldValue?.split(' ').includes('active')))) refresh();
        }).observe(list,{childList:true,subtree:true,attributes:true,attributeFilter:['class'],attributeOldValue:true});
        translations.push(refresh);
        if (expires>Date.now() && expires-Date.now()<2147483647) setTimeout(refresh,expires-Date.now()+100);
        window.addEventListener('pageshow',refresh);
        document.addEventListener('visibilitychange',refresh);
      }
    }
    localize();
    let lang=hu();
    new MutationObserver(()=>{
      if (hu()!==lang) { lang=hu(); localize(); }
    }).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-harmat-language']});
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
