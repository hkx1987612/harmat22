// Private build input: the released meshopt park. Never re-export the detailed picking meshes.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),assert=require('node:assert/strict');
const lib=require('node:module').createRequire(path.resolve('../2026-12-27-virtual-v2/glb/tour/pack.cjs'));
const {NodeIO,Logger}=lib('@gltf-transform/core');
const {ALL_EXTENSIONS}=lib('@gltf-transform/extensions');
const {prune}=lib('@gltf-transform/functions');
const {MeshoptEncoder,MeshoptDecoder}=lib('meshoptimizer');
const building=/^[ABC]\d$/,later=/^[BC]\d$/;
module.exports=async function split(out){
 await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
 const spec=JSON.parse(fs.readFileSync('lenslab/bundles.json'));
 const original=fs.readFileSync('lenslab/build/'+spec.park[0]);
 assert.equal(original.length,spec.park[1]);
 const raw=z.gunzipSync(original);
 const ref=(await io.readBinary(raw)).getRoot().listNodes();
 const byName=new Map(ref.map(n=>[n.getName(),n]));
 assert.equal(byName.size,ref.length);
 for(const key of ['park','outer']){
  const doc=await io.readBinary(raw);
  doc.setLogger(new Logger(Logger.Verbosity.ERROR));
  const root=doc.getRoot();
  for(const n of root.listNodes()){
   if(later.test(n.getName())!==(key==='outer')){n.dispose();continue}
   if(!building.test(n.getName()))continue;
   // These proxies already lie on a millimetre grid. Store integer mm; the
   // runtime expands the same Float32 values before calculating any bounds.
   const p=n.getMesh().listPrimitives()[0].getAttribute('POSITION');
   const a=p.getArray(),mm=Int16Array.from(a,x=>Math.round(x*1000));
   assert(a.every((x,i)=>Math.fround(mm[i]/1000)===x));
   p.setArray(mm);
   n.setScale([.001,.001,.001]);
  }
  await doc.transform(prune({keepAttributes:true,keepLeaves:true}));
  const buf=await io.writeBinary(doc);
  const check=(await io.readBinary(buf)).getRoot().listNodes();
  assert.equal(check.length,key==='outer'?10:ref.length-10);
  for(const n of check){
   const code=n.getName(),before=byName.get(code);
   assert.deepEqual(n.getTranslation(),before.getTranslation());
   assert.deepEqual(n.getRotation(),before.getRotation());
   if(!n.getMesh())continue;
   for(const [i,p] of n.getMesh().listPrimitives().entries()){
    const src=before.getMesh().listPrimitives()[i];
    assert.equal(p.getMaterial().getName(),src.getMaterial().getName());
    for(const att of src.listSemantics()){
     const now=p.getAttribute(att).getArray(),old=src.getAttribute(att).getArray();
     const decoded=building.test(code)&&att==='POSITION'?Float32Array.from(now,v=>v/1000):now;
     assert.equal(decoded.length,old.length);
     assert(decoded.every((x,j)=>x===old[j]),code+' '+att);
    }
    const a=src.getIndices().getArray(),b=p.getIndices().getArray();
    assert(a.length===b.length&&a.every((v,j)=>v===b[j]),code+' indices');
   }
  }
  const bytes=z.gzipSync(buf,{level:9}),file='line-'+key+'.bin';
  fs.writeFileSync(path.join(out,file),bytes);
  spec[key]=[file,bytes.length,buf.length];
 }
 assert(spec.park[1]+spec.outer[1]<original.length);
 console.log('Bytes:',original.length,'=>',spec.park[1],'+',spec.outer[1]);
 return spec;
};
if(require.main===module)module.exports('studio-preview-build').then(spec=>fs.writeFileSync('studio-preview-build/bundles.json',JSON.stringify(spec)));
