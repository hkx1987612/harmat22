 const details=new Map();
 let glass,court;
 async function refine(){
  if(!keys.includes(id)||!visible||hi.has(id))return;
  const code=id;
  if(details.has(code))return details.get(code);
  const job=prepare(code).catch(e=>{
    details.delete(code);
    console.warn('Detail unavailable',e);
    if(id===code&&visible)window.dispatchEvent(new Event('no-detail'));
  });
  details.set(code,job);
  return job;
 }
 async function prepare(code){
   if(!glass)glass=windowViews().catch(e=>{glass=null;throw e});
   const [g]=await Promise.all([load('fine'+code),glass]);
   await yieldToInput();
   const block=g.getObjectByName(code);
   if(!block||buildings.has(code)&&block.position.distanceTo(buildings.get(code).position)>.02)throw Error('Block position '+code);
   if(!court)court=courtyard();
   block.traverse(o=>{
    if(!o.isMesh)return;
    if(o.material.transparent){
     measurePanes(o);o.material=o.material.clone();
     o.material.userData.courtCode=code;
     o.material.userData.courtOrigin=[block.position.x,block.position.z];
    }
    facade(o,court);
   });
   await yieldToInput();
   indexForTaps(block);
   const atlas=createAtlas(code,window.tour.units);
   atlases.set(code,atlas);
   await warm(g);
   renderer.initTexture(atlas.texture);
   if(ready&&visible&&id===code){
    preparing=true;try{preview.clear()}finally{preparing=false}
   }
   block.visible=false;
   hi.set(code,block);
   scene.add(g);
   if(ready&&id===code&&visible)apply();
 }
