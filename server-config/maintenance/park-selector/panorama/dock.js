import {createElement, Box, ArrowRight, ArrowLeft, ChevronLeft, ChevronRight, Images, Minimize, Maximize, RotateCw} from 'lucide';

const scenes=[
 [2,'园区鸟瞰','A lakópark madártávlatból'],
 [0,'小区入口','Főbejárat'],
 [1,'沿街立面','Utcai homlokzat'],
 [5,'庭院花园','Belső kert'],
 [4,'儿童乐园','Játszótér'],
 [3,'从阳台看庭院','Kilátás az udvarra'],
 [10,'园间小径','Kerti sétány'],
 [9,'首层花园','Földszinti kertrész'],
 [12,'客厅','Nappali'],
 [11,'开放式厨房','Amerikai konyha'],
 [13,'卧室','Hálószoba'],
 [14,'卧室与阳台','Hálószoba erkéllyel'],
 [15,'阳台一角','Erkély'],
 [16,'楼间景观','Kilátás az erkélyről'],
 [7,'顶层露台','Tetőterasz'],
 [6,'花园全景','A kert felülnézetből'],
 [8,'公共绿地','Közös zöldterület'],
 [17,'夜幕下的庭院','Udvar alkonyatkor'],
 [18,'园区夜景','Esti madártávlat']
];

