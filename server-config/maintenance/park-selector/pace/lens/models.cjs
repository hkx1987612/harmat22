// Launch in the isolated park-arrival workspace. Keep the approved binary inputs intact.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),assert=require('node:assert/strict');
const lib=require('node:module').createRequire(path.resolve('../2026-12-27-virtual-v2/glb/tour/pack.cjs'));
const {NodeIO,Logger}=lib('@gltf-transform/core');
const {ALL_EXTENSIONS}=lib('@gltf-transform/extensions');
const {compactPrimitive,prune,weldPrimitive}=lib('@gltf-transform/functions');
const {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier}=lib('meshoptimizer');
const out=path.resolve('lenslab/build');
fs.mkdirSync(out,{recursive:true});
const spec={};
function pack(key,bytes){
 const b=z.gzipSync(bytes,{level:8}),file='line-'+key+'.bin';
 spec[key]=[file,b.length,bytes.length];fs.writeFileSync(path.join(out,file),b);
 console.log(key,b.length);
}
function catalog(){
 const raw=JSON.parse(z.gunzipSync(fs.readFileSync('swift-build/core-plans.bin')));
 assert(raw.units.length===124&&raw.units.every(u=>!u.price&&u.status==='unknown'));
 for(const b of ['A1','A2','A3','A4']){
  const sheets=JSON.parse(z.gunzipSync(fs.readFileSync('swift-build/core-'+b+'.bin')));
  const shapes={};
  for(const u of raw.units.filter(u=>u.b===b)){shapes[u.code]=u.shapes;u.shapes=[]}
  pack(b,JSON.stringify({sheets,shapes}));
 }
 pack('plans',JSON.stringify(raw));
}
const source=n=>z.gunzipSync(fs.readFileSync('web/minute/'+n+'.bin'));
async function main(){
 await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
 const read=async n=>{let doc=await io.readBinary(source(n));doc.setLogger(new Logger(Logger.Verbosity.ERROR));return doc};
 catalog();
 const map=await read('park-2d6a24aeb650');
 const anchors={};let sum=0;
 for(const n of map.getRoot().listNodes()){
  const key=n.getName();
  if(!/^[ABC]\d$/.test(key))continue;
  const prim=n.getMesh().listPrimitives()[0];
  anchors[key]=n.getTranslation();
  // Only simplify the non-hit-test overview proxies. Do not move vertices.
  weldPrimitive(prim);
  const ix=new Uint32Array(prim.getIndices().getArray()),xyz=prim.getAttribute('POSITION').getArray();
  const [trim,err]=MeshoptSimplifier.simplify(ix,xyz,3,Math.floor(ix.length*(key.startsWith('A')?.40:.22)/3)*3,key.startsWith('A')?.0014:.0038,[]);
  assert(trim.length>3000&&err<.005);
  prim.getIndices().setArray(trim);
  compactPrimitive(prim);sum+=trim.length/3;
  const normal=prim.getAttribute('NORMAL');
  normal.setArray(Int8Array.from(normal.getArray(),a=>Math.round(a*127))).setNormalized(true);
  // Align baked proxies to the millimetre. The exact ray-cast mesh is separate.
  let p=prim.getAttribute('POSITION').getArray();
  for(let i=0;i<p.length;i++)p[i]=Math.round(p[i]*1000)/1000;
 }
 console.log('Proxy triangles',sum);
 await map.transform(prune({keepAttributes:true,keepLeaves:true}));
 const bytes=await io.writeBinary(map);
 const test=await io.readBinary(bytes);
 assert(Object.keys(anchors).length===14);
 for(const node of test.getRoot().listNodes()){
  if(node.getName()==='Site_Perimeter')assert.equal(node.getMesh().listPrimitives()[0].getIndices().getCount(),284439);
  if(anchors[node.getName()])assert.deepEqual(node.getTranslation(),anchors[node.getName()]);
 }
 pack('park',bytes);
 // Each block gets its original triangles, UVs and vertex colours. Link the
 // same versioned material images from all four, fetch and decode them once.
 for(const code of ['A1','A2','A3','A4']){
  const doc=await read('detailed-59e4da5083cd');
  for(const n of doc.getRoot().listNodes())if(n.getName()!==code)n.dispose();
  await doc.transform(prune({keepAttributes:true}));
  const buf=Buffer.from(await io.writeBinary(doc)),pos=20+buf.readUInt32LE(12);
  const header=JSON.parse(buf.subarray(20,pos)),bin=buf.subarray(pos+8);
  assert(header.nodes.length===1&&header.nodes[0].name===code);
  const strip=new Set();
  for(const image of header.images){
    const v=header.bufferViews[image.bufferView],src=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
    assert(v.buffer===0&&image.mimeType==='image/webp');
    image.uri='finish-'+require('node:crypto').createHash('sha256').update(src).digest('hex').slice(0,14)+'.webp';
    fs.writeFileSync(path.join(out,image.uri),src);
    strip.add(image.bufferView);delete image.bufferView;
  }
  const views=header.bufferViews,ids=new Map(),parts=[];
  let offset=0;
  header.bufferViews=[];
  views.forEach((v,i)=>{
   if(strip.has(i))return;
   ids.set(i,header.bufferViews.length);
   header.bufferViews.push(v);
   const item=v.extensions?.EXT_meshopt_compression||v;
   assert.equal(item.buffer,0);
   const n=item.byteLength,aligned=Math.ceil(n/4)*4;
   const start=item.byteOffset||0;
   parts.push(bin.subarray(start,start+n),Buffer.alloc(aligned-n));
   item.byteOffset=offset;offset+=aligned;
  });
  for(const a of header.accessors){assert(ids.has(a.bufferView));a.bufferView=ids.get(a.bufferView)}
  header.buffers[0].byteLength=offset;
  const json=Buffer.from(JSON.stringify(header)),padded=Math.ceil(json.length/4)*4;
  const head=Buffer.alloc(padded+28,32);buf.copy(head,0,0,20);
  head.writeUInt32LE(head.length+offset,8);head.writeUInt32LE(padded,12);json.copy(head,20);
  head.writeUInt32LE(offset,20+padded);head.writeUInt32LE(0x004e4942,24+padded);
  assert.equal(header.meshes[0].primitives.reduce((t,p)=>t+header.accessors[p.indices].count/3,0),60956);
  pack('fine'+code,Buffer.concat([head,...parts]));
 }
 fs.writeFileSync(path.resolve('lenslab/bundles.json'),JSON.stringify(spec));
}
main().catch(e=>{console.error(e.message,e.stack.slice(0,520));process.exitCode=1});
