const isFiltering=()=>!!(rooms||budget||available);

const lensStore='harmat:selector:v1:';
function recall(k){
 try{return [...new Set(JSON.parse(localStorage.getItem(lensStore+k)||'[]').filter(v=>typeof v==='string'&&byCode(v)))]}catch{return []}
}
function persist(k,ids){try{localStorage.setItem(lensStore+k,JSON.stringify(ids))}catch{}}
let hearts=recall('saved');
compare=recall('compare').slice(0,3).map(byCode);
function setCompare(a){compare=a;persist('compare',a.map(u=>u.code))}
function saveHome(u){
 const on=hearts.includes(u.code);
 const b=item(button(on?t('取消收藏','Törlés a kedvencekből'):t('收藏','Kedvencekhez adás'),Heart,()=>{
   hearts=on?hearts.filter(id=>id!==u.code):[...hearts,u.code];persist('saved',hearts);
   const y=$('results').scrollTop;render();$('results').scrollTop=y
 },false,'heart'),on);b.dataset.heart=u.code;return b
}
window.lensShade=u=>!isFiltering()?0:valid(u)?2:3;
const extra=node('dialog','lens-menu');document.body.append(extra);
extra.onclick=e=>{if(e.target===extra)extra.close()};
function menu(title){
 const body=node('section','lens-body'),top=node('div','pair');
 top.append(node('h2','',title),button(t('关闭','Bezárás'),X,()=>extra.close()));
 body.append(top);extra.replaceChildren(body);extra.setAttribute('aria-label',title);
 return body
}
function showHomes(filtered=false){
 const ids=filtered?units.filter(valid).sort((a,b)=>(a.price??Infinity)-(b.price??Infinity)||a.code.localeCompare(b.code)).map(u=>u.code):
  [...new Set([...hearts,...compare.map(u=>u.code)])];
 const body=menu(filtered?t('符合条件的房源 · '+ids.length,ids.length+' találat'):t('收藏与对比','Kedvencek és összevetés'));
 const seen=node('div','saved-list');
 seen.lang=document.documentElement.lang;
 seen.dataset.filtered=String(filtered);
 for(const id of ids){
  const u=byCode(id),line=row(u);
  line.querySelector('.info').onclick=()=>{extra.close();if(!filtered)resetFilter();choose(u)};
  for(const key of ['.add','.heart']){
   const b=line.querySelector(key),run=b.onclick;b.onclick=()=>{const y=seen.scrollTop;run();showHomes(filtered);extra.querySelector('.saved-list').scrollTop=y}
  }
  seen.append(line)
 }
 if(!ids.length)seen.append(node('p','',filtered?t('暂无已核实的匹配房源','Nincs igazolt találat'):t('暂未收藏房源','Még nincs mentett lakás.')));
 const see=button(t('对比房源','Összevetés')+' ('+compare.length+'/3)',Columns2,()=>{extra.close();dialog('compare')},true,'cta');
 see.disabled=!compare.length;body.append(seen,see);
 if(!extra.open)extra.showModal()
}
function filters(){
 const body=menu(t('筛选在售房源','Elérhető lakások szűrése'));
 const label=t('房间数（含客厅）','Szobák száma nappalival'),pick=node('div','room-choices');
 let chosen=rooms;
 const reset=button(t('重置','Alaphelyzet'),RotateCcw,()=>{resetFilter();extra.close();render()},true);
 const apply=button('',null,()=>{rooms=chosen;budget=+max.value;available=true;if(selected&&!valid(selected))selected=null;railOpen=false;extra.close();render()},true,'cta filter-apply');
 const prices=node('label','lens-max',t('含税总价上限','Legmagasabb bruttó ár')),max=node('select');
 for(const v of [0,...ceilings]){
   max.append(new Option(v?t(v*100+' 万福林',v+' millió Ft'):t('不限','Nincs felső határ'),v*1e6,false,budget===v*1e6))
 }
 prices.append(max);
 const tally=node('div','tally'),actions=node('div','pair');
 actions.append(reset,apply);
 function update(){
  [...pick.children].forEach((b,n)=>item(b,n===chosen));
  const ok=u=>matchesSale(u,chosen,Number(max.value));
  tally.replaceChildren();
  for(const b of active){
   const el=node('div',code===b?'current':'');
   el.append(node('small','',b),node('b','',String(list(b).filter(ok).length)));tally.append(el)
  }
  const total=list(code).filter(ok).length;
  const value=units.some(u=>u.status==='unknown')?t('待核实','Ellenőrzés alatt'):t('显示 '+total+' 套',total+' találat');
  apply.textContent=code+' · '+value;apply.setAttribute('aria-label',apply.textContent);apply.title=apply.textContent
 }
 for(let i=0;i<6;i++)pick.append(button(i?String(i):t('不限','Mind'),null,()=>{chosen=i;update()},true));
 max.onchange=update;
 body.append(node('span','',label),pick,prices,tally,actions);update();extra.showModal()
}
function accessories(){
 if(!document.body.classList.contains('quick-model')||railOpen)return;
 const filter=item(button(t('筛选在售房源','Szűrés'),SlidersHorizontal,filters,false,'lens-action filter-trigger'),isFiltering());
 const fav=button(t('收藏与对比','Kedvencek és összevetés'),Bookmark,()=>showHomes(),false,'lens-action fav-trigger');
 if(hearts.length||compare.length)fav.classList.add('stored');
 const walk=button(t('三维漫游','3D séta'),Box,()=>$('explore').click(),false,'lens-action lens-walk');
 toolsForBlock.querySelector('.quick-toggle').before(filter,fav,walk);
}
function sheetHeader(u){
 const head=$('head'),summary=unitSummary(u);
 const keep=document.activeElement,focused=head.contains(keep);
 const title=t('户型图','Alaprajz')+' · '+u.code;
 const group=node('div','sheet-name');
 group.append(summary.querySelector('.pair'),summary.querySelector('.spec'));
 const zone=$('inner').querySelector('.sheet-zone');
 const close=button(t('关闭','Bezárás'),X,()=>$('modal').close(),false,'sheet-close');
 const saved=saveHome(u),compareButton=addButton(u);
 head.replaceChildren(group,saved,compareButton,close);
 $('modal').setAttribute('aria-label',title);
 if(focused)(keep.classList.contains('heart')?saved:keep.classList.contains('add')?compareButton:close).focus({preventScroll:true});
 if(!zone)return;
 zone.setAttribute('aria-label',title);
 zone.querySelector('img').alt=title;
 $('inner').querySelector('.sheet-controls .purchase').replaceWith(summary.querySelector('.purchase'));
 const labels=[t('缩小','Kicsinyítés'),t('适合窗口','Ablakhoz igazítás'),t('放大','Nagyítás')];
 $('inner').querySelectorAll('.sheet-tools button').forEach((el,i)=>{
  el.title=labels[i];el.setAttribute('aria-label',labels[i]);
 });
}
function largePlan(box,u){
 const zone=node('div','sheet-zone'),bar=node('div','sheet-controls'),img=asset(u.code),tools=node('div','sheet-tools');
 const title=t('户型图','Alaprajz')+' · '+u.code;
 img.alt=title;img.draggable=false;zone.tabIndex=0;zone.setAttribute('aria-label',title);
 let zoom=1,x=0,y=0,last=null,tap=null;
 const points=new window.Map();
 function paint(){
  const w=zone.clientWidth,h=zone.clientHeight,k=Math.min(w/(img.naturalWidth||w),h/(img.naturalHeight||h));
  const clamp=(a,b)=>Math.max(-b,Math.min(a,b));
  x=clamp(x,Math.max(0,(k*zoom*img.naturalWidth-w)/2));
  y=clamp(y,Math.max(0,(k*zoom*img.naturalHeight-h)/2));
  img.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+zoom+')';
  zone.dataset.zoom=zoom.toFixed(2);zone.style.cursor=zoom===1?'zoom-in':'grab';
  if(minus)minus.disabled=zoom<=1;if(plus)plus.disabled=zoom>=6
 }
 function set(next,p={x:0,y:0},origin=p){
  next=Math.max(1,Math.min(6,next));x=p.x+(x-origin.x)*next/zoom;y=p.y+(y-origin.y)*next/zoom;zoom=next;paint()
 }
 function local(e){const r=zone.getBoundingClientRect();return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}}
 function measure(){
  const [a,b]=points.values();if(!b)return a;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))}
 }
 const plus=button(t('放大','Nagyítás'),Plus,()=>set(zoom*1.6),false,'sheet-plus'),
 minus=button(t('缩小','Kicsinyítés'),Minus,()=>set(zoom/1.6),false,'sheet-minus'),
 reset=button(t('适合窗口','Ablakhoz igazítás'),Scan,()=>set(1));
 zone.onpointerdown=e=>{
  zone.setPointerCapture(e.pointerId);points.set(e.pointerId,local(e));last=measure();
  tap=points.size===1?{...last,time:performance.now()}:null
 };
 zone.onpointermove=e=>{
   if(!points.has(e.pointerId))return;points.set(e.pointerId,local(e));
   const p=measure();
   if(tap&&Math.hypot(tap.x-p.x,tap.y-p.y)>7)tap=null;
   set(p.d&&last.d?zoom*p.d/last.d:zoom,p,last);last=p
 };
 let previous;
 zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=e=>{
  if(!points.delete(e.pointerId))return;
  if(e.type==='pointerup'&&tap&&performance.now()-tap.time<300){
   if(previous&&tap.time-previous.time<335&&Math.hypot(tap.x-previous.x,tap.y-previous.y)<36){set(zoom===1?2.45:1,tap);previous=null}
   else previous=tap
  }else previous=null;
  last=measure();tap=null
 };
 zone.onwheel=e=>{e.preventDefault();set(zoom*Math.exp(-e.deltaY*.0025),local(e))};
 zone.onkeydown=e=>{if(['+','=','-','0'].includes(e.key)){e.preventDefault();set(e.key==='0'?1:zoom*(e.key==='-'?.625:1.6))}};
 zone.append(img);tools.append(minus,reset,plus);bar.append(tools,unitSummary(u).querySelector('.purchase'));box.append(zone,bar);
 sheetHeader(u);
 const observer=new ResizeObserver(paint);observer.observe(zone);
 $('modal').addEventListener('close',()=>{
  observer.disconnect();
  if($('modal').open)return;
  $('modal').removeAttribute('aria-label');
  const focus=snippet.querySelector('.quick-thumb')||$('results').querySelector('.thumb');
  if(focus&&u===selected)focus.focus({preventScroll:true});
 },{once:true});
 const source=new Image();source.decoding='async';source.src='hd/'+u.code+'.jpg';
 source.decode().then(()=>{if(zone.isConnected&&$('modal').open){img.onload=paint;img.src=source.src}}).catch(()=>{});
}
