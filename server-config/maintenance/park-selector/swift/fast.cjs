module.exports=({park,app,modules,option,replace})=>{
 modules.apartments=option('apartments.js');
 let s=modules.selection;
 s=replace(s,'if(!outlines.has(key)){','if(!outlines.has(key)&&sheets[key]){');
 modules.selection=replace(s,"d:outlines.get(key),fill:","d:outlines.get(key)||'',fill:");
 app=replace(app,'function stage(){',option('instant.js')+'\nfunction stage(){');
 app=replace(app,' if(mode===\'photo\')photo.draw',' pendingView(common);\n if(mode===\'photo\')photo.draw');
 app=replace(app,' tools();renderer?.refresh()',' tools()');
 // Register controls and synchronize public inventory independently of
 // WebGL initialization. Launch the renderer in the current selection.
 const startup=app.match(/^renderer=park\(.*\);$/m)?.[0];
 if(!startup)throw Error('Missing selector entry');
 app=replace(app,startup,`const bootPark=()=>{${startup}};
 if(window.h22Park&&window.arrival){
  const mount=()=>{bootPark();if(renderer)stage()};
  window.h22Park.then(mount,mount);
 }else bootPark();`);
 const sub=(a,b)=>{park=replace(park,a,b)};
 sub("const done=()=>{$('pending').hidden=true}", "const done=()=>{if(window.sceneShown)return;window.sceneShown=true;$('pending').hidden=true;window.dispatchEvent(new Event('parkpaint'))}");
 sub("hi.clear();future=null;apply()","hi.clear();future=null;apply();window.dispatchEvent(new Event('no-detail'))");
 // Avoid full-resolution intermediate draws during camera setup on touch.
 sub(' function draw(){',' let preparing=false;\n function draw(){if(preparing)return;');
 sub('  ready=true;focus(aim);aim=null;apply();','  ready=true;preparing=true;try{focus(aim)}finally{preparing=false}aim=null;apply();');
 sub('if(ready){if(changed||aim)focus(aim);aim=null;apply();refine()}','if(ready){preparing=true;try{if(changed||aim)focus(aim)}finally{preparing=false}aim=null;apply();refine()}');
 // Swap the active blocks themselves only on devices with a low memory budget.
 // Never swap the detailed facade used by the home raycaster.
 sub("  sightline();",`  if(!id&&!whole&&hi.size===4){
   const cheap=economy&&(dragging||spin);
   for(const block of hi.values())block.visible=!cheap;
  }
  sightline();`);
 sub(' view.append(canvas);'," view.append(canvas);\n"+option('present.js'));
 sub("  renderer.render(scene,eye);",`  renderer.render(scene,eye);
  if(id&&hi.get(id)?.visible&&painted!==id){
   painted=id;
   const code=id;
   requestAnimationFrame(()=>{
    if(visible&&id===code){
     draw();
     requestAnimationFrame(()=>{if(visible&&id===code){canvas.dataset.painted=id;window.dispatchEvent(new Event('blockready'))}});
    }
   });
  }`);
 sub(" let preparing=false;", " let painted=null,preparing=false;");
 sub("  phase=firstPhase;", "  if(changed){painted=null;delete canvas.dataset.painted}\n  phase=firstPhase;");
 sub('   renderer.setDrawingBufferSize(w,h,ratio);','   resizeScene(w,h,ratio);');
 sub(' const box=canvas.getBoundingClientRect();',' const box=view.getBoundingClientRect();');
 sub('  const rect=canvas.getBoundingClientRect();','  const rect=view.getBoundingClientRect();');
 return {app,park};
};
