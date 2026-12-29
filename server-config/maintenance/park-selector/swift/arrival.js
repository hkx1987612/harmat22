import {framing} from './framing.js';
import {areas,placePhases} from './phase-labels.js';
import {mountDock} from './dock.js';

window.mountDock=mountDock;
const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
if(self!==top&&!['building','phase','view','unit'].some(k=>query.has(k))){
 window.arrival=firstView();
}
function firstView(){
 const stage=$('stage'),pending=$('pending'),lang=$('lang');
 let selected='',hover='',loaded=false,actions,shot,version=0,finished=false;
 const layer=document.createElement('div');
 layer.id='h22-instant';
 layer.innerHTML='<div class="h22-image"></div><div id="earlyMarks"><div id="earlyPhases"></div></div><div role="status" class="h22-status"></div>';
 stage.prepend(layer);
 const photo=layer.firstChild,marks=$('earlyMarks'),phase=$('earlyPhases'),status=layer.lastChild;
 const buttons=['A1','A2','A3','A4'].map(id=>{
   const b=document.createElement('button');
   b.type='button';b.dataset.building=id;b.className='live';b.textContent=id;
   b.onclick=()=>queue(id);marks.append(b);return b;
 });
 const regions=areas.map((a,i)=>{
   const label=document.createElement(i?'span':'button');
   if(!i){label.type='button';label.onclick=()=>queue('phase');label.dataset.building='phase'}
   label.className='phaseTag area-'+a.key;
   phase.append(label);return {...a,label,i};
 });
 function choose(key){
   if(key==='phase')actions.pick();else actions.change(key);
 }
 function queue(key){
   if(finished){choose(key);return}
   selected=key;
   if(key!=='phase'){
    const img=$('sceneImage');
    img.fetchPriority='high';
    img.src='images/ring-'+key+'-1.webp';
    img.dataset.src=key+'-1';
    window.stageSheets?.(key);
    layer.style.setProperty('--first-view','url("thumb-'+key+'.webp")');
    layer.classList.add('h22-jump');
   }
   paint();launch();
 }
 function launch(){
   if(!actions||!selected||selected==='phase'||finished)return;
   const key=selected;selected='';
   layer.classList.remove('h22-jump');paint();choose(key);
 }
 const sync=mountDock(()=>queue('phase'),queue,()=>actions?.pause());
 function paint(){
   const zh=document.documentElement.lang!=='hu';
   const text=zh?'正在加载':'Betöltés';
   const name=selected==='phase'?(zh?'一期':'I. ütem'):selected;
   status.textContent=selected?name+' · '+text+'…':'';
   const key=selected||hover;
   if(layer.dataset.target!==key)layer.dataset.target=key;
   for(const b of buttons){
     const id=b.dataset.building;
     b.classList.toggle('lit',id===key);
     b.setAttribute('aria-pressed',String(selected===id));
     b.setAttribute('aria-label',id+(zh?' 栋':' épület'));
   }
   for(const b of document.querySelectorAll('#directBlocks [data-direct]'))b.classList.toggle('lit',key===b.dataset.direct);
 }
 function language(cn){
   document.documentElement.lang=cn?'zh-Hans':'hu';
   sync(cn,true);
   if(!actions){
     lang.textContent=cn?'Magyar':'中文';
     $('legend').replaceChildren(document.createElement('small'));
     $('legend').firstChild.textContent=cn?'分期示意 · C1–C4 为暂定楼号':'C1–C4: ideiglenes épületjelölések';
   }
   paint();layout();
 }
 function svgPaths(data){
   const ns='http://www.w3.org/2000/svg';
   const svg=document.createElementNS(ns,'svg');
   svg.setAttribute('aria-hidden','true');
   svg.setAttribute('viewBox','0 0 '+data.mw+' '+data.mh);
   svg.setAttribute('preserveAspectRatio','none');
   const path=(id,d)=>{
     const p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.dataset.building=id;svg.append(p);
   };
   path('phase','M'+data.yard.map(([x,y])=>[x/data.w*data.mw,y/data.h*data.mh].join(' ')).join('L')+'Z');
   data.paths.forEach((d,i)=>path(buttons[i].dataset.building,d));
   let start;
   svg.onpointerdown=e=>{start=[e.clientX,e.clientY,e.target]};
   svg.onpointercancel=()=>{start=null};
   svg.onclick=e=>{
     if(start&&start[2]===e.target&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<7&&e.target.dataset.building)
       queue(e.target.dataset.building);
     start=null;
   };
   return svg;
 }
 function pointAt(e){
   if(e.pointerType!=='mouse'||e.buttons)return;
   const control=e.target.closest?.('[data-building],[data-direct],#pick');
   const key=control?.dataset.building||control?.dataset.direct||(control?.id==='pick'?'phase':'');
   if(key!==hover){hover=key;paint()}
 }
 document.addEventListener('pointerover',pointAt);
 function layout(){
   if(!shot||finished)return;
   const w=stage.clientWidth,h=stage.clientHeight;
   const scale=framing(w,h).scale*2*shot.xs/shot.w;
   const left=(w-shot.w*scale)/2,top=(h-shot.h*scale)/2;
   const pos=([x,y])=>[x*scale+left,y*scale+top,0];
   Object.assign(photo.style,{width:shot.w*scale+'px',height:shot.h*scale+'px',left:left+'px',top:top+'px'});
   const taken=[$('legend').getBoundingClientRect()];
   buttons.forEach((b,i)=>{
     const [x,y]=pos(shot.blocks[i]);
     b.style.left=x+'px';b.style.top=y+'px';
     b.hidden=x<15||x>w-15||y<29||y>h-9;
     if(!b.hidden)taken.push(b.getBoundingClientRect());
   });
   placePhases(phase,regions,w,h,taken,a=>pos(shot.phases[a.i]));
 }
 let profile=-1;
 async function resize(){
   if(finished||!stage.clientHeight)return;
   const key=framing(stage.clientWidth,stage.clientHeight).key;
   if(key===profile)return layout();
   profile=key;
   const check=++version;
   const img=new Image();
   img.alt='';img.fetchPriority='high';
   const file='view-'+key;
   img.src=file+'.webp';
   try{
     const [data]=await Promise.all([fetch(file+'.json',{priority:'high'}).then(r=>r.json()),img.decode()]);
     if(check!==version||finished)return;
     shot=data;photo.replaceChildren(img,svgPaths(data));layout();
     if(!loaded){
       loaded=true;
       layer.dataset.ready='true';
       window.frameElement?.dispatchEvent(new Event('h22:map'));
     }
   }catch{ /* The 3D view and the link to the classic selector remain independent. */ }
 }
 // Keep a press that straddles the first rendered frame on its original
 // target until the browser has dispatched the corresponding click.
 const observer=new ResizeObserver(resize);
 let held=null,grace;
 layer.addEventListener('pointerdown',e=>{
   if(e.isPrimary&&e.target.closest?.('[data-building]')){
     held=e.pointerId;
     clearTimeout(grace);
     grace=setTimeout(release,3500);
   }
 },true);
 function release(e){
   if(held===null||(e&&e.pointerId!==held))return;
   clearTimeout(grace);
   grace=setTimeout(()=>{held=null;finish()},48);
 }
 function finish(){
   if(finished||held!==null||(!window.sceneShown&&!pending.classList.contains('failed')))return;
   finished=true;
   observer.disconnect();ready.disconnect();
   document.removeEventListener('pointerover',pointAt);
   document.removeEventListener('pointerup',release,true);
   document.removeEventListener('pointercancel',release,true);
   const active=document.activeElement?.dataset.building;
   layer.remove();
   document.body.classList.remove('h22-loading');
   for(const b of document.querySelectorAll('#directBlocks .lit'))b.classList.remove('lit');
   if(selected&&actions)choose(selected);
   else if(active)document.querySelector(active==='phase'?'#phaseLayer button':'#marks [data-block="'+active+'"]')?.focus({preventScroll:true});
 }
 window.addEventListener('parkpaint',finish,{once:true});
 const ready=new MutationObserver(finish);
 document.addEventListener('pointerup',release,true);
 document.addEventListener('pointercancel',release,true);
 ready.observe(pending,{attributes:true,attributeFilter:['hidden','class']});
 $('compare').disabled=true;
 document.body.dataset.view='map';
 document.body.classList.add('h22-loading');
 lang.onclick=()=>language(document.documentElement.lang==='hu');
 language(location.hash!=='#hu');
 observer.observe(stage);resize();
 return {
   bind(pick,change,pause){
     actions={pick,change,pause};queueMicrotask(launch);
     return (cn,overview)=>{if(!overview)selected="";if(finished||!overview)sync(cn,overview);else language(cn)};
   }
 };
}
