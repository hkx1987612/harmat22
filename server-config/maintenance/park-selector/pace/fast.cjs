module.exports=({view,replace,option})=>{
 const sub=(a,b)=>{view.park=replace(view.park,a,b)};
 const ui=(a,b)=>{view.app=replace(view.app,a,b)};
 sub(' function nearBuilding(group){',option('hits.js')+'\n function nearBuilding(group){');
 sub("     facade(o,env);\n    });",`     facade(o,env);
    });
    indexForTaps(group);
    if(!atlases.has(code))atlases.set(code,createAtlas(code,window.tour.units));
    await new Promise(resolve=>setTimeout(resolve,0));`);
 // Do not restore the park hover with a full scene draw in the middle of switching views.
 sub('  clearHover();\n  const changed=next!==id',`  preparing=true;
  try{clearHover()}finally{preparing=false}
  const changed=next!==id`);
 sub(' new ResizeObserver(fit).observe(view);',` new ResizeObserver(()=>{
  if(!visible||!ready||bufferW===view.clientWidth&&bufferH===view.clientHeight)return;
  fit();
 }).observe(view);`);
 sub(/   requestAnimationFrame\(\(\)=>\{\n    if\(visible&&id===code\)\{\n     draw\(\);[\s\S]*?\n   \}\);/,`   requestAnimationFrame(()=>{
    if(visible&&id===code&&painted===code){
     canvas.dataset.painted=code;
     window.dispatchEvent(new Event('blockready'));
    }
   });`);
 // Early user intent starts the same deduplicated detail request the renderer consumes.
 ui(' if(activeBlock())window.stageSheets?.(code);',` if(activeBlock()){
  window.stageSheets?.(code);
  if(mode==='model'&&!ready&&!failure&&window.h22Model)window.h22Model('detailed').catch(()=>{});
 }`);
 ui("e.append(asset(u.code,true),d);",`const miniature=asset(u.code,true);miniature.decoding='async';miniature.fetchPriority='low';
 e.append(miniature,d);`);
 // Start on a quiet frame while the park is in flight, not inside a tap.
 ui("  window.h22Park.then(mount,mount);",`  let started=false,quiet=0,held=false,timer;
  const mark=e=>{
   held=e.type==='pointerdown';
   quiet=performance.now()+320;
  };
  const events=['pointerdown','pointerup','pointercancel','blur'];
  const begin=()=>{
   if(started)return;
   clearTimeout(timer);
   if(quiet>performance.now()||held&&performance.now()<quiet+700){
    timer=setTimeout(begin,75);return;
   }
   started=true;
   for(const event of events)window.removeEventListener(event,mark,true);
   mount();
  };
  for(const event of events)window.addEventListener(event,mark,true);
  window.h22Park.then(begin,begin);
  timer=setTimeout(begin,880);`);
 sub(" async function refine(){",` let detailJob;
 function decodeBlocks(){
  if(!detailJob){
   detailJob=Promise.all([load('detailed'),windowViews()]).then(prepareBlocks);
   detailJob.catch(()=>{detailJob=null});
  }
  return detailJob;
 }
 async function refine(){`);
 sub("if(!future)future=Promise.all([load('detailed'),windowViews()]).then(async ([g])=>{",`if(!future)future=decodeBlocks().then(({g,pendingBlocks})=>{
   for(const [code,block] of pendingBlocks){
    if(block.position.distanceTo(buildings.get(code).position)>.02)throw Error('Block position '+code);
   }
   if(keys.includes(id))renderer.initTexture(atlases.get(id).texture);
   preparing=true;
   try{preview.clear()}finally{preparing=false}
   for(const [code,block] of pendingBlocks)hi.set(code,block);
   scene.add(g);apply();
  }).catch(e=>{console.warn('Detail unavailable',e);hi.clear();future=detailJob=null;apply();window.dispatchEvent(new Event('no-detail'))});
  return future;
 }
 async function prepareBlocks([g]){`);
 sub("if(!block||block.position.distanceTo(buildings.get(code).position)>.02)","if(!block)");
 sub(/   await warm\(g\);\n   preview\.clear\(\);[\s\S]*?\n  return future;/,`   await warm(g);
   return {g,pendingBlocks};`);
 sub("  if(!economy&&visible&&window.h22Model)window.h22Model('detailed').catch(()=>{});", "  if(visible&&(!economy||keys.includes(id)))decodeBlocks();");
 sub(" Promise.all([load('park'),paving()])",` if(!economy&&window.h22Park)decodeBlocks();
 Promise.all([load('park'),paving()])`);
 sub(" async function warm(model){",option('priority.js')+`
 let warmQueue=Promise.resolve();
 function warm(model){
  warmQueue=warmQueue.then(()=>upload(model));
  return warmQueue;
 }
 async function upload(model){`);
 sub("   const shaders=renderer.compileAsync(model,eye,scene);",
    "   await yieldToInput();\n   const shaders=renderer.compileAsync(model,eye,scene);");
 sub("m.map,m.normalMap,m.roughnessMap,m.alphaMap","m.map,m.normalMap,m.roughnessMap,m.metalnessMap,m.specularIntensityMap,m.specularColorMap,m.emissiveMap,m.aoMap,m.alphaMap");
 sub("   await shaders;","   await shaders;\n   await drainUploads();");
 sub("   let start=performance.now();\n   for(const tex of textures){",
    "   let start=performance.now(),pixels=0;\n   for(const tex of textures){");
 sub("    if(performance.now()-start>5){\n     await new Promise(resolve=>setTimeout(resolve,0));",
    "    pixels+=tex.image.width*tex.image.height;\n    if(pixels>=2650000||performance.now()-start>7){\n     pixels=0;await drainUploads();");
 sub("  canvas.dataset.code=id||'';\n  draw();",`  canvas.dataset.code=id||'';
  if(!fine&&keys.includes(id)&&$('stage').dataset.loadingBlock===id&&!$('front').hidden)return;
  draw();`);
 sub("  await warm(scene);", "  await warm(scene);\n  await yieldToInput();");
 sub("  for(const [code,block] of pendingBlocks)hi.set(code,block);","  for(const [code,block] of pendingBlocks)hi.set(code,block);listenToTaps(false);");
 sub("console.warn('Detail unavailable',e);","listenToTaps(false);console.warn('Detail unavailable',e);");
 sub("console.warn('Map unavailable',e);","listenToTaps(false);console.warn('Map unavailable',e);");
};
