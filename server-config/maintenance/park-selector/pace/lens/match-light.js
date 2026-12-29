 // Reuse material variants across filter edits. Never tint the shared GLB
 // materials, the surrounding properties or the detailed picking geometry.
 const parkMaterials=new WeakMap(),variants=new WeakMap();
 function paintMatches(){
  for(const key of keys){
   const count=id?null:plates.get(key)?.dataset.matches;
   const tone=count==null||count==='?'?null:Number(count)>0?'match':'muted';
   buildings.get(key).traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(!parkMaterials.has(mesh))parkMaterials.set(mesh,mesh.material);
    const base=parkMaterials.get(mesh);
    if(!tone){mesh.material=base;return}
    if(!variants.has(base))variants.set(base,{});
    const pair=variants.get(base);
    if(!pair[tone]){
     const m=base.clone();
     m.onBeforeCompile=base.onBeforeCompile;
     m.customProgramCacheKey=base.customProgramCacheKey;
     if(tone==='match'){
      m.emissive.setRGB(.026,.135,.064);
      m.color.multiplyScalar(1.045);
     }else m.color.multiplyScalar(.72);
     pair[tone]=m;
    }
    mesh.material=pair[tone];
   });
  }
 }
