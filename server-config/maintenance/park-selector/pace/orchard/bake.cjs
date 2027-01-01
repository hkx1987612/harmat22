// The shadow, turf and bed masks share a texture but use different scales.
// Bake from the existing equipment, never the translated copies in B/C.
const fs=require('node:fs'),path=require('node:path');
const lib=require('node:module').createRequire(path.resolve('../2026-12-27-virtual-v2/glb/tour/pack.cjs'));
const sharp=lib('sharp'),size=384,total=size*size;
const byte=n=>Math.max(0,Math.min(255,Math.round(n)));
const clamp=n=>Math.max(0,Math.min(1,n));
function footprint(positions,index,projection){
 const out=Buffer.alloc(total);
 const corners=[];
 for(let i=0;i<positions.length;i+=3){
  const h=positions[i+1]-.052;
  corners.push([(positions[i]+53.109+h*projection)*size/12,(positions[i+2]+78.513+h*projection*.52)*size/12,h]);
 }
 for(let i=0;i<index.length;i+=3){
  const [x,y,z]=corners[index[i]],[u,v,w]=corners[index[i+1]],[a,b,c]=corners[index[i+2]];
  const high=Math.max(z,w,c);
  if(high<.064||Math.min(z,w,c)>3.3)continue;
  const det=(u-x)*(b-y)-(a-x)*(v-y);
  if(Math.abs(det)<.01)continue;
  const left=Math.max(0,Math.floor(Math.min(x,u,a))),right=Math.min(size-1,Math.ceil(Math.max(x,u,a)));
  const top=Math.max(0,Math.floor(Math.min(y,v,b))),bottom=Math.min(size-1,Math.ceil(Math.max(y,v,b)));
  const value=byte(projection?238:245/(1+Math.max(0,Math.min(z,w,c))*.96));
  for(let j=top;j<=bottom;j++)for(let k=left;k<=right;k++){
   const p=((k+.5-x)*(b-y)-(j+.5-y)*(a-x))/det;
   const q=((j+.5-y)*(u-x)-(k+.5-x)*(v-y))/det;
   if(p>=0&&q>=0&&p+q<=1)out[j*size+k]=Math.max(out[j*size+k],value);
  }
 }
 return out;
}
function turf(){
 let seed=1823303;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const out=Buffer.alloc(total,120);
 // Short, wind-combed groups of blades. Wrap before filtering at the seams.
 for(let i=0;i<23000;i++){
  const x=rand()*size,y=rand()*size,tilt=rand()*2.2-1.1;
  for(let j=0;j<5;j++){
   const a=tilt+rand()-.5,d=1+rand()*5.7,px=x+rand()*5,py=y+rand()*5;
   const light=50+rand()*115;
   for(let k=0;k<d;k++){
    const u=Math.floor(px+k*Math.sin(a)+size)%size,v=Math.floor(py+k*Math.cos(a)+size)%size;
    out[v*size+u]=byte(light+72*k/d);
   }
  }
 }
 return out;
}
function borders(){
 const out=Buffer.alloc(total);
 for(const [x,z,u,v] of require('./beds.cjs')){
  const dx=u-x,dz=v-z;
  for(let i=0;i<total;i++){
   const px=(i%size+.5)*48/size-24-x,pz=(Math.floor(i/size)+.5)*48/size-24-z;
   const d=clamp((px*dx+pz*dz)/(dx*dx+dz*dz));
   const r=Math.hypot(px-d*dx-.14,pz-d*dz-.095);
   out[i]=Math.max(out[i],byte(250*Math.exp(-2.28*r*r)));
  }
 }
 return out;
}
module.exports=async()=>{
 const {NodeIO}=lib('@gltf-transform/core'),{ALL_EXTENSIONS}=lib('@gltf-transform/extensions');
 const {MeshoptDecoder}=lib('meshoptimizer');
 await MeshoptDecoder.ready;
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
 const doc=await io.readBinary(require('node:zlib').gunzipSync(fs.readFileSync('lenslab/build/line-park.bin')));
 const court=doc.getRoot().listNodes().find(n=>n.getName()==='Courtyard_Playground_A');
 const prim=court.getMesh().listPrimitives()[0],p=prim.getAttribute('POSITION').getArray(),index=prim.getIndices().getArray();
 if(p.length!==14770*3||Math.abs(court.getTranslation()[0])>.01)throw Error('Recheck the playground geometry before baking');
 const shade=footprint(p,index,1.04),contact=footprint(p,index,0);
 const blur=(data,sigma)=>sharp(data,{raw:{width:size,height:size,channels:1}}).blur(sigma).greyscale().raw().toBuffer();
 const [core,soft,sky,fall]=await Promise.all([blur(contact,1.6),blur(contact,6.6),blur(contact,13),blur(shade,2.1)]);
 const grass=turf(),edges=borders(),rgb=Buffer.alloc(total*3);
 for(let i=0;i<total;i++){
  rgb[3*i]=byte(.40*core[i]+.37*soft[i]+.24*sky[i]+.39*fall[i]);
  rgb[3*i+1]=grass[i];rgb[3*i+2]=edges[i];
 }
 return sharp(rgb,{raw:{width:size,height:size,channels:3}}).webp({quality:79,effort:5}).toBuffer();
};
if(require.main===module)module.exports().then(data=>process.stdout.write(data));
