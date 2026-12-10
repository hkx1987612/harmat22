/* Approved public Chinese sales copy; no business data or form logic. */
(function (global) {
  'use strict';

  const wording = new Map([
    ['公寓查询', '查找房源'], ['打开公寓查询', '查看房源'], ['返回公寓查询', '返回房源列表'],
    ['购房融资', '付款与贷款'], ['购房融资说明', '付款与贷款说明'], ['银行融资', '银行贷款'],
    ['CSOK 补助可能性', 'CSOK 家庭购房补助咨询'],
    ['如需当面咨询，请提前预约，以便我们从容地交流您的问题。', '如需到售楼处了解项目，请提前预约。'],
    ['相约 Harmat utca。', '售楼处地址'],
    ['告诉我们您一家的需求。销售团队会帮助您了解规划及各项选择。', '告诉我们您想找什么样的房子，销售团队可以为您介绍项目和房源。'],
    ['请选择第一期公寓所在楼栋', '第一期：选择楼栋'],
    ['第一期共包含124套公寓，分布于A1、A2、A3及A4楼栋。在线公寓查询及虚拟选房工具，可帮助您按楼栋、楼层、房间数及面积进行选择。', '第一期共124套，分布在 A1 至 A4 栋。可以直接在楼栋图上选房，也可以按楼层、房间数和面积筛选。'],
    ['住宅提供不同面积与布局。阳台、露台或通往花园的设计取决于具体公寓的规划。', '项目有多种面积和户型。是否带阳台、露台或直通花园，以单套房源的户型图为准。'],
    ['第一期规划包含124个地下停车位及92间储藏室。有关具体公寓的相关选择，请咨询我们的销售人员。', '第一期规划有124个地下车位和92间储藏室。想了解所选房源可配的车位或储藏室，请联系销售。'],
    ['在带花园通道或露台的住宅中，也能为户外时光寻找一席之地。具体设计取决于所选公寓的规划。', '部分户型带露台或可直通花园，具体以所选房源的户型图为准。'],
    ['购物及交通连接', '购物与交通'],
    ['前往 Kőbánya-Kispest 的交通连接', '前往 Kőbánya-Kispest 的交通'],
    ['Örs vezér tere、KÖKI 及 Kőbánya alsó 提供多个方向的交通连接，方便上班、上学及购物。', '可经 Örs vezér tere、KÖKI 和 Kőbánya alsó 前往不同方向，方便通勤、上学和购物。'],
    ['会话期间或短期技术性保存', '在当前浏览会话期间或因技术需要短期保存'],
    ['短期技术性保存；如咨询作为销售事务处理，则最长保存24个月', '因技术需要短期保存；如咨询转入销售流程，则最长保存24个月'],
    ['地下室层模板施工', '地下室支模施工'], ['设置支护作业空间', '基坑支护及作业面布置'],
    ['工程重点转向基础施工所需承重层的设置、铺设及压实。', '这一阶段重点是为基础施工铺设并压实承载层。'],
    ['基坑、支护及压实', '基坑、支护与压实'],
    ['碎石铺设后的现场勘查', '碎石铺设后的现场检查'],
    ['压实垫层的当前状态', '碎石垫层压实后的现场情况'],
    ['现场视觉形象及围栏', '施工现场标识与围挡'],
    ['现场外观、信息展示设施及围栏设计与项目视觉形象保持一致。', '现场信息牌和施工围挡按项目统一设计布置。'],
    ['准备就绪的施工场地', '完成准备工作的施工场地'],
    ['A1楼栋施工场地布置', 'A1 栋施工场地准备'],
    ['A1楼栋同步开展的土方施工', 'A1 栋同步进行土方施工'],
    ['A1区域侧壁加固', 'A1 区域侧壁加固'],
    ['第一期基础及地下室结构工程的9月进度。', '9 月进度：一期基础与地下室结构施工。'],
    ['有意向的客户可向销售团队申请当面咨询、户型图沟通及报价。', '欢迎联系销售团队，当面看户型图、了解房源和价格。'],
    ['项目通过视觉资料及模型进行展示，便于了解建筑布局和第一期规划。', '结合效果图和沙盘，可以了解楼栋布局及一期规划。'],
    ['Harmat Lakópark 第一期项目展示及正式销售于2026年6月12日启动。自该日起，网站及销售团队可提供第一期公寓资料、户型图和报价申请流程的详细信息。', 'Harmat Lakópark 一期于 2026 年 6 月 12 日正式开盘。可在官网或向销售团队查看一期房源信息、户型图，并了解如何询价。'],
    ['奠基仪式及正式销售启动', '项目奠基及正式开盘'],
    ['销售中心开放', '售楼处开放'],
    ['视频记录拍摄当天的施工状态，已去除原声。', '视频实拍为当天施工现场，未保留现场声音。'],
    ['视频记录拍摄时的施工状态，并非已竣工住宅。', '视频为拍摄时的施工现场实录，不代表交付状态。'],
    ['雨露花园10月30日施工现场全景。', '10 月 30 日雨露花园施工现场全景。'],
    ['10月19日现场视频记录钢筋混凝土结构、顶板钢筋和模板施工，并附当天A1–A4各楼栋的施工照片。', '10 月 19 日实拍：钢筋混凝土结构、楼板钢筋施工和支模，另附 A1 至 A4 栋当天的施工照片。'],
    ['10月20日现场视频与A1–A4施工照片，展示墙柱钢筋、顶板模板、顶板钢筋以及顶板混凝土浇筑。', '10 月 20 日现场视频及 A1 至 A4 栋照片：墙柱钢筋施工、楼板支模、楼板钢筋施工和楼板混凝土浇筑。'],
    ['A1与A3的钢筋混凝土结构及模板施工，A2地下室顶板混凝土浇筑，A4与A2的结构施工，以及现场全景。', '实拍包括 A1、A3 栋的钢筋混凝土结构和支模施工，A2 栋地下室顶板混凝土浇筑，A4、A2 栋的结构施工，以及工地全景。'],
    ['真实现场影像，反映拍摄当日状态。配有匈牙利语字幕和合成旁白，已去除现场原声。', '视频记录拍摄当天的施工现场，配有匈牙利语字幕和合成旁白，未保留现场原声。'],
    ['真实现场视频与照片，反映拍摄当日状态。配有匈牙利语字幕和合成旁白，已去除现场原声。', '视频和照片均为当天现场实拍。视频配有匈牙利语字幕和合成旁白，未保留现场原声。'],
    ['先看墙柱和楼板的施工实拍，再到售楼部展厅看饰面材料和卫浴样品。', '视频先记录墙柱与楼板施工，再展示售楼处的饰面材料及卫浴样品。'],
    ['配有匈牙利语旁白和字幕。展厅材料和卫浴为样品，具体配置以对应房源文件为准。', '视频配有匈牙利语旁白和字幕。饰面材料和卫浴为展厅样品，具体配置以所选房源的文件为准。'],
  ]);

  function revise(dictionary, doc, offer) {
    const changes = {};
    for (const [source, previous] of Object.entries(dictionary)) {
      const zh = wording.get(previous);
      if (zh) changes[source] = zh;
    }
    if (doc.location.pathname === '/epitesi-naplo/') {
      changes['A munkagödör megtámasztása'] = '基坑支护';
      for (const node of doc.querySelectorAll('[data-hcu-zh]')) {
        const zh = wording.get(node.getAttribute('data-hcu-zh'));
        if (zh) node.setAttribute('data-hcu-zh', zh);
      }
    }
    prepareChineseSalesCopy(doc, offer);
    syncChineseSalesCopy(doc, offer.end);
    return {...dictionary, ...changes};
  }
  function prepareChineseSalesCopy(doc, offer) {
    const simplify = value => String(value ?? '').replace(/\s+/gu, ' ').trim();
    const set = (node, zh, afterOffer) => {
      if (!node || node.children.length) return;
      node.setAttribute('data-sales-copy-hu', node.textContent);
      node.setAttribute('data-sales-copy-zh', zh);
      if (afterOffer) node.setAttribute('data-sales-copy-after', afterOffer);
      node.setAttribute('data-language-protect', '');
    };
    const exact = (root, selector, map) => {
      if (!root) return;
      for (const node of root.querySelectorAll(selector)) {
        const zh = map[simplify(node.textContent)];
        if (typeof zh === 'string') set(node, zh);
      }
    };
    const captions = {
      '原含税总价': '原含税总价',
      '圣诞含税特惠总价': '圣诞特惠含税总价',
      '原含税单价': '原含税单价',
      '圣诞含税特惠单价': '圣诞特惠含税单价',
      '每套含税总价：': '每套圣诞特惠含税总价：',
      '含税总价': '圣诞特惠含税总价',
      '圣诞特惠截止：': '请于',
      '': '请于',
      '2026年12月31日（含）': '2026年12月31日（含当日）',
      '须在当天或之前完成认购，提交询价不算认购。': '完成认购。提交询价不等于认购。',
      '前完成认购，即可享受圣诞特惠。': '完成认购，即可享受圣诞特惠。',
      '仅提交询价不锁价。': '提交询价不等于认购。',
      '单价按销售面积计算：': '单价按此面积计算：',
      '原价按室内面积 49.46 平方米折算：': '原含税单价（按 49.46 ㎡室内面积折算，仅供参考）：',
      '地面层': '首层',
      '地面以上第 1 层': '首层上一层（1. emelet）',
      '地面以上第 2 层': '首层上二层（2. emelet）',
      'A1-1-L2 和 A1-2-L2 均按 57.36 ㎡销售面积计算，含税单价低于 110 万福林/㎡。':
        '两套均按 57.36 ㎡销售计价面积计算，特惠含税单价低于 110 万福林/㎡。',
      '两套均为一室一厅，每套室内面积 49.46 ㎡，另带 15.81 ㎡阳台。':
        'A1-1-L2 和 A1-2-L2 均为一室一厅，每套室内面积 49.46 ㎡，另有 15.81 ㎡阳台。',
    };
    const promo = doc.querySelector('#harmat-christmas-offer, #harmat-christmas-detail');
    for (const node of promo?.querySelectorAll('[data-hco-zh]') || []) {
      const old = node.getAttribute('data-hco-zh');
      if (!old && !node.closest('.hco-terms')) continue;
      const zh = captions[old] || old.replace(/^销售面积 ([\d.]+) 平方米$/u, '$1 ㎡销售计价面积');
      if (zh !== old) node.setAttribute('data-hco-zh', zh);
    }

    const common = {
      'Lakáskereső': '查找房源', 'LAKÁSKERESŐ': '查找房源',
      'Eladási terület': '销售计价面积', 'Értékesítési terület': '销售计价面积',
      'Alapterület': '室内面积', 'Belső alapterület': '室内面积', 'Erkély': '阳台面积',
      'Szoba': '户型', 'Árinformáció': '房屋总价', 'Egységár': '每平方米单价',
      'Megnézem': '查看详情', 'Vissza a lakáskeresőhöz': '返回房源列表',
      'Helyiséglista': '空间明细', 'Helyiségek és méretek': '各空间及面积',
    };
    const formatRoom = n => `${n} 个房间（含客厅）`;
    const floors = {'Fsz': '首层', '1.': '首层上一层（1. emelet）', '2.': '首层上二层（2. emelet）',
      '3.': '首层上三层（3. emelet）', '4.': '首层上四层（4. emelet）'};
    const verifiedLayout = new Set(['a1-f-l2', 'a1-1-l2', 'a1-2-l2']);
    const activeOffer = code => Date.now() < offer.end && Object.hasOwn(offer.prices, code);
    const path = doc.location.pathname;
    if (path === '/lakaskereso/') {
      exact(doc, 'h1', common);
      const description = [...doc.querySelectorAll('p')].find(el => simplify(el.textContent).startsWith('Válogasson az eladó új építésű lakások között'));
      if (description) {
        const walker = doc.createTreeWalker(description, NodeFilter.SHOW_TEXT);
        for (let node; (node = walker.nextNode());) {
          const old = simplify(node.textContent);
          if (!old) continue;
          if (old.startsWith('Válogasson az eladó új építésű lakások között') && old.endsWith('; a')) {
            const span = doc.createElement('span');
            node.replaceWith(span);
            span.append(node);
            set(span, '查看布达佩斯第十区（Kőbánya）的在售新房。可按楼栋、楼层、房间数、面积、露台或花园查找；');
          } else if (old === 'Finanszírozási tájékoztató') set(node.parentElement, '付款与贷款说明');
          else if (old === 'külön oldalon érhető el.') {
            const span = doc.createElement('span');
            node.replaceWith(span);
            span.append(node);
            set(span, '另见专页。');
          }
        }
      }
      const toolbar = doc.querySelector('.hm-lakas-toolbar');
      exact(toolbar, 'label > span, .hm-lakas-range-field > span', {'Szoba': '房间数（含客厅）', 'Lakás száma': '房号',
        'm² ár tartomány': '每平方米单价范围', 'Négyzetméterár (Ft/m²)': '每平方米单价范围'});
      for (const node of toolbar?.querySelectorAll('select[data-filter="rooms"] option[value]:not([value=""])') || []) {
        if (/^[1-5]$/u.test(node.value)) set(node, formatRoom(node.value));
      }
      for (const card of doc.querySelectorAll('.hm-lakas-grid article[data-query]')) {
        const code = card.dataset.query;
        exact(card, '.hm-lakas-facts small, .hm-lakas-price small, .hm-lakas-actions a', common);
        for (const label of card.querySelectorAll('.hm-lakas-facts small')) {
          const field = label.nextElementSibling;
          if (label.textContent === 'Szoba' && /^[1-5]$/u.test(simplify(field?.textContent))) {
            set(field, verifiedLayout.has(code) && field.textContent === '2' ? '一室一厅' : formatRoom(field.textContent));
          }
          if (label.textContent === 'Terasz / kert' && (code === 'a1-1-l2' || code === 'a1-2-l2')) set(label, '阳台面积');
        }
        if (activeOffer(code) && card.dataset.status === 'current' && Number(card.dataset.price) === offer.prices[code]) {
          set(card.querySelector('.hm-lakas-price small'), '原含税总价 · 圣诞特惠见详情', '房屋总价');
        }
      }
    }

    const match = path.match(/^\/property\/(a[1-4]-(?:f|[1-4])-l\d+)\/$/u);
    if (match) {
      const code = match[1];
      exact(doc, '.harmat-property-hero-grid dt, .harmat-property-room-total > span, .harmat-property-hero-actions a, h2, h3', common);
      for (const pair of doc.querySelectorAll('.harmat-property-hero-grid > div')) {
        const label = pair.querySelector('dt'), value = pair.querySelector('dd');
        const native = simplify(value?.textContent);
        const name = simplify(label?.textContent);
        if (name === 'Szoba') {
          const rooms = native.match(/^([1-5]) szoba$/u);
          if (rooms) set(value, rooms[1] === '2' && verifiedLayout.has(code) ? '一室一厅' : formatRoom(rooms[1]));
        }
        if (name === 'Emelet' && floors[native]) set(value, floors[native]);
        if (name === 'Terasz / erkély' && (code === 'a1-1-l2' || code === 'a1-2-l2')) set(label, '阳台面积');
      }
      if (promo && activeOffer(code)) {
        const overview = doc.querySelector('.harmat-search-summary p');
        const native = simplify(overview?.textContent);
        if (code === 'a1-1-l2' && /49,46 m².*15,81 m².*57,36 m².*(?:elérhető|70 995 750 Ft)\.$/u.test(native)) {
          const facts = 'A1-1-L2 位于 A1 栋首层上一层（1. emelet），为一室一厅。室内面积 49.46 ㎡，另有 15.81 ㎡阳台，销售计价面积 57.36 ㎡。';
          set(overview, facts + '含税总价及特惠条件见上方价格区。', facts + '房屋总价见上方价格区。');
        }
      }
    }

  }

  function syncChineseSalesCopy(doc, end) {
    const nodes = [...doc.querySelectorAll('[data-sales-copy-zh]')];
    if (!nodes.length) return;
    let applied;
    const sync = () => {
      const zh = doc.documentElement.lang === 'zh-Hans';
      const expired = Date.now() >= end;
      const key = zh ? (expired ? 'after' : 'zh') : 'hu';
      if (key === applied) return;
      applied = key;
      for (const node of nodes) {
        const next = node.getAttribute('data-sales-copy-' + key) || node.getAttribute('data-sales-copy-zh');
        if (node.textContent !== next) node.textContent = next;
      }
    };
    new MutationObserver(sync).observe(doc.documentElement, {attributes: true, attributeFilter: ['lang']});
    sync();
    const remaining = end - Date.now();
    if (remaining > 0 && remaining < 2147483647 && nodes.some(node => node.hasAttribute('data-sales-copy-after'))) {
      global.setTimeout(sync, remaining);
      global.addEventListener('pageshow', sync);
    }
  }

  global.HarmatReviewedChineseCopy = Object.freeze({ revise });
})(window);
