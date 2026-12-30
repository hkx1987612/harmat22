const commonFinishes=SHARED_FINISHES;
let bitmapLoader,wantsFinishes=false,startedFinishes=false;
loader.register(parser=>{
 // Use GLTFLoader's own loader and promise cache, including on iOS Safari.
 // Older TextureLoader paths do not coalesce in-flight image requests.
 if(parser.textureLoader.isImageBitmapLoader){
  bitmapLoader=parser.textureLoader;
  if(wantsFinishes)startFinishes();
 }
 return {name:'HarmatSharedMaps'};
});
function startFinishes(){
 wantsFinishes=true;
 if(!bitmapLoader||startedFinishes||!T.Cache.enabled)return;
 startedFinishes=true;
 for(const url of commonFinishes.urls)bitmapLoader.load(url,undefined,undefined,()=>{});
}
window.h22Finishes=startFinishes;

// Compile only the shared material variants, never draw these empty meshes.
// No extra GLB, images, GPU buffers or draw call for a visitor on the map.
let shaderPrep;
function scheduleShaders(){
 if(!renderer.compileAsync||!renderer.extensions.has('KHR_parallel_shader_compile'))return;
 const begin=()=>{
  if(!visible||document.hidden||activeGesture||dragging||spin||hi.size)return;
  const group=new T.Group(),map=new T.Texture();
  for(const [name,both,glass,base,normal,tangent,alpha] of commonFinishes.profiles){
   const material=glass?new T.MeshPhysicalMaterial():new T.MeshStandardMaterial();
   material.name=name;
   material.vertexColors=true;
   material.side=both?T.DoubleSide:T.FrontSide;
   material.transparent=glass;
   if(glass){
    material.userData.courtCode='A1';
    material.userData.courtOrigin=[0,0];
   }
   if(base)material.map=map;
   if(normal)material.normalMap=map;
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(0),alpha?4:3));
   if(tangent)geometry.setAttribute('tangent',new T.BufferAttribute(new Float32Array(0),4));
   const o=new T.Mesh(geometry,material);
   facade(o,null);
   group.add(o);
  }
  const done=renderer.compileAsync(group,eye,scene).catch(()=>{});
  shaderPrep=()=>done.then(()=>{
   for(const o of group.children){o.geometry.dispose();o.material.dispose()}
   map.dispose();
  });
 };
 if(window.requestIdleCallback)window.requestIdleCallback(begin);
 else setTimeout(begin,60);
}
function retireShaders(){
 if(shaderPrep){shaderPrep();shaderPrep=null}
}
