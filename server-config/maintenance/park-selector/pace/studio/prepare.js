// The heavy, non-selectable phase II/III geometry must not block an early tap.
// Commit it off-gesture. An overview is never painted with missing buildings.
let gardenReady=false,estateReady=false,outerJob=null;
function streamOuter(){
 if(outerJob||estateReady||!gardenReady)return;
 outerJob=load('outer').catch(()=>load('outer')).then(mountOuter).catch(error=>{
  // A missing backdrop must not evict an active apartment. Retry on overview.
  if(keys.includes(id)){outerJob=null;return}
  listenToTaps(false);
  console.warn('Map unavailable',error);
  unavailable();
 });
}
function readBuilding(o){
 const code=siteCodes[o.name]||o.name;
 const a=o.geometry.getAttribute('position');
 if(!(a.array instanceof Int16Array)||Math.abs(o.scale.x-.001)>.000001)throw Error('Park scale '+code);
 // Meshopt VEC3 shorts may be aligned to 8 bytes. Never read the padding as X.
 const xyz=new Float32Array(3*a.count);
 for(let i=0;i<a.count;i++){
  xyz[3*i]=a.getX(i)/1000;
  xyz[3*i+1]=a.getY(i)/1000;
  xyz[3*i+2]=a.getZ(i)/1000;
 }
 o.geometry.setAttribute('position',new T.BufferAttribute(xyz,3));
 o.scale.setScalar(1);
 o.geometry.computeBoundingSphere();
 o.geometry.computeBoundingBox();
 o.updateMatrixWorld(true);
 parkMaterial(o);
 o.name=code;
}
function linkBuilding(o){
 const code=o.name;
 if(buildings.has(code))throw Error('Duplicate building '+code);
 buildings.set(code,o);
 const p=o.position.clone();p.y=new T.Box3().setFromObject(o).max.y+.6;
 if(keys.includes(code))p.x+=['A1','A3'].includes(code)?-5.8:5.8;
 coords.set(code,p);
}
function startWhenReady(){
 if(ready||!gardenReady||(!estateReady&&!keys.includes(id)))return;
 ready=true;
 preparing=true;
 try{focus(aim)}finally{preparing=false}
 aim=null;
 apply();
 refine();
}
function addMarkers(){
 for(const code of [...buildings.keys()].sort()){
  if(plates.has(code))continue;
  const el=buttons(code);plates.set(code,el);group.append(el);
 }
}
async function mountOuter(model){
 if(model.children.length!==10)throw Error('Missing context');
 // All materials are warmed off the active scene; guard the commit on user input.
 for(const mesh of model.children){
  if(!mesh.isMesh||!/^([BC])[1-6]$/.test(mesh.name))throw Error('Unexpected context');
  if(activeGesture||dragging||spin)await waitForRest();
  readBuilding(mesh);
  await yieldToInput();
 }
 await waitForRest();
 await warm(model);
 await waitForRest();
 for(const mesh of model.children)linkBuilding(mesh);
 if(buildings.size!==14)throw Error('Park incomplete');
 scene.add(model);addMarkers();estateReady=true;
 if(!ready){startWhenReady();return}
 if(!keys.includes(id)){
  preparing=true;
  try{focus(aim)}finally{preparing=false}
  aim=null;
 }
 apply();
}
async function waitForRest(){
 while(visible&&keys.includes(id)&&(dragging||activeGesture||spin))
   await new Promise(resolve=>setTimeout(resolve,130));
}
