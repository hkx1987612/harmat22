// Precompile the two GLBs before they can be drawn by an input or inventory event.
module.exports=({park,option,replace})=>{
 const sub=(a,b)=>{park=replace(park,a,b)};
 sub(" async function load(key){",` async function warm(model){
  if(!renderer.compileAsync)return;
  try{
   const shaders=renderer.compileAsync(model,eye,scene);
   const textures=new Set();
   model.traverseVisible(object=>{
    const m=object.material;
    if(!m)return;
    for(const tex of [m.map,m.normalMap,m.roughnessMap,m.alphaMap]){
     if(tex?.isTexture&&tex.image?.width>=512)textures.add(tex);
    }
   });
   await shaders;
   let start=performance.now();
   for(const tex of textures){
    renderer.initTexture(tex);
    if(performance.now()-start>5){
     await new Promise(resolve=>setTimeout(resolve,0));
     start=performance.now();
    }
   }
  }catch(err){
   console.warn('Using regular shader startup',err);
  }
 }
 async function load(key){`);
 sub("paving()]).then(([model])=>{","paving()]).then(async ([model])=>{");
 sub("  ready=true;preparing=true;",`  if(!economy&&visible&&window.h22Model)window.h22Model('detailed').catch(()=>{});
  await warm(scene);
  ready=true;preparing=true;`);
 sub("windowViews()]).then(([g])=>{","windowViews()]).then(async ([g])=>{\n   const pendingBlocks=new Map();");
 sub("hi.set(code,block);","pendingBlocks.set(code,block);");
 sub("for(const [code,group] of hi){","for(const [code,group] of pendingBlocks){");
 sub("   preview.clear();\n   scene.add(g);apply();",`   await warm(g);
   preview.clear();
   for(const [code,block] of pendingBlocks)hi.set(code,block);
   scene.add(g);apply();`);
 sub("  phases.beforeRender(eye,numbered&&!id&&!whole&&!phase,view.clientWidth);",`  eye.updateMatrixWorld();
  phases.beforeRender(eye,numbered&&!id&&!whole&&!phase,view.clientWidth,touchKit?Math.min(lastRatio,fixedW/view.clientWidth):1);`);
 // Use an integral 2:1 crop on Retina screens. No resize or CPU canvas copy.
 sub('phone?1.22:1.35','phone?(touchKit?1.5:1.22):1.35');
 sub('active?390000:2160000','active?(touchKit?535000:390000):2160000');
 sub("   resizeScene(w,h,ratio);", `   if(touchKit){
    $('stage').classList.toggle('is-turning',active);
    canvas.style.imageRendering=active&&ratio>=1.15?'pixelated':'auto';
   }
   resizeScene(w,h,ratio);`);
 sub("  if(!active){rotate(false);return}", `  if(!active){$('stage').classList.remove('is-turning');resetGesture();rotate(false);return}`);
 sub(" function pick(x,y,onlyActive){",` // Park meshes are fixed. Test a cached world bound before detailed windows or rails.
 const bounds=new WeakMap();
 function nearBuilding(group){
   let box=bounds.get(group);
   if(!box){box=new T.Box3().setFromObject(group);bounds.set(group,box)}
   return ray.ray.intersectsBox(box);
 }
 function pick(x,y,onlyActive){`);
 sub(".filter(o=>o.visible);",".filter(o=>o.visible&&nearBuilding(o));");
 // Do not run hover hit tests (or a second full draw) under the drag.
 sub("active:()=>ready&&visible&&!id&&!whole&&!spin","active:()=>ready&&visible&&!id&&!whole&&!spin&&!activeGesture&&!dragging");
 sub("function draw(){if(preparing)return;","function draw(){if(preparing||dragging&&dragFrame)return;");
 sub("function resetGesture(){",`window.addEventListener('blur',()=>{
 if(!dragging)return;
 resetGesture();draw();
});
function resetGesture(){`);
 return park;
};
