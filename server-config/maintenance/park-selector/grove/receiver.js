// Isolate the baked receiver to the park. The slab, garden and paths
// share world-space UVs, not screen coordinates. No new selectable mesh.
const shadeMask={value:null},bakedOK={value:0};
async function loadReceiver(){
 if(!bakedGarden)return;
 try{
  const map=await new T.TextureLoader().loadAsync(bakedGarden);
  map.flipY=false;map.colorSpace=T.NoColorSpace;map.anisotropy=2;
  shadeMask.value=map;bakedOK.value=1;
 }catch{/* The original shadow map remains active if the atlas is unavailable. */}
}
function lightGround(shader){
 shader.uniforms.soilAtlas=shadeMask;
 shader.uniforms.soilReady=bakedOK;
 shader.fragmentShader='uniform sampler2D soilAtlas; uniform float soilReady;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 grounds=vec2(sitePoint.x+144.,103.-sitePoint.z)/256.;
    float fade=(1.-smoothstep(.455,.499,max(abs(grounds.x-.5),abs(grounds.y-.5))))*soilReady;
    vec3 soil=texture2D(soilAtlas,grounds).rgb*fade;
    float occlusion=smoothstep(.012,.89,soil.r);
    float shelter=smoothstep(.025,.96,soil.g);
    float mixShade=fade*(1.-closeView);
   `)
   .replace('#include <roughnessmap_fragment>',`
     diffuseColor.rgb*=1.-vec3(.46,.395,.32)*occlusion;
     #include <roughnessmap_fragment>
   `);
 // Combine projected penumbrae with full resolution local light rather
 // than darkening the ground a second time. In elevation, the sun moves.
 const chunk=T.ShaderChunk.lights_fragment_begin;
 const shadow=/directLight\.color \*= ([^;\n]+getShadow\( directionalShadowMap[^;\n]+);/;
 if(shadow.test(chunk)){
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',
     chunk.replace(shadow,'directLight.color *= mix(($1),1.-.94*shelter,.83*mixShade);'));
 }
}
