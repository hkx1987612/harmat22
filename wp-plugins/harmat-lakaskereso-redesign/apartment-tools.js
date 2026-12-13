// Only room codes selected by the visitor are carried between pages.
(() => {
  'use strict';
  function start() {
    const finder = document.querySelector('[data-hm-lakas-page]');
    const hero = document.querySelector('.harmat-property-hero');
    const related = document.getElementById('hm-lakas-related-source');
    const mount = finder ? finder.querySelector('.hm-lakas-grid') : hero?.querySelector('.harmat-property-hero-actions');
    if (!mount || document.querySelector('.hl-tools')) return;
    const codePattern = /^a\d+-(?:f|\d+)-l\d+$/;
    const here = location.pathname.split('/')[2] || '';
    const details = code => '/property/' + code + '/';
    const validPage = hero && codePattern.test(here) && location.pathname === details(here);
    const data = validPage && document.getElementById('hl-compare-data');
    let units = null;
    if (data) {
      try {
        const rows = JSON.parse(data.textContent);
        if (rows && typeof rows === 'object' && !Array.isArray(rows)) units = rows;
      } catch (_) { /* A cached or incomplete page can still open the finder. */ }
    }
    const cards = new Map();
    for (const card of (finder || related)?.querySelectorAll('article[data-card]') || []) {
      const code = card.dataset.query;
      if (codePattern.test(code) && card.querySelector('.hm-lakas-media')?.pathname === details(code)) cards.set(code, card);
    }
    if (finder && !cards.size) return;
    const available = code => cards.get(code)?.dataset.status === 'current';
    const text = (hu, zh) => document.documentElement.lang.startsWith('zh') ? zh : hu;
    const create = (tag, cls, value) => {
      const element = document.createElement(tag);
      if (cls) element.className = cls;
      if (value) element.textContent = value;
      if (tag === 'button') element.type = 'button';
      return element;
    };
    const link = code => {
      const a = create('a', 'hl-link', code.toUpperCase());
      a.href = details(code);
      return a;
    };
    const relatedLabels = [];
    if (related) {
      for (const card of cards.values()) {
        const label = name => card.querySelector('[data-fact="'+name+'"] small');
        const balcony = card.querySelector('[data-outdoor-label]')?.dataset.outdoorLabel === 'Erkély';
        for (const [el,hu,zh] of [
          [label('rooms'),'Szoba','房间数（含客厅）'],
          [label('sales'),'Értékesítési terület','销售计价面积'],
          [label('inside'),'Belső alapterület','室内面积'],
          [label('outdoor'),balcony ? 'Erkély' : 'Terasz / kert',balcony ? '阳台面积' : '露台 / 花园面积'],
        ]) {
          if (!el) continue;
          el.setAttribute('data-language-protect','');
          relatedLabels.push({el,hu,zh});
        }
      }
    }
    const key = 'harmat.apartments.v1';
    let selected = [], recent = [], remember = false, canSave = true;
    function clean(list, limit) {
      if (!Array.isArray(list)) return [];
      return [...new Set(list.filter(x => typeof x === 'string' && codePattern.test(x)))].slice(0, limit);
    }
    function save() {
      if (!canSave) return;
      try {
        if (!remember && !selected.length) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, JSON.stringify({selected, recent: remember ? recent : null}));
      } catch (_) { canSave = false; }
    }
    function load() {
      if (!canSave) return;
      let raw;
      try { raw = sessionStorage.getItem(key); } catch (_) { canSave = false; return; }
      let data;
      try { data = JSON.parse(raw); } catch (_) { data = null; }
      selected = clean(data?.selected, 3);
      remember = Array.isArray(data?.recent);
      recent = clean(data?.recent, 5);
      if (finder) {
        selected = selected.filter(available);
        recent = recent.filter(code => cards.has(code));
      } else if (validPage) {
        if (units) selected = selected.filter(code => units[code]);
        if (!hero.classList.contains('harmat-property-hero-current')) selected = selected.filter(code => code !== here);
        if (remember) recent = clean([here, ...recent], 5);
      }
      if (raw) save();
    }
    load();

    const tools = create('div', 'hl-tools');
    tools.setAttribute('data-language-protect', '');
    const controls = create('div', 'hl-controls');
    const historyButton = create('button', 'hl-toggle');
    const panel = create('div', 'hl-history');
    panel.id = 'hl-history';
    panel.hidden = true;
    historyButton.setAttribute('aria-controls', panel.id);
    function expand(open) {
      panel.hidden = !open;
      historyButton.setAttribute('aria-expanded', String(open));
    }
    expand(false);
    historyButton.onclick = () => expand(panel.hidden);
    const historyLabel = create('label');
    const opt = create('input');
    opt.type = 'checkbox';
    opt.autocomplete = 'off';
    const explanation = create('span');
    const clearHistory = create('button', 'hl-quiet');
    const historyLinks = create('div', 'hl-links');
    const note = create('span', 'hl-note');
    note.setAttribute('role','status');
    historyLabel.append(opt, explanation);
    panel.append(historyLabel, historyLinks);
    const dialog = create('dialog', 'hl-sheet');
    dialog.setAttribute('data-language-protect', '');
    dialog.setAttribute('aria-labelledby', 'hl-sheet-title');
    const triggers = [], choices = [];
    function trigger() {
      const b = create('button','hl-view');
      triggers.push(b);
      b.onclick = () => {
        if (!finder && (!units || !selected.every(code => units[code]))) {
          if (canSave) location.assign('/lakaskereso/#hl-compare');
          return;
        }
        openComparison();
      };
      return b;
    }
    function choice(host, code) {
      const line = create('div','hl-choice');
      line.setAttribute('data-language-protect', '');
      const label = create('label'), box = create('input'), title = create('span');
      box.type = 'checkbox';
      box.autocomplete = 'off';
      box.onchange = () => {
        selected = box.checked ? clean([...selected, code],3) : selected.filter(c => c !== code);
        save();
        render();
      };
      label.append(box,title);
      line.append(label,trigger());
      host.append(line);
      choices.push({box,title,code,line});
    }
    if (finder) controls.append(trigger());
    else if (validPage && hero.classList.contains('harmat-property-hero-current')) choice(controls, here);
    controls.append(historyButton);
    tools.append(controls, panel, note);
    mount.before(tools);
    document.body.append(dialog);
    for (const [code, card] of cards) {
      const host = card.querySelector('.hm-lakas-body');
      if (host && available(code)) choice(host,code);
    }
    opt.onchange = () => {
      remember = opt.checked;
      recent = remember && validPage ? [here] : [];
      save();
      render();
    };
    clearHistory.onclick = () => { recent = []; save(); render(); opt.focus(); };

    function render() {
      const n = selected.length;
      for (const b of triggers) {
        b.hidden = !n || (!finder && !canSave);
        b.textContent = text('Összevetés','查看对比') + ' ' + n + '/3';
      }
      for (const {box,title,code,line} of choices) {
        line.hidden = !finder && !canSave;
        box.checked = selected.includes(code);
        box.disabled = !box.checked && n === 3;
        title.textContent = box.checked ? text('Kijelölve','已选对比') : text('Összehasonlítás','加入对比');
        box.setAttribute('aria-label', text('Összehasonlítás','加入对比') + ' ' + code.toUpperCase());
      }
      historyButton.hidden = !canSave;
      historyButton.textContent = text('Előzmények','最近浏览') + (recent.length ? ' (' + recent.length + ')' : '');
      opt.checked = remember;
      explanation.textContent = text('Az utolsó 5 megtekintett lakás megjegyzése ezen a lapon','在本标签页记住最近浏览的 5 套房源');
      clearHistory.textContent = text('Előzmények törlése','清空记录');
      historyLinks.replaceChildren(...recent.map(link));
      if (recent.length) historyLinks.append(clearHistory);
      if (!canSave) expand(false);
      note.textContent = !canSave && finder && n ? text('A kijelölés csak ezen az oldalon marad meg.','当前选择仅在本页有效。') : '';
      tools.hidden = !canSave && (!finder || !n);
      if (related) {
        for (const {el,hu,zh} of relatedLabels) {
          const label = text(hu,zh);
          if (el.textContent !== label) el.textContent = label;
        }
        const labels = {
          image:text('Látványterv','效果图'), sale:text('Karácsonyi bruttó vételár','圣诞特惠含税总价'),
          original:text('Eredeti bruttó vételár','原含税总价')
        };
        for (const el of related.querySelectorAll('[data-offer-label]')) {
          const label = labels[el.dataset.offerLabel];
          if (label && label !== el.textContent) el.textContent = label;
        }
        for (const el of related.querySelectorAll('[data-floor-zh]')) {
          if (!el.dataset.floorHu) el.dataset.floorHu = el.textContent;
          const floor = text(el.dataset.floorHu,el.dataset.floorZh);
          if (el.textContent !== floor) el.textContent = floor;
        }
      }
      if (dialog.open) fillComparison();
    }

    // Both views use the same public prices. Finder filters update their cards in place.
    function comparisonRow(code) {
      if (!finder) return units[code];
      const card = cards.get(code);
      const p = card.dataset;
      const fact = name => card.querySelector('[data-fact="'+name+'"] strong')?.textContent || '-';
      const row = {building:p.building, floor:p.floor, rooms:p.rooms,
        inside:fact('inside'), outdoor:fact('outdoor'), sales:fact('sales')};
      if (p.priceHidden === '0') {
        row.price = p.price;
        row.sqmPrice = p.sqmPrice;
        const sale = card.querySelector('.hm-sale-price')?.dataset;
        if (sale) {
          row.regular = sale.regular;
          row.regularSqm = sale.regularSqm;
        }
      }
      return row;
    }
    const money = n => Number(n) > 0 ? Number(n).toLocaleString('hu-HU') : text('Egyeztetés alapján','价格面议');
    function amount(p, unit) {
      const el = create('div','hl-price');
      if (p.regular) {
        el.append(create('small','',text('Karácsonyi ár','圣诞特惠价')),
          create('del','',money(unit ? p.regularSqm : p.regular)));
      }
      el.append(create('strong','',money(unit ? p.sqmPrice : p.price)));
      return el;
    }
    function fillComparison() {
      if (!selected.length) { dialog.close(); return; }
      const columns = selected.map(code => [code, comparisonRow(code)]);
      const close = create('button','hl-close','×');
      close.setAttribute('aria-label',text('Bezárás','关闭'));
      close.title = close.getAttribute('aria-label');
      close.onclick = () => dialog.close();
      const title = create('h2','',text('Lakások összehasonlítása','房源对比'));
      title.id = 'hl-sheet-title';
      const head = create('div','hl-head');
      head.append(title, close);
      const table = create('table');
      table.style.setProperty('--hl-n',selected.length);
      const row = (label,get,header=false) => {
        const tr = table.insertRow();
        const th = create('th','',label);
        th.scope = 'row';
        tr.append(th);
        for (const [code, unit] of columns) {
          const cell = create(header?'th':'td');
          if (header) cell.scope = 'col';
          cell.append(get(unit, code));
          tr.append(cell);
        }
      };
      row(text('Lakás','房号'),(_,c)=>link(c),true);
      row(text('Bruttó vételár (Ft)','含税总价（福林）'),c=>amount(c,false));
      row(text('Bruttó egységár (Ft/m²)','含税单价（福林/㎡）'),c=>amount(c,true));
      row(text('Épület','楼栋'),c=>c.building);
      row(text('Emelet','楼层'),c=>/^f/i.test(c.floor) ? text('Földszint','地面层') :
        text(c.floor+'. emelet','地面以上第 '+c.floor+' 层'));
      row(text('Szobák száma (nappalival)','房间数（含客厅）'),c=>c.rooms);
      row(text('Belső alapterület','室内面积'),c=>c.inside);
      row(text('Erkély / terasz / kert','阳台 / 露台 / 花园'),c=>c.outdoor);
      row(text('Értékesítési terület','销售计价面积'),c=>c.sales);
      row(text('Kijelölés','选择'),(_,c)=>{
        const remove = create('button','hl-quiet',text('Eltávolítás','移除'));
        remove.setAttribute('aria-label',remove.textContent+' '+c.toUpperCase());
        remove.onclick=()=>{
          selected = selected.filter(code=>code!==c);
          if (!selected.length) dialog.close();
          save(); render();
          if (dialog.open) dialog.querySelector('.hl-close').focus();
        };
        return remove;
      });
      const foot = create('div','hl-foot');
      const back = create('button','hl-view',finder ? text('Vissza a listához','返回选房') : text('Vissza a lakáshoz','返回房源详情'));
      back.onclick=()=>dialog.close();
      const clear = create('button','hl-quiet',text('Kijelölés törlése','清空对比'));
      clear.onclick=()=>{dialog.close();selected=[];save();render()};
      foot.append(clear,back);
      dialog.replaceChildren(head,table);
      if (columns.some(([,unit])=>unit.regular)) {
        dialog.append(create('p','hl-terms',text('A karácsonyi árhoz a foglalást 2026. december 31-ig véglegesíteni kell. Az érdeklődés nem foglalás.',
          '圣诞特惠须于 2026 年 12 月 31 日（含）前完成认购。提交询价不等于认购。')));
      }
      dialog.append(foot);
    }
    function openComparison() {
      if (!selected.length || dialog.open) return;
      expireRelated();
      fillComparison();
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    function expireRelated() {
      const end = Number(data?.dataset?.validUntil || related?.dataset.relatedUntil)*1000;
      if (!end) return;
      clearTimeout(expireRelated.timer);
      if (Date.now() < end) {
        expireRelated.timer = setTimeout(expireRelated,Math.min(end-Date.now(),2147483647));
        return;
      }
      for (const sale of related?.querySelectorAll('.hm-sale-price') || []) {
        const card = sale.closest('[data-card]');
        card.dataset.price = sale.dataset.regular;
        card.dataset.sqmPrice = sale.dataset.regularSqm;
        sale.remove();
      }
      for (const unit of Object.values(units || {})) {
        if (!unit.regular) continue;
        unit.price = unit.regular;
        unit.sqmPrice = unit.regularSqm;
        delete unit.regular;
        delete unit.regularSqm;
      }
      if (dialog.open) fillComparison();
    }
    expireRelated();
    render();
    // The site translator also writes lang on ordinary DOM updates.
    let renderedLanguage = document.documentElement.lang;
    new MutationObserver(() => {
      if (renderedLanguage === document.documentElement.lang) return;
      renderedLanguage = document.documentElement.lang;
      render();
    }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    document.addEventListener('visibilitychange',expireRelated);
    document.addEventListener('harmat:search-offers',()=>{ if (dialog.open) fillComparison(); });
    window.addEventListener('pageshow',e=>{
      if (e.persisted) { load();expireRelated();render(); }
    });
    if (finder && location.hash === '#hl-compare') openComparison();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
