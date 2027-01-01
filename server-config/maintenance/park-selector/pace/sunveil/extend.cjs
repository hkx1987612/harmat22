// The landscape has baked occlusion. Limit the live key shadow to A1-A4.
module.exports=({view,fast,replace})=>{
 const park=(from,to)=>{view.park=replace(view.park,from,to)};
 const shade=(from,to)=>{fast['status-light']=replace(fast['status-light'],from,to)};
 park("new T.HemisphereLight('#fcfdff','#b8bdb4',3.04)","new T.HemisphereLight('#eff4ff','#e1e2e8',1.88)");
 park('  sky.intensity=wide?2.68:2.79;','  sky.intensity=wide?1.88:1.96;');
 park(' renderer.shadowMap.enabled=false;',` renderer.shadowMap.enabled=true;
 renderer.shadowMap.autoUpdate=false;
 let shadowBlock;`);
 park(/\/\/ Match the direction already baked into the garden\.[\s\S]*?scene.add\(keyLight\);/,
`const keyLight=new T.DirectionalLight(0xffe6c1,4.12);
keyLight.target.position.set(-49.94,8,-76.55);
keyLight.position.copy(keyLight.target.position).add(new V(-96,84,-11));
const fillLight=new T.DirectionalLight(0xffebce,2.02);
fillLight.position.set(-.26,.04,1);
scene.add(keyLight,keyLight.target,fillLight);
keyLight.castShadow=true;
const shade=keyLight.shadow;
const small=touchKit||navigator.maxTouchPoints>0||innerWidth<960;
const res=Math.min(renderer.capabilities.maxTextureSize,small?1536:3072);
shade.mapSize.set(res,res);
shade.radius=2.15*res/4096;
shade.bias=-.00007;
shade.normalBias=.023*4096/res;
Object.assign(shade.camera,{left:-62,right:62,top:62,bottom:-62,near:40,far:240});
shade.camera.updateProjectionMatrix();`);
 park('  for(const [code,obj] of hi)obj.visible=enhanced||fine&&code===id;',`  for(const [code,obj] of hi)obj.visible=enhanced||fine&&code===id;
  // Refresh once when the detail mesh replaces a proxy, never on orbit.
  const caster=fine?id:null;
  if(shadowBlock!==caster){
   shadowBlock=caster;
   renderer.shadowMap.needsUpdate=true;
  }`);
 park("   if(buildings.size!==4)throw Error('Missing buildings');",`   if(buildings.size!==4)throw Error('Missing buildings');
   scene.traverse(o=>{
    if(o.isMesh)o.castShadow=o.receiveShadow=buildings.get(o.name)===o;
   });`);
 // Match pale brick across overview, planned neighbours and close-ups.
 // Preserve the mortar and the colour variation of individual bricks.
 shade('vec3(.409,.314,.212)*(.99+grain)','vec3(.421,.368,.306)*(.99+grain)');
 shade('diffuseColor.rgb=mix(masonry,vec3(.39,.347,.277),joint*detail*.48);',`float value=dot(masonry,vec3(.24,.68,.08));
     masonry=mix(masonry,vec3(value*1.12+.016),.48);
     diffuseColor.rgb=mix(masonry,vec3(.39,.358,.316),joint*detail*.48);`);
};
