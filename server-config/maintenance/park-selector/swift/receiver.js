// Isolate the baked receiver to the park. The slab, garden and paths
// share world-space UVs, not screen coordinates. No new selectable mesh.
const shadeMask={value:null},bakedOK={value:0};
async function loadReceiver(){
 if(!bakedGarden)return;
 try{
  const map=await new T.TextureLoader().loadAsync(bakedGarden);
  map.flipY=false;map.colorSpace=T.NoColorSpace;map.anisotropy=2;
  shadeMask.value=map;bakedOK.value=1;
 }catch{/* Optional contact texture. */}
}
function lightGround(shader){
 shader.uniforms.soilAtlas=shadeMask;
 shader.uniforms.soilReady=bakedOK;
 shader.fragmentShader='uniform sampler2D soilAtlas; uniform float soilReady;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 d=sitePoint.xz-vec2(-28.11,59.15);
    vec2 ramp=vec2(dot(d,vec2(.99804,.0625)),dot(d,vec2(.0625,-.99804)));
    if(abs(ramp.x)<3.05 && ramp.y>9.52 && ramp.y<27.95)discard;
    vec2 grounds=vec2(sitePoint.x+144.,103.-sitePoint.z)/256.;
    float fade=(1.-smoothstep(.455,.499,max(abs(grounds.x-.5),abs(grounds.y-.5))))*soilReady;
    vec3 soil=texture2D(soilAtlas,grounds).rgb*fade;
    float access=(1.-smoothstep(3.,6.,abs(ramp.x)))*smoothstep(7.,10.,ramp.y)*(1.-smoothstep(28.,32.,ramp.y));
    float occlusion=smoothstep(.012,.89,soil.r)*(1.-.94*access);
   `)
   .replace('#include <roughnessmap_fragment>',`
     diffuseColor.rgb*=1.-vec3(.46,.395,.32)*occlusion;
     #include <roughnessmap_fragment>
   `);
}
