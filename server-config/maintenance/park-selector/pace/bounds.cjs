const path=require('node:path');
const fs=require('node:fs'),zlib=require('node:zlib');
module.exports=function buildRim({lib,approved,parts}){
 const T=require(require.resolve('three',{paths:[lib]}));
 const areas=require(path.join(parts,'phase-labels.js')).areas;
 const area=areas[0],labels={};
 const {place,frameBounds,anchor}=require('./lens.js');
 const {outlinePoints}=require('./outline.mjs');
 // Retrieve the combined limits of A1-A4 from the full model, including
 // rooftop equipment. Leave enough breathing room around parapets.
 const bin=zlib.gunzipSync(fs.readFileSync('web/minute/detailed-59e4da5083cd.bin'));
 const doc=JSON.parse(bin.subarray(20,20+bin.readUInt32LE(12)));
 const box=new T.Box3();
 const blocks=doc.nodes.filter(n=>/^A[1-4]$/.test(n.name));
 if(blocks.length!==4)throw Error('Missing phase I');
 for(const n of blocks){
  if(n.matrix||n.rotation||n.scale)throw Error('Unexpected building transform');
  for(const p of doc.meshes[n.mesh].primitives){
   const b=doc.accessors[p.attributes.POSITION];
   for(const v of [b.min,b.max])box.expandByPoint(new T.Vector3().fromArray(v).add(new T.Vector3().fromArray(n.translation)));
  }
 }
 const rim=area.pts.map(([x,z])=>[x,.16,z]);
 box.expandByScalar(1.3);
 for(const x of [box.min.x,box.max.x])for(const z of [box.min.z,box.max.z])rim.push([x,box.max.y,z]);
 const frames=Array.from({length:12},(_,k)=>{
  const {mix,xs,w,h}=frameBounds(k);
  const c=new T.PerspectiveCamera(360*Math.atan(xs*h/w)/Math.PI,w/h,.21,1600);
  place(c,new T.Vector3(),mix);c.updateProjectionMatrix();c.updateMatrixWorld();
  if(!mix)labels[k]=areas.map(a=>{
   const [x,z]=anchor(a,mix);
   const v=new T.Vector3(x,.16,z).project(c);
   return [+((v.x+1)*w*.5).toFixed(2),+((1-v.y)*h*.5).toFixed(2)];
  });
  const corners=rim.map(p=>new T.Vector3(...p));
  return outlinePoints(corners,c).map(i=>{
    const v=corners[i].project(c);
    return [+((v.x+1)*.5).toFixed(6),+((1-v.y)*.5).toFixed(6)];
  });
 });
 return {rim,frames,labels};
};
