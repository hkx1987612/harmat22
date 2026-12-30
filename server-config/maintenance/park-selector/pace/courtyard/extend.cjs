const path=require('node:path');
const {gunzipSync}=require('node:zlib');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const atelier=require('../atelier/materials.cjs');
const lib=require('node:module').createRequire(path.resolve('../2026-12-27-virtual-v2/glb/tour/pack.cjs'));

// Perspective extrema lie on the convex hull. Keep a few dozen mm points,
// not a scan of 78k vertices on the first input frame. Build-time only.
async function silhouettes(){
 const {NodeIO}=lib('@gltf-transform/core');
 const {ALL_EXTENSIONS}=lib('@gltf-transform/extensions');
 const {MeshoptDecoder}=lib('meshoptimizer');
 const {ConvexHull}=await import(require('node:url').pathToFileURL(lib.resolve('three/addons/math/ConvexHull.js')));
 const {Vector3}=lib('three');
 await MeshoptDecoder.ready;
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
 const doc=await io.readBinary(gunzipSync(fs.readFileSync('lenslab/build/line-park.bin')));
 const result={};
 for(const n of doc.getRoot().listNodes()){
  if(!/^A[1-4]$/.test(n.getName()))continue;
  const attr=n.getMesh().listPrimitives()[0].getAttribute('POSITION');
  const points=Array.from({length:attr.getCount()},(_,i)=>new Vector3().fromArray(attr.getArray(),i*3).multiplyScalar(1000).round());
  const hull=new ConvexHull().setFromPoints(points),outline=new Set();
  for(const face of hull.faces)for(let i=0;i<3;i++)outline.add(face.getEdge(i).head().point);
  assert(outline.size>6&&outline.size<400);
  result[n.getName()]=[...outline].flatMap(p=>p.toArray());
 }
 assert.equal(Object.keys(result).length,4);
 const distance=138;
 return {hulls:result,distance,angles:require('./clearance.cjs')(doc.getRoot().listNodes(),distance)};
}

// Use the very same material pruning as the detail loader. Fail the build
// rather than fetching a finish which is not common to all four blocks.
function finishes(name){
 const bytes=gunzipSync(fs.readFileSync(path.resolve('lenslab/build',name)));
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 atelier({json}).beforeRoot();
 const urls=new Set(),variants=new Map();
 for(const p of json.meshes[0].primitives){
  const m=json.materials[p.material];
  const base=m.pbrMetallicRoughness.baseColorTexture;
  for(const info of [base,m.normalTexture])if(info){
   const url=json.images[json.textures[info.index].extensions.EXT_texture_webp.source].uri;
   assert(/^finish-[a-f0-9]+\.webp$/.test(url));
   urls.add(url);
  }
  const profile=[m.name,!!m.doubleSided,m.alphaMode==='BLEND',!!base,!!m.normalTexture,
    p.attributes.TANGENT!==undefined,json.accessors[p.attributes.COLOR_0].type==='VEC4'];
  variants.set(m.name,profile);
 }
 return {urls:[...urls].sort(),profiles:[...variants.values()].sort()};
}
module.exports=async ({view,fast,option,replace,read,out,save,spec,daylight=false})=>{
 const shared=finishes(spec.fineA1[0]);
 for(const key of ['fineA2','fineA3','fineA4'])assert.deepEqual(finishes(spec[key][0]),shared);
 const park=(a,b)=>{view.park=replace(view.park,a,b)};
 const shade=(a,b)=>{fast['status-light']=replace(fast['status-light'],a,b)};
 const part=file=>option('courtyard/'+file);
 const lens=await silhouettes();
 park(' function fit(){',replace(part('framing.js'),'ELEVATION_GEOMETRY',JSON.stringify(lens))+'\n function fit(){');
 // apply() already swaps just the active proxy for its high-detail mesh.
 park(/ \/\/ Suppress only foreground context[\s\S]*? function sightline\(\)\{[\s\S]*?\n \}\n let painted=/,' let painted=');
 park('  sightline();\n','');
 park('const distance=138;','const distance=elevationDistance;');
 park(/ portrait\.position\.copy\(sheet\.position\)[\s\S]*?portrait\.quaternion\.copy\(sheet\.quaternion\);/,' const framingScale=placeElevation();');
 park('portrait.zoom=sheet.zoom;', 'portrait.zoom=sheet.zoom/framingScale;');
 park('  if(framed)reframe(offset.x,offset.y);',`  tightLens=false;
  if(framed&&compact&&w<620&&!short)fitPhone(w,h,above,fitBottom);
  if(framed)reframe(offset.x,offset.y);`);
 park(' loader.register(atelierMaterials);',' loader.register(atelierMaterials);\n'+
    replace(part('first-draw.js'),'SHARED_FINISHES',JSON.stringify(shared)));
 park(" Promise.all([load('park'),paving()])", " scheduleShaders();\n Promise.all([load('park'),paving()])");
 park('   await warm(g);','   await warm(g);\n   retireShaders();');
 park("   const [g,reflection]=await Promise.all([load('fine'+code),windowViews(code)]);",
      "   startFinishes();\n   const [g,reflection]=await Promise.all([load('fine'+code),windowViews(code)]);");
 // An explicit choice shouldn't wait for the background gesture holdoff.
 const intent='[data-block],[data-building],[data-direct]';
 park("event.target?.closest?.('[data-block]')","event.target?.closest?.('"+intent+"')");
 const wire=read(path.join(out,'wire.js'));
 save('wire.js',replace(wire,"request('fine'+key)","{request('fine'+key);window.h22Finishes?.()}"));
 // Daylight uses the original Madi sun and glazing on both mesh levels.
 // Keep the ground, framing and preloading changes in either finish.
 if(!daylight)applyAfternoon(shade,part);
 applyGround(shade,part);
};