export function mountDock(pick,change,pause,home=false){
 const $=id=>document.getElementById(id);
 const modal=$('visit'),picture=$('picture'),rail=$('reel');
 let zh=true,index=0,request=0,invoker,frame,gesture;
 const t=(a,b)=>zh?a:b;
 const name=i=>scenes[i][zh?1:2];
 const el=(id,icon,label,show=true,tail=false)=>{
   const btn=$(id),svg=createElement(icon);
   svg.setAttribute('aria-hidden','true');
   btn.title=label;btn.setAttribute('aria-label',label);
   btn.replaceChildren(svg);
   if(show){
    const text=document.createElement('span');text.textContent=label;
    if(tail)btn.prepend(text);else btn.append(text);
   }
 };
 const fit=()=>{
   const all=picture.classList.contains('contain');
   $('album').classList.toggle('showAll',all);
   el('fitImage',all?Maximize:Minimize,all?t('铺满画面','Kitöltés'):t('完整效果图','Teljes kép'),false);
   $('fitImage').setAttribute('aria-pressed',String(all));
 };
 function load(i){
   index=(i+scenes.length)%scenes.length;
   const seq=++request;
   const img=new Image();
   img.alt=name(index);img.decoding='async';
   picture.setAttribute('aria-busy','true');
   $('loadHint').textContent=t('加载 4K 原图…','4K kép betöltése…');
   $('place').textContent=img.alt;
   $('counter').textContent=String(index+1).padStart(2,'0')+' / '+scenes.length+'    ·    '+t('项目效果图','Látványterv');
   for(const [k,thumb] of [...rail.children].entries())thumb.setAttribute('aria-current',String(k===index));
   const b=rail.children[index];
   rail.scrollLeft=b.offsetLeft+(b.offsetWidth-rail.clientWidth)/2;
   img.onload=async()=>{
     try{await img.decode()}catch{}
     if(seq!==request||!modal.open)return;
     picture.replaceChildren(img);
     picture.setAttribute('aria-busy','false');$('loadHint').replaceChildren();
   };
   img.onerror=()=>{
     if(seq!==request||!modal.open)return;
     picture.replaceChildren();
     picture.setAttribute('aria-busy','false');
     const retry=document.createElement('button');
     retry.append(createElement(RotateCw),t('重新加载','Újra'));
     retry.onclick=()=>load(index);$('loadHint').replaceChildren(retry);
   };
   img.src='gallery/'+scenes[index][0]+'.jpg';
 }
 function gallery(){
   rail.replaceChildren();
   for(const [i,[id]] of scenes.entries()){
     const btn=document.createElement('button'),img=new Image();
     img.src='gallery/'+id+'.webp';img.alt='';
     btn.type='button';btn.title=name(i);btn.setAttribute('aria-label',name(i));
     btn.append(img);btn.onclick=()=>load(i);rail.append(btn);
   }
   load(index);
 }
 function mode(tour){
   $('galleryTab').setAttribute('aria-pressed',String(!tour));
   $('walkTab').setAttribute('aria-pressed',String(tour));
   $('album').hidden=tour;$('flight').hidden=!tour;$('fitImage').hidden=tour;
   if(tour){
     if(!frame){
       frame=document.createElement('iframe');
       frame.title=t('遨游园区','3D séta');frame.allowFullscreen=true;
       frame.onload=()=>{
         const doc=frame.contentDocument;
         if(!doc)return;
         doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&!doc.fullscreenElement)modal.close()});
         doc.getElementById('homes')?.addEventListener('click',e=>{e.preventDefault();modal.close()});
       };
       frame.src='tour.html?view=walk&pause=1'+t('#zh','#hu');$('flight').append(frame);
     }
   }else{
     const doc=frame?.contentDocument;
     const playing=doc&&['暂停','Szünet'].includes(doc.getElementById('play')?.getAttribute('aria-label'));
     if(playing)doc.getElementById('play').click();
     if(!rail.childElementCount)gallery();
   }
 }
 function open(){
   pause();invoker=document.activeElement;
   el('leave',ArrowLeft,home?t('返回首页','Vissza'):t('返回选房','Vissza'));
   el('galleryTab',Images,t('4K 效果图','4K képek'));
   el('walkTab',Box,t('三维漫游','3D séta'));
   el('prevImage',ChevronLeft,t('上一张','Előző kép'),false);
   el('nextImage',ChevronRight,t('下一张','Következő kép'),false);
   picture.classList.remove('contain');fit();
   document.body.classList.add('visiting');modal.showModal();mode(!home);
   $('leave').focus({preventScroll:true});
 }
 modal.addEventListener('close',()=>{
    document.body.classList.remove('visiting');
    if(home)parent.postMessage('h22:close',location.origin);
    request++;frame?.remove();frame=null;gesture=null;
    picture.replaceChildren();rail.replaceChildren();$('loadHint').replaceChildren();
    invoker?.focus({preventScroll:true});
 });
 $('leave').onclick=()=>modal.close();
 $('galleryTab').onclick=()=>mode(false);
 $('walkTab').onclick=()=>mode(true);
 $('fitImage').onclick=()=>{picture.classList.toggle('contain');fit()};
 $('prevImage').onclick=()=>load(index-1);
 $('nextImage').onclick=()=>load(index+1);
 modal.addEventListener('keydown',e=>{
   if($('album').hidden)return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();load(index+(e.key==='ArrowRight'?1:-1))}
 });
 picture.onpointerdown=e=>{
   if(!e.isPrimary){gesture=null;return}
   picture.setPointerCapture(e.pointerId);gesture=[e.clientX,e.clientY];
 };
 picture.onpointercancel=()=>{gesture=null};
 picture.onpointerup=e=>{
   if(!gesture)return;
   const x=e.clientX-gesture[0],y=e.clientY-gesture[1];gesture=null;
   if(Math.abs(x)>42&&Math.abs(x)>Math.abs(y)*1.5)load(index+(x<0?1:-1));
   else if(Math.abs(x)+Math.abs(y)<7)$('fitImage').click();
 };
 if(home){zh=location.hash!=='#hu';open();return}
 const blocks=document.createElement('div');blocks.id='directBlocks';
 $('phaseInfo').after(blocks);
 for(const id of ['A1','A2','A3','A4']){
   const b=document.createElement('button'),pic=new Image(),label=document.createElement('span');
   b.type='button';b.dataset.direct=id;
   pic.alt='';pic.src='thumb-'+id+'.webp';label.textContent=id;
   b.append(pic,label);b.onclick=()=>change(id);blocks.append(b);
 }
 $('pick').onclick=pick;
 $('explore').onclick=open;
 return (cn,overview)=>{
   zh=cn;
   document.body.classList.toggle('panorama',overview);
   $('dock').hidden=false;
   for(const b of blocks.children)b.setAttribute('aria-label',b.dataset.direct+t(' 栋',' épület'));
   $('phaseInfo').firstElementChild.textContent=t('雨露花园','Harmat Lakópark');
   $('phaseInfo').lastElementChild.textContent=t('布达佩斯第十区 · Harmat utca 22.','Budapest X. kerület · Harmat utca 22.');
   el('pick',ArrowRight,t('开始选房','Lakásválasztás'),true,true);
   el('explore',Box,t('三维漫游','3D séta'));
   if(modal.open){
     el('leave',ArrowLeft,home?t('返回首页','Vissza'):t('返回选房','Vissza'));
     el('galleryTab',Images,t('4K 效果图','4K képek'));
     el('walkTab',Box,t('三维漫游','3D séta'));
     el('prevImage',ChevronLeft,t('上一张','Előző kép'),false);
     el('nextImage',ChevronRight,t('下一张','Következő kép'),false);
     if(rail.childElementCount){
       $('place').textContent=name(index);
       $('counter').textContent=String(index+1).padStart(2,'0')+' / '+scenes.length+'    ·    '+t('项目效果图','Látványterv');
       [...rail.children].forEach((b,i)=>{b.title=name(i);b.setAttribute('aria-label',name(i))});fit();
     }
     const doc=frame?.contentDocument;
     if(doc?.getElementById('lang') && doc.documentElement.lang.startsWith('zh')!==zh)doc.getElementById('lang').click();
   }
   $('brand').title=t('园区全景','A lakópark áttekintése');
   $('brand').setAttribute('aria-label',$('brand').title);
 };
}
