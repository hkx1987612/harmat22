(() => {
  const host = document.getElementById('harmat-inquiry-report');
  if (!host || host.shadowRoot) return;
  const root = host.attachShadow({mode:'open'});
  root.appendChild(host.querySelector('template').content.cloneNode(true));
  const snapshot = JSON.parse(host.dataset.snapshot);
  const ratio = (a,b) => b > 0 ? a / b : null;
  function metrics(arr, by='rate') {
    const transitions = arr.slice(1).map((count,i) => ({
      index:i, count, lost:arr[i]-count, rate:ratio(arr[i]-count,arr[i]), kept:ratio(count,arr[i])
    }));
    const max=Math.max(0,...transitions.filter(t=>t.rate!==null).map(t=>t[by]));
    return {transitions,conversion:ratio(arr[3],arr[0]),worst:transitions.filter(t=>max>0 && t[by]===max)};
  }
  function report(size) {
    const days=[];
    const bucket = date => ({date,mobile:[0,0,0,0],desktop:[0,0,0,0],direct:[0,0],other:0,missing:0,pending:0});
    const total=bucket('total');
    const end=Date.parse(snapshot.today+'T12:00:00Z');
    for(let i=0;i<size;i++) {
      const date=new Date(end-i*86400000).toISOString().slice(0,10);
      if (date<snapshot.first) break;
      const row=snapshot.days[date] || bucket(date);
      days.push(row);
      for(const d of ['mobile','desktop','direct']) row[d].forEach((v,j)=>total[d][j]+=v);
      for(const d of ['other','pending','missing']) total[d]+=row[d];
    }
    return {days,total};
  }
  const $=s=>root.querySelector(s);
  const lang=host.lang;
  let by='rate',filter='both',range=7;
  const copy={
    zh:{title:'询价转化漏斗',date:'布达佩斯时间',range:n=>n+' 天',csv:'导出明细',period:'统计周期',
      labels:['查看房源详情','打开询价窗口','开始填写','成功保存'],short:['详情访问','打开询价','开始填写','保存成功'],top:['详情访问','打开询价','开始填写','保存成功'],
      names:['手机端','电脑端'],all:'全部',unit:'按会话去重',conversion:'整体转化率',comp:'手机与电脑对比',rate:'按流失率',lost:'按流失量',daily:'每日明细',
      cols:['步骤','会话数','环节转化率','流失量','流失率'],timeline:'日期',allDays:'合计',defs:'统计口径与限制',direct:'直接询价成功',maxRate:'流失率最高',maxLost:'流失量最大',lostWord:'流失',zero:'暂无可比较的流失',newest:'该环节样本少于 20 次',
      notes:['按布达佩斯时间，以首次进入漏斗的日期归组。同一标签页连续 30 分钟无漏斗活动后结算，重复查看和反复开窗不重复计数。不同设备、标签页不合并为同一人。','只统计同意分析的访问。手机与电脑按首次进入时的设备区分；平板和无法识别的设备不强行归类。','按顺序统计在售房源详情、打开询价、首次主动填写、系统确认保存。预填房号、点提交、报错、垃圾拦截和重复成功回调不会增加成功次数。','每一步的流失量＝上一步会话数减本步会话数；流失率＝流失量除以上一步会话数。整体转化率＝成功保存会话数除以详情访问会话数。分母为零时显示“—”。','直接打开询价窗口且没有先看详情的会话单列。缺少填写事件的保存不会补算为漏斗转化。成功保存不代表去重有效客户、销售确认或实际到访，流失位置也不等于流失原因。'],
      foot:(a,b,c)=>'未经过详情页的成功询价：手机 '+a+' 次，电脑 '+b+' 次，单独统计。另有 '+c+' 次平板或设备不明会话，均未计入上方漏斗。'},
    hu:{title:'Érdeklődési tölcsér',date:'Budapesti idő',range:n=>n+' nap',csv:'CSV letöltése',period:'Időszak',
      labels:['Lakás adatlapja','Űrlap megnyitása','Kitöltés elkezdése','Sikeres mentés'],short:['Adatlap','Megnyitás','Kitöltés','Mentés'],top:['Adatlap','Megnyitás','Kitöltés','Sikeres mentés'],
      names:['Mobil','Számítógép'],all:'Összes',unit:'munkamenet',conversion:'Teljes arány',comp:'Eszközök szerint',rate:'Kiesési arány',lost:'Kiesések száma',daily:'Napi bontás',
      cols:['Lépés','Alkalom','Továbbjutás','Kiesés','Kiesési arány'],timeline:'Dátum',allDays:'Összesen',defs:'Mérési szabályok és korlátok',direct:'Közvetlen mentés',maxRate:'Legnagyobb arányú kiesés',maxLost:'Legtöbb kiesés',lostWord:'Kiesés',zero:'Nincs mérhető kiesés',newest:'Kevesebb mint 20 alkalom',
      notes:['A kezdőnapot budapesti idő szerint számítjuk. Egy lapon 30 perc tétlenség után lezárul a munkamenet. Az ismételt megnyitások nem számítanak új lépésnek.','Csak az elemzéshez hozzájáruló látogatások szerepelnek. A táblagépeket és az ismeretlen eszközöket külön kezeljük.','Az elérhető lakás adatlapját követi az űrlap megnyitása, az első kézi adatbevitel és a visszaigazolt mentés. A kattintás, a hiba és az ismételt visszajelzés nem új mentés.','A kiesési arány alapja az előző lépés. A teljes arány a mentéssel zárult és az adatlapot megnyitó munkamenetek hányadosa. Nulla nevezőnél: „—”.','Az adatlap nélküli mentéseket külön mutatjuk. A kitöltési jel nélküli mentés nem tölcsérkonverzió. A mentés nem azonos az ellenőrzött vásárlási szándékkal vagy a személyes látogatással.'],
      foot:(a,b,c)=>'Külön számolva: mentés adatlap nélkül mobilról '+a+', számítógépről '+b+'. Táblagép vagy ismeretlen eszköz: '+c+' munkamenet.'}
  };
  const n=x=>x.toLocaleString(lang==='zh'?'zh-CN':'hu-HU');
  const pct=(x,d=1)=>x==null?'—':(100*x).toFixed(d).replace('.',lang==='zh'?'.':',')+'%';
  const ns=['mobile','desktop'];
  function series(row,device) {
    return device==='both'?row.mobile.map((x,i)=>x+row.desktop[i]):row[device];
  }
  function card(row,k,t) {
    const v=row[ns[k]], m=metrics(v,by), note=m.worst.map(w=>{
      const i=w.index;
      return '<strong>'+t.short[i]+' → '+t.short[i+1]+'</strong> · '+t.lostWord+' '+n(w.lost)+' ('+pct(w.rate)+')'+(v[i]<20?' · '+t.newest:'');
    }).join('<br>');
    const body=v.map((count,i)=>{
      const s=m.transitions[i-1];
      return '<tr class="'+(m.worst.includes(s)?'worst':'')+'"><td>'+t.labels[i]+'<div class="bar"><i style="width:'+((ratio(count,v[0])||0)*100)+'%"></i></div></td><td>'+n(count)+'</td><td>'+pct(s?.kept)+'</td><td>'+(s?n(s.lost):'—')+'</td><td>'+pct(s?.rate)+'</td></tr>';
    }).join('');
    return '<section class="device" style="--accent:'+(k?'var(--blue)':'var(--green)')+'"><div class="row"><h3 class="title">'+(k?'<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"></rect><line x1="8" x2="16" y1="21" y2="21"></line><line x1="12" x2="12" y1="17" y2="21"></line></svg>':'<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"></rect><path d="M12 18h.01"></path></svg>')+t.names[k]+'</h3><div class="overall">'+t.conversion+'<strong>'+pct(m.conversion,2)+'</strong></div></div><table aria-label="'+t.names[k]+'"><thead><tr>'+t.cols.map(a=>'<th>'+a+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table><div class="insight"><svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 17 13.5 8.5 8.5 13.5 2 7"></polyline><polyline points="16 17 22 17 22 11"></polyline></svg><div>'+(note?(by==='rate'?t.maxRate:t.maxLost)+'<br>'+note:t.zero)+'</div></div></section>';
  }
  function tableRow(row,device,t) {
    const v=series(row,device);
    const dir=device==='both'?row.direct[0]+row.direct[1]:row.direct[ns.indexOf(device)];
    return [row.date==='total'?t.allDays:row.date,...v,pct(ratio(v[3],v[0]),2),dir];
  }
  function render() {
    const t=copy[lang], {days,total}=report(range);
    const v=series(total,'both');
    for(const [id,key] of Object.entries({heading:'title',daily:'daily',comparison:'comp',definitions:'defs'}))$('#'+id).textContent=t[key];
    $('#dates').textContent=days[days.length-1].date+' – '+days[0].date+' · '+t.date;
    const info=[];
    if (days[days.length-1].date === snapshot.first) {
      info.push(lang==='zh'?'统计开始于 '+snapshot.start+'，首日不满一天。':'Mérés kezdete: '+snapshot.start+'. Az első nap nem teljes.');
    }
    if (!v[0]) info.push(lang==='zh'?'暂无已结算的详情访问，暂不判断流失。':'Még nincs lezárt adatlap-látogatás.');
    if (total.pending) info.push(lang==='zh'?'未结算会话：'+total.pending:'Folyamatban: '+total.pending);
    if (total.missing) info.push(lang==='zh'?'已保存但缺少填写事件：'+total.missing:'Mentés kitöltési jel nélkül: '+total.missing);
    $('#sampling').textContent=info.join(' · ');
    $('#range').setAttribute('aria-label',t.period);
    $('#range').innerHTML=[7,14,30].map(a=>'<option value="'+a+'" '+(a===range?'selected':'')+'>'+t.range(a)+'</option>').join('');
    $('#export span').textContent=t.csv;
    $('#notes').innerHTML=t.notes.map(s=>'<p>'+s+'</p>').join('');
    $('#direct').textContent=t.foot(...total.direct,total.other);
    $('#metrics').innerHTML=v.map((x,i)=>'<div class="metric"><div class="statlabel">'+['<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>','<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M3 9h18"></path><path d="m15 14-3 3-3-3"></path></svg>','<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"></path><path d="m15 5 3 3"></path></svg>','<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path></svg>'][i]+t.top[i]+'</div><strong>'+n(x)+'</strong><small>'+(i===0?t.unit:(i===3?t.conversion+' '+pct(ratio(x,v[0]),2):t.cols[2]+' '+pct(ratio(x,v[i-1]))))+'</small></div>').join('');
    $('#devices').innerHTML=ns.map((_,k)=>card(total,k,t)).join('');
    root.querySelectorAll('[data-mode]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.mode===by));b.textContent=t[b.dataset.mode]});
    root.querySelectorAll('[data-device]').forEach(b=>{const d=b.dataset.device;b.setAttribute('aria-pressed',String(d===filter));b.textContent=d==='both'?t.all:t.names[ns.indexOf(d)]});
    const heads=[t.timeline,...t.short,t.conversion,t.direct];
    const tr=r=>'<tr>'+tableRow(r,filter,t).map((x,i)=>'<td data-label="'+heads[i]+'">'+(typeof x==='number'?n(x):x)+'</td>').join('')+'</tr>';
    $('#table').innerHTML='<thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+days.map(tr).join('')+'</tbody><tfoot>'+tr(total)+'</tfoot>';
  }
  $('#range').onchange=e=>{range=Number(e.target.value);render()};
  root.querySelectorAll('[data-device]').forEach(b=>b.onclick=()=>{filter=b.dataset.device;render()});
  root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{by=b.dataset.mode;render()});
  $('#export').onclick=()=>{
    const t=copy[lang], rows=[[t.timeline,lang==='zh'?'设备':'Eszköz',...t.short,t.conversion,t.direct]];
    for(const day of report(range).days)ns.forEach((d,i)=>{
      if(filter!=='both' && filter!==d)return;
      const [date,...rest]=tableRow(day,d,t);
      rows.push([date,t.names[i],...rest]);
    });
    const blob=new Blob(['\ufeff'+rows.map(r=>r.map(x=>'"'+x+'"').join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);link.download='Harmat-funnel-'+snapshot.today+'-'+filter+'-'+range+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  render();
})();