function applyAfternoon(shade,part){
 shade("   if(key.startsWith('detail-')){",
  "   const afternoon="+JSON.stringify(part('sunlight.glsl'))+";\n"+
  "   if(key==='model'||key==='model-planned')shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',afternoon+'\\n#include <opaque_fragment>');\n"+
  "   if(key.startsWith('detail-')){\n    postLight+=afternoon;");
 shade('vec3 glass=vec3(.69,.90,1.02)+.13*pane+.1*sky;', 'vec3 glass=vec3(.94,.82,.83)+.13*pane+.1*sky;');
 shade('vec3(.03,.055,.064)*windowArea*sky;', 'vec3(.22,.122,.069)*windowArea*(.52+.48*sky)*(.44+.68*pane);');
 // Match the pale brick of the scale model on both representations, before
 // the warm key hits the wall. Keep the fine bond, mortar and baked occlusion.
 shade('vec3(.409,.314,.212)*(.99+grain)', 'vec3(.436,.421,.403)*(.99+grain)');
 shade('diffuseColor.rgb=mix(masonry,vec3(.39,.347,.277),joint*detail*.48);',`
     float brickValue=dot(masonry,vec3(.24,.68,.08));
     vec3 silver=vec3(.994,.993,1.)*(brickValue*1.22+.041);
     masonry=mix(silver,masonry,.093);
     diffuseColor.rgb=mix(masonry,vec3(.272,.265,.255),joint*detail*.54);`);
 shade('outgoingLight=outgoingLight*.09+viewGlass*mix(.49,1.,reveal);',`
    float bounce=smoothstep(.02,.84,horizon)*(.54+.46*skyOcclusion);
    vec3 neutral=vec3(dot(viewGlass,vec3(.26,.64,.10)));
    viewGlass=mix(viewGlass,neutral,.36)*vec3(.924,1.,1.);
    viewGlass+=vec3(.037,.038,.033)*(.47+.53*bounce)*revealShade;
    float interior=(.41+.59*smoothstep(.15,.83,variation))*depth*revealShade;
    viewGlass+=vec3(.365,.17,.082)*interior*(1.-fresnel)*(.68+.32*ceiling);
    outgoingLight=outgoingLight*.09+viewGlass*mix(.49,1.,reveal);`);
}

function applyGround(shade,part){
 shade('vec3 soil=texture2D(soilAtlas,grounds).rgb*fade;','vec3 soil=texture2D(soilAtlas,grounds,.84).rgb*fade;');
 shade('float occlusion=smoothstep(.012,.89,soil.r)*(1.-.94*access);',part('penumbra.glsl'));
 shade('float shelter=smoothstep(.15,.83,soil.g)*(1.-access);','float shelter=smoothstep(.04,.96,soil.g)*(1.-access)*mix(1.,.26,cutaway);');
 shade('float blade=smoothstep(.011,.081,diffuseColor.g-diffuseColor.r);',`
 // The base colour outside the street inset contains dark roofs/footprints.
 // Replace only shadowed grass where a foreground block was cut away.
 float chroma=diffuseColor.g-max(diffuseColor.r,diffuseColor.b);
 float lawnEdge=smoothstep(.046,.18,chroma/max(.001,diffuseColor.g));
 float fill=cutaway*max(lawnEdge,1.-smoothstep(.023,.042,diffuseColor.g));
 float skyFill=1.-smoothstep(.055,.17,diffuseColor.g);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.056,.106,.046),fill*skyFill*.96);
 float blade=smoothstep(.011,.081,diffuseColor.g-diffuseColor.r);`);
 shade('vec3 cutGrass=green*',`green*=mix(vec3(.94,1.012,1.035),vec3(1.11,1.042,.931),clamp(.53+sweep+.45*clump,0.,1.));
 green*=1.+closeGrass*(.095*tuft+.105*tuft2);
 vec3 cutGrass=green*`);
}
