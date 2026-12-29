// Preview the exact mesh used by the click ray, never a screen-space outline.
export function attachBuildingHover({canvas, buildings, plates, pick, draw, active, allowed, phaseHit, live}) {
 const view=canvas.parentElement;
 const variants=new WeakMap();
 let hovered=null,original,frame=0;
 function mark(code,on){
  plates.get(code)?.classList.toggle('lit',on);
  for(const item of document.querySelectorAll('.building[data-pick],#directBlocks [data-direct]')){
   if((item.dataset.pick||item.dataset.direct)===code)item.classList.toggle('lit',on);
  }
 }
 function light(material,available){
  if(!variants.has(material))variants.set(material,{});
  const pair=variants.get(material),key=available?'live':'planned';
  if(!pair[key]){
   // The GLB shares finishes. Clone only the material; keep textures and shaders.
   const m=material.clone();
   m.onBeforeCompile=material.onBeforeCompile;
   m.customProgramCacheKey=material.customProgramCacheKey;
   m.color.multiplyScalar(1.12);
   if(available)m.emissive.setRGB(.25,.155,.037);
   else m.emissive.setRGB(.065,.098,.118);
   pair[key]=m;
  }
  return pair[key];
 }
 function show(code,ground=false){
  const next=code&&allowed(code)?buildings.get(code):null;
  const area=ground&&!next;
  if(hovered===next&&view.classList.contains('in-phase')===area)return;
  view.classList.toggle('in-phase',area);
  if(hovered){
   hovered.material=original;
   mark(hovered.name,false);
   delete canvas.dataset.hoverBlock;
  }
  hovered=next;
  if(next){
   original=next.material;
   next.material=light(original,live.includes(code));
   mark(code,true);
   canvas.dataset.hoverBlock=code;
  }
  draw();
 }
 function clear(){
  cancelAnimationFrame(frame);
  show(null);
 }
 function move(e){
  if(!active()||e.buttons||e.pointerType!=='mouse'){clear();return}
  const x=e.clientX,y=e.clientY;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
   if(!active())return;
   const {code}=pick(x,y,false);
   show(code,!code&&phaseHit(x,y));
  });
 }
 const control=e=>e.target.closest?.('#marks [data-block],#results .building[data-pick],#directBlocks [data-direct]');
 function enter(e){
  const button=control(e);
  if(!button||!active())return;
  const keyboard=e.type==='focusin';
  if(keyboard ? !button.matches(':focus-visible') : e.pointerType!=='mouse'||e.buttons)return;
  cancelAnimationFrame(frame);
  const d=button.dataset;
  show(d.block||d.pick||d.direct);
 }
 function leave(e){
  const button=control(e);
  if(button&&!button.contains(e.relatedTarget))clear();
 }
 document.addEventListener('pointerover',enter);
 document.addEventListener('pointerout',leave);
 document.addEventListener('focusin',enter);
 document.addEventListener('focusout',leave);
 window.addEventListener('blur',clear);
 return {move,clear};
}
