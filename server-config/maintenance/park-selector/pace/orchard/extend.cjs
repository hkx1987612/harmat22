const beds=require('./beds.cjs');
module.exports=async({view,fast,option,replace})=>{
 const shade=(a,b)=>{fast['status-light']=replace(fast['status-light'],a,b)};
 const park=(a,b)=>{view.park=replace(view.park,a,b)};
 // Keep libvips isolated from the GLB encoder's native image libraries.
 const texture=require('node:child_process').execFileSync(process.execPath,[require.resolve('./bake.cjs')],{windowsHide:true});
 const uri='data:image/webp;base64,'+texture.toString('base64');
 shade('async function loadReceiver(){',`const orchardMap={value:null},orchardReady={value:0};
async function loadOrchard(){
 try{
  const atlas=await new T.TextureLoader().loadAsync(${JSON.stringify(uri)});
  atlas.wrapS=atlas.wrapT=T.RepeatWrapping;
  atlas.flipY=false;atlas.colorSpace=T.NoColorSpace;
  orchardMap.value=atlas;orchardReady.value=1;
 }catch{/* The shared ground and courtyards are also valid without this detail. */}
}
async function loadReceiver(){`);
 shade('loadReceiver()]);','loadReceiver(),loadOrchard()]);');
 shade('shader.uniforms.streetMap=paths;',`shader.uniforms.streetMap=paths;
   if(key==='play'||key==='garden'){
    shader.uniforms.orchardMap=orchardMap;
    shader.uniforms.orchardReady=orchardReady;
    shader.fragmentShader='uniform sampler2D orchardMap; uniform float orchardReady;\\n'+shader.fragmentShader;
   }
   if(key==='play'){
    // All three share one material. Only A is drawn at the source transform.
    shader.vertexShader='varying float firstGarden;\\n'+shader.vertexShader.replace('#include <project_vertex>',
      'firstGarden=1.-step(.25,length(modelMatrix[3].xz));\\n#include <project_vertex>');
    shader.fragmentShader='varying float firstGarden;\\n'+shader.fragmentShader;
   }`);
 shade('vec3 finishGarden=mix(stone,cutGrass,blade);',option('orchard/lawn.glsl')+'\nvec3 finishGarden=mix(stone,cutGrass,blade);');
 const play=JSON.stringify(option('orchard/play.glsl')).slice(1,-1);
 shade('float baseY=sitePoint.y;','float baseY=sitePoint.y;'+play);
 park('  const h=street?height:',`  const gardenTree=local&&!street&&x> -68.8&&x< -30&&z> -97&&z< -58;
  const h=gardenTree?Math.min(4.95,height*(.98+.15*v)):street?height:`);
 park('  const width=h*(street?', '  const width=h*(gardenTree?.86+.26*u:street?');
 park('  function layer(s,depth,offset,kind,flip){',`  if(gardenTree){
   tint.lerp(new T.Color([0xd1d2b7,0xbccaa4,0xa8c6b8,0xcac89d][species]),.46);
   tint.multiplyScalar(.99+u*.16);
  }
  function layer(s,depth,offset,kind,flip){`);
 park('  if(local&&h>3.1&&!street)layer(',`  if(gardenTree){
   layer(.69,-.118,(v-.5)*width*.61,(species+1)%4,-mirror);
   layer(.53,.105,(u-.5)*width*.52,(species+3)%4,mirror);
  }else if(local&&h>3.1&&!street)layer(`);
 park('const start=pos.length/3,cut=depth?.29:0,bright=depth?.69:1;',
  'const start=pos.length/3,cut=depth?.29:0,bright=depth>0?1.05:depth?.69:1;');
 park('  layer(1,0,0,species,mirror);',`  if(gardenTree)shadow(x+.67*h,z+.352*h,.041,width*.70,-1-species);
  layer(1,0,0,species,mirror);`);
 park('    vec2 p=vShadow.xy;',option('orchard/shadow.glsl')+'\n    vec2 p=vShadow.xy;');
 park('    gl_Position=projectionMatrix*mvPosition;',`    if(treeShape.z<0.){
      mvPosition=root;
      vColor.rgb=color.rgb;
    }
    gl_Position=projectionMatrix*mvPosition;`);
 park('    crownFade=1.-smoothstep','    crownFade=treeShape.z<0.?-1.:1.-smoothstep');
 park('    float a=diffuseColor.a*crownFade;',`    if(crownFade<0.){
      float light=dot(diffuseColor.rgb/max(vec3(.001),vColor.rgb),vec3(.24,.62,.14));
      diffuseColor.rgb=vColor.rgb*(.50+2.55*light);
    }
    float a=crownFade<0.?1.:diffuseColor.a*crownFade;`);
 park(' const geo=new T.BufferGeometry();\n for(const [attr,data,n] of',option('orchard/borders.js').replace('BED_LAYOUT',JSON.stringify(beds))+'\n const geo=new T.BufferGeometry();\n for(const [attr,data,n] of');
};
