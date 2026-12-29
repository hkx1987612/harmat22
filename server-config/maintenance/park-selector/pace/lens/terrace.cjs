// The park proxies for A2/A3 were reflected without correcting some face
// windings. Work on this LOD only, before GPU upload. Heights are local
// millimetres from the four-block GLB, not screen coordinates.
function orientRoof(o){
 if(o.name!=='A2'&&o.name!=='A3')return;
 const {index,attributes:{position:p,normal:n}}=o.geometry;
 if(!index||!n)return;
 const mirror=o.name==='A2'?-1:1;
 const layer=new Uint8Array(p.count);
 const kind=new Map([
  [9854,1],[9865,1],[10651,1],[10792,1],[10891,1], // housings and service strips
  [9872,2],[10031,2],                            // parapet
  [9355,3],[9365,3],[9454,3],[9455,3],[9463,3], // sloped terrace
  [9461,4],[9466,4],[10520,4],[10564,4],[10571,4] // railing
 ]);
 for(let i=0;i<p.count;i++){
  const y=p.getY(i);
  if(y<9.35||y>10.9||p.getX(i)*mirror<.05||p.getZ(i)*mirror<3.4)continue;
  // The planted mesh (9855/9864) already faces up. Leave it untouched.
  layer[i]=kind.get(Math.round(y*1000))||0;
 }
 const faces=[[],[],[],[],[]],tops=[0,10.78,10.025,9.45,10.56],facing=[0,0,0,0,0];
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),k=layer[a];
  if(!k)continue;
  const b=index.getX(i+1),c=index.getX(i+2);
  if(layer[b]!==k||layer[c]!==k)continue;
  faces[k].push(i);
  if(Math.min(p.getY(a),p.getY(b),p.getY(c))>=tops[k])
   facing[k]+=(p.getZ(a)-p.getZ(b))*(p.getX(b)-p.getX(c))-(p.getX(a)-p.getX(b))*(p.getZ(b)-p.getZ(c));
 }
 const verts=new Set();
 for(let k=1;k<faces.length;k++){
  if(facing[k]>=-.001)continue;
  for(const i of faces[k]){
   const b=index.getX(i+1),c=index.getX(i+2);
   index.setX(i+1,c);index.setX(i+2,b);
   verts.add(index.getX(i)).add(b).add(c);
  }
 }
 for(const i of verts)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));
}
// Only A1-A4 use the measured terrace. Their detail nodes are mirrored;
// share one shader program and pass the orientation per material.
module.exports=(light,replace,code)=>{
 light=replace(light,'export function parkMaterial(o){',orientRoof.toString()+'\nexport function parkMaterial(o){\n orientRoof(o);');
 light=replace(light,"    layer(m,later?'model-planned':'model',",
   "    if(!later)m.userData.roofCode=o.name;\n    layer(m,later?'model-planned':'model',");
 return replace(light,"   if(key==='garden'||key==='walk')lightGround(shader);",`
   if(key==='model'||key==='detail-other'||key==='detail-limestone'||key==='detail-metal'){
     const block=m.userData.roofCode;
     shader.uniforms.roofMirror={value:new T.Vector2(block==='A2'||block==='A4'?-1:1,block==='A3'||block==='A4'?1:-1)};
     const limit=key==='detail-limestone'||key==='detail-metal'?'#define ROOF_HOUSING_ONLY\\n':'';
     shader.vertexShader='varying vec3 roofLocal;\\n'+shader.vertexShader.replace(
       '#include <begin_vertex>','#include <begin_vertex>\\nroofLocal=transformed;');
     shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_pars_fragment>',
       '#include <clipping_planes_pars_fragment>\\n'+limit+${JSON.stringify(code)})
       .replace('#include <color_fragment>','#include <color_fragment>\\ndiffuseColor.rgb=terraceFinish(diffuseColor.rgb,'+(key==='model'?'true':'false')+');');
   }
   if(key==='garden'||key==='walk')lightGround(shader);`);
};
