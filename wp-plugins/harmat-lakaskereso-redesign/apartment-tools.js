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
    const data = finder ? document.getElementById('hd-stock') : validPage && document.getElementById('hl-compare-data');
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
    const current = validPage && hero.classList.contains('harmat-property-hero-current') && units?.[here];
    const suggestions = related ? [...cards.keys()].filter(code => available(code) && units?.[code]) : [];
    const text = (hu, zh) => document.documentElement.lang.startsWith('zh') ? zh : hu;
    const create = (tag, cls, value) => {
      const element = document.createElement(tag);
      if (cls) element.className = cls;
      if (value) element.textContent = value;
      if (tag === 'button') element.type = 'button';
      return element;
    };
    // Lucide 0.468.0, see LICENSE-lucide.txt. Include just the used icons.
    const icons = {
      Heart: [['path',{d:'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z'}]],
      Columns2: [["rect",{"width":"18","height":"18","x":"3","y":"3","rx":"2"}],["path",{"d":"M12 3v18"}]],
      History: [["path",{"d":"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"}],["path",{"d":"M3 3v5h5"}],["path",{"d":"M12 7v5l4 2"}]],
      LayoutGrid: [["rect",{"width":"7","height":"7","x":"3","y":"3","rx":"1"}],["rect",{"width":"7","height":"7","x":"14","y":"3","rx":"1"}],["rect",{"width":"7","height":"7","x":"14","y":"14","rx":"1"}],["rect",{"width":"7","height":"7","x":"3","y":"14","rx":"1"}]],
      X: [["path",{"d":"M18 6 6 18"}],["path",{"d":"m6 6 12 12"}]],
      ZoomIn: [["circle",{"cx":"11","cy":"11","r":"8"}],["line",{"x1":"21","x2":"16.65","y1":"21","y2":"16.65"}],["line",{"x1":"11","x2":"11","y1":"8","y2":"14"}],["line",{"x1":"8","x2":"14","y1":"11","y2":"11"}]],
      ChevronDown: [["path",{"d":"m6 9 6 6 6-6"}]],
    };
    function icon(name) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns,'svg');
      const attrs = {viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,
        'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',width:18,height:18};
      for (const [k,v] of Object.entries(attrs)) svg.setAttribute(k,v);
      for (const [tag,values] of icons[name]) {
        const node = document.createElementNS(ns,tag);
        for (const [k,v] of Object.entries(values)) node.setAttribute(k,v);
        svg.append(node);
      }
      return svg;
    }
    const link = code => {
      const a = create('a', 'hl-link', code.toUpperCase());
      a.href = details(code);
      return a;
    };
    function floorName(floor) {
      if (/^(fsz|f|földszint)$/i.test(floor)) return text('Földszint','地面层');
      return /^\d+$/.test(floor) ? text(floor+'. emelet','地面以上第 '+floor+' 层') : floor || '–';
    }
    const relatedLabels = [];
    if (related) {
      for (const card of cards.values()) {
        const label = name => card.querySelector('[data-fact="'+name+'"] small');
        const balcony = card.querySelector('[data-outdoor-label]')?.dataset.outdoorLabel === 'Erkély';
        const garden = /^f/i.test(card.dataset.floor);
        for (const [el,hu,zh] of [
          [label('rooms'),'Szoba','房间数（含厅）'],
          [label('sales'),'Értékesítési terület','销售计价面积'],
          [label('inside'),'Belső alapterület','室内面积'],
          [label('outdoor'),balcony ? 'Erkély' : garden ? 'Terasz / kert' : 'Terasz / erkély',
            balcony ? '阳台面积' : garden ? '露台 / 花园面积' : '露台 / 阳台面积'],
          [card.querySelector('.hm-lakas-price small'),'Vételár','房屋总价'],
          [card.querySelector('.hm-lakas-actions a:first-child'),'Megnézem','查看详情'],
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

    // Explicit favorites survive a return visit. No automatic history goes to local storage.
    const savedKey = 'harmat.saved.v1';
    const stars = [];
    let favorites = [], persistent = true;
    function readSaved() {
      if (!persistent) return;
      try { favorites = clean(JSON.parse(localStorage.getItem(savedKey) || '[]'),124); }
      catch (_) { persistent = false; }
    }
    readSaved();
    function changeSaved(codes) {
      favorites = clean(codes,124);
      if (persistent) {
        try {
          if (favorites.length) localStorage.setItem(savedKey, JSON.stringify(favorites));
          else localStorage.removeItem(savedKey);
        } catch (_) { persistent = false; }
      }
      render();
    }
    function star(host, code) {
      const b = create('button','hl-star');
      b.append(icon('Heart'));
      b.onclick = () => {
        readSaved();
        changeSaved(favorites.includes(code) ? favorites.filter(c=>c!==code) : [code,...favorites]);
      };
      host.append(b);
      stars.push({b,code});
    }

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
        if (!selected.length && current) {
          selected = [here];
          save();
          render();
        }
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
      line.append(label);
      let pair;
      if (current && code !== here && units[code]) {
        pair = create('button','hl-pair');
        pair.onclick = () => {
          const next = [...new Set([here, code, ...selected])];
          if (next.length <= 3) {
            selected = next;
            save();
            render();
          }
          openComparison();
        };
        line.append(pair);
      } else {
        line.append(trigger());
      }
      host.append(line);
      choices.push({box,title,code,line,pair});
    }
    if (finder || (validPage && !current)) controls.append(trigger());
    else if (current) choice(controls, here);
    const jump = create('a','hl-jump');
    if (suggestions.length) {
      jump.href = '#hm-lakas-related-source';
      controls.append(jump);
    }
    controls.append(historyButton);
    if (current) star(controls,here);
    const savedButton = create('button','hl-saved-toggle');
    const shelf = create('div','hl-history hl-saved');
    shelf.id = 'hl-saved';
    shelf.hidden = true;
    savedButton.setAttribute('aria-controls',shelf.id);
    function showSaved(open) {
      shelf.hidden = !open;
      savedButton.setAttribute('aria-expanded',String(open));
    }
    showSaved(false);
    savedButton.onclick = () => { expand(false); showSaved(shelf.hidden); };
    historyButton.onclick = () => { showSaved(false); expand(panel.hidden); };
    controls.append(savedButton);
    tools.append(controls, panel, shelf, note);
    const heroHead = hero?.querySelector('.harmat-property-hero-head');
    if (!finder && heroHead) {
      hero.classList.add('hl-ready');
      heroHead.after(tools);
    }
    else mount.before(tools);
    document.body.append(dialog);
    for (const [code, card] of cards) {
      const host = card.querySelector('.hm-lakas-body');
      if (related && units?.[code]?.plan && !card.querySelector('.hm-sale-caption')) card.classList.add('hl-has-plan');
      if (host && available(code) && (finder || units?.[code])) {
        choice(host,code);
        star(choices[choices.length-1].line,code);
      }
    }
    opt.onchange = () => {
      remember = opt.checked;
      recent = remember && validPage ? [here] : [];
      save();
      render();
    };
    clearHistory.onclick = () => { recent = []; save(); render(); opt.focus(); };

    function recentLink(code) {
      const a = link(code);
      const unit = finder ? (available(code) ? comparisonRow(code) : null) : units?.[code];
      const caption = create('span','hl-summary');
      caption.append(create('strong','',code.toUpperCase()));
      if (unit) {
        caption.append(create('span','',unit.inside+' · '+(unit.price ? money(unit.price)+' Ft' : money(0))));
      }
      if (validPage && code === here) a.setAttribute('aria-current','page');
      a.replaceChildren(caption);
      return a;
    }
    function renderSaved() {
      for (const {b,code} of stars) {
        const active = favorites.includes(code);
        b.title = (active ? text('Törlés a kedvencek közül','取消收藏') : text('Mentés a kedvencek közé','收藏房源'))+' '+code.toUpperCase();
        b.setAttribute('aria-label',b.title);
        b.setAttribute('aria-pressed',String(active));
      }
      savedButton.replaceChildren(icon('Heart'),text('Kedvencek','我的收藏')+' ('+favorites.length+')');
      const message = persistent ? text('Ezen az eszközön mentett lakások','收藏保存在当前设备') :
        text('Csak az oldal bezárásáig érhető el.','收藏仅保留到当前页面关闭。');
      shelf.replaceChildren(create('strong','',message));
      for (const code of favorites) {
        const line = create('div','hl-saved-row');
        const remove = create('button','hl-quiet',text('Törlés','移除'));
        remove.setAttribute('aria-label',remove.textContent+' '+code.toUpperCase());
        remove.onclick=()=>{ changeSaved(favorites.filter(c=>c!==code)); savedButton.focus(); };
        const ok = finder ? available(code) : units?.[code];
        line.append(ok ? recentLink(code) : create('span','',code.toUpperCase()+text(' · Nem elérhető',' · 暂不可选')),remove);
        shelf.append(line);
      }
    }
    // Only use opted-in history from this tab. Prices and availability are always re-read.
    function preference() {
      const seen = recent.map(c=>finder ? (available(c) && comparisonRow(c)) : units?.[c]).filter(Boolean);
      if (!remember || seen.length<2) return;
      const counts = new Map();
      for (const u of seen) counts.set(u.rooms,(counts.get(u.rooms)||0)+1);
      const [rooms,hits]=[...counts].sort((a,b)=>b[1]-a[1])[0];
      if (hits<=seen.length/2) return;
      const summary = text('Az utolsó '+seen.length+' megtekintett, elérhető lakásból '+hits+' db '+rooms+' szobás.',
        '最近浏览的 '+seen.length+' 套在售住宅中，'+hits+' 套有 '+rooms+' 个房间（含客厅）。');
      const more = create('a','hl-link',text('További hasonló lakások','查看同类在售房源'));
      more.href='/lakaskereso/?rooms='+encodeURIComponent(rooms);
      historyLinks.append(create('span','hl-summary',summary),more);
    }
    function render() {
      renderSaved();
      const n = selected.length;
      for (const b of triggers) {
        b.hidden = (!n && !current) || (!finder && !units && !canSave);
        if (finder) b.textContent = text('Összevetés','查看对比') + ' ' + n + '/3';
        else b.replaceChildren(icon('Columns2'),text('Összevetés','户型对比') + (n ? ' ' + n + '/3' : ''));
      }
      for (const {box,title,code,line,pair} of choices) {
        line.hidden = !finder && !canSave && !units;
        box.checked = selected.includes(code);
        box.disabled = !box.checked && n === 3;
        title.textContent = box.checked ? text('Kijelölve','已选对比') : text(finder ? 'Összehasonlítás' : 'Kijelölés','加入对比');
        box.setAttribute('aria-label', text('Összehasonlítás','加入对比') + ' ' + code.toUpperCase());
        if (pair) {
          const full = new Set([here, code, ...selected]).size > 3;
          pair.replaceChildren(icon('Columns2'), full ? text('Kijelöltek','查看已选')+' '+n+'/3'
            : text('Összevetés: ','对比 ')+here.toUpperCase());
        }
      }
      jump.replaceChildren(icon('LayoutGrid'),text('Hasonló lakások','相似房源')+' ('+suggestions.length+')');
      historyButton.hidden = !canSave;
      historyButton.replaceChildren(icon('History'), text('Előzmények','最近浏览') + (recent.length ? ' (' + recent.length + ')' : ''),icon('ChevronDown'));
      opt.checked = remember;
      explanation.textContent = text('A legutóbb megtekintett 5 lakás mentése ezen a böngészőlapon','仅在本标签页记住最近浏览的 5 套房源');
      clearHistory.textContent = text('Előzmények törlése','清空记录');
      historyLinks.replaceChildren(...recent.map(recentLink));
      preference();
      if (recent.length) historyLinks.append(clearHistory);
      if (!canSave) expand(false);
      note.textContent = !canSave && n ? text('A kijelölés csak ezen az oldalon marad meg.','当前选择仅在本页有效。') :
        n===3 ? text('Legfeljebb 3 lakás hasonlítható össze.','最多可同时对比 3 套房源。') : '';
      tools.hidden = false;
      if (related) {
        for (const card of cards.values()) {
          const el = card.querySelector('.hm-lakas-facts > div:nth-child(2) strong');
          if (el) {
            el.setAttribute('data-language-protect','');
            const floor = floorName(card.dataset.floor);
            if (el.textContent !== floor) el.textContent = floor;
          }
        }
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
        inside:fact('inside'), outdoor:fact('outdoor'), sales:fact('sales'), plan:units?.[code]?.plan};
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
    function planImage(unit, code) {
      if (!unit.plan) return '—';
      let url;
      try { url = new URL(unit.plan, location.href); } catch (_) { return '—'; }
      if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return '—';
      const zoom = create('button','hl-plan');
      const title = text('Alaprajz nagyítása: ','放大户型图：')+code.toUpperCase();
      zoom.title = title;
      zoom.setAttribute('aria-label',title);
      const image = create('img');
      image.alt = code.toUpperCase();
      image.src = url.href;
      image.onerror = () => zoom.replaceWith('—');
      zoom.append(image,icon('ZoomIn'));
      zoom.onclick = () => {
        const view = create('dialog','hl-zoom');
        view.setAttribute('aria-label',title);
        const close = closeButton(view);
        view.append(close,image.cloneNode());
        document.body.append(view);
        view.addEventListener('close',()=>view.remove(),{once:true});
        view.showModal();
      };
      return zoom;
    }
    function closeButton(target) {
      const close = create('button','hl-close');
      close.setAttribute('aria-label',text('Bezárás','关闭'));
      close.title = close.getAttribute('aria-label');
      close.append(icon('X'));
      close.onclick = () => target.close();
      return close;
    }
    function addSelector() {
      if (!units || selected.length===3) return null;
      const remaining = Object.keys(units).filter(code => codePattern.test(code) && !selected.includes(code));
      if (!remaining.length) return null;
      const select = create('select','hl-add');
      const prompt = text('Lakás hozzáadása','添加对比房源');
      select.setAttribute('aria-label',prompt);
      select.add(new Option('+ '+prompt,''));
      const priority = [here,...suggestions].filter(c=>remaining.includes(c));
      for (const [label,codes] of [
        [text('Aktuális és hasonló lakások','当前及相似房源'),priority],
        [text('További lakások','其他在售房源'),remaining.filter(c=>!priority.includes(c)).sort()]
      ]) {
        if (!codes.length) continue;
        const group = create('optgroup');
        group.label = label;
        for (const code of codes) {
          const unit = units[code];
          group.append(new Option([code.toUpperCase(),unit.inside,unit.price ? money(unit.price)+' Ft' : money(0)].join(' · '),code));
        }
        select.append(group);
      }
      select.onchange = () => {
        if (!remaining.includes(select.value)) return;
        selected = clean([...selected,select.value],3);
        save();
        render();
        (dialog.querySelector('.hl-add') || dialog.querySelector('.hl-close')).focus();
      };
      return select;
    }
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
      const close = closeButton(dialog);
      close.autofocus = true;
      const title = create('h2','',text('Lakások összehasonlítása','户型对比'));
      title.id = 'hl-sheet-title';
      const head = create('div','hl-head');
      head.append(title);
      const add = addSelector();
      if (add) head.append(add);
      head.append(close);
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
      if (columns.some(([,unit])=>unit.plan)) row(text('Alaprajz','户型图'),planImage);
      row(text('Bruttó vételár (Ft)','含税总价（福林）'),c=>amount(c,false));
      if (columns.length>1 && columns.every(([,u])=>Number(u.price)>0)) {
        const min = Math.min(...columns.map(([,u])=>Number(u.price)));
        row(text('Árkülönbség','与所选最低价相差'),c=>Number(c.price)===min ?
          text('Legalacsonyabb ár','所选最低价') : '+'+money(Number(c.price)-min)+' Ft');
      }
      row(text('Bruttó egységár (Ft/m²)','含税单价（福林/㎡）'),c=>amount(c,true));
      row(text('Szobák száma (nappalival)','房间数（含客厅）'),c=>c.rooms);
      row(text('Belső alapterület','室内面积'),c=>c.inside);
      row(text('Erkély / terasz / kert','阳台 / 露台 / 花园'),c=>c.outdoor);
      row(text('Értékesítési terület','销售计价面积'),c=>c.sales);
      row(text('Épület','楼栋'),c=>c.building);
      row(text('Emelet','楼层'),c=>floorName(c.floor));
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
      document.documentElement.classList.add('hl-comparing');
      dialog.scrollTop = 0;
    }
    dialog.addEventListener('close',()=>document.documentElement.classList.remove('hl-comparing'));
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
      let changed = false;
      for (const unit of Object.values(units || {})) {
        if (!unit.regular) continue;
        changed = true;
        unit.price = unit.regular;
        unit.sqmPrice = unit.regularSqm;
        delete unit.regular;
        delete unit.regularSqm;
      }
      if (changed) render();
      else if (dialog.open) fillComparison();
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
    window.addEventListener('storage',e=>{ if (e.key===savedKey || e.key===null) { readSaved(); renderSaved(); } });
    window.addEventListener('pageshow',e=>{
      if (e.persisted) { readSaved();load();expireRelated();render(); }
    });
    if (finder && location.hash === '#hl-compare') openComparison();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
