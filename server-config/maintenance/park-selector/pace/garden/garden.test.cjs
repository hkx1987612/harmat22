const test=require('node:test');
const assert=require('node:assert/strict');
const share=require('./surfaces.cjs');

test('share glTF finish maps only with equal sampling and source',()=>{
 const cache=new Map(),urls=['finish-base.webp','finish-other.webp'];
 function visit(uri,variation={},slot='map'){
  const tex={isTexture:true,image:{},channel:0,matrix:{elements:[1,0,0,0,1,0,0,0,1]},...variation};
  const parser={associations:new Map([[tex,{textures:0}]]),json:{
    textures:[{extensions:{EXT_texture_webp:{source:0}}}],images:[{uri}]}};
  const material={[slot]:tex};
  share(parser,{traverse:visit=>visit({isMesh:true,material})},urls,cache);
  return material[slot];
 }
 const mapped=visit(urls[0]);
 assert.equal(visit(urls[0]),mapped);
 assert.notEqual(visit(urls[1]),mapped);
 assert.notEqual(visit(urls[0],{channel:1}),mapped);
 assert.notEqual(visit(urls[0],{colorSpace:'srgb'}),mapped);
 assert.notEqual(visit(urls[0],{},'normalMap'),mapped);
 assert.notEqual(visit('private.webp'),visit('private.webp'));
 assert.notEqual(visit(urls[0],{},'aoMap'),visit(urls[0],{},'aoMap'));
});

test('responsive crop keeps ID scale, perspective and original framing on landscape',async()=>{
 const base=await import('../lens.js'),garden=await import('./lens.js');
 for(const [w,h] of [[320,512],[393,600],[430,800],[768,877],[1024,640],[1440,758]]){
  const before=base.framing(w,h),after=garden.framing(w,h);
  assert.equal(after.fov,before.fov);assert.equal(after.key,before.key);
  assert.equal(after.mix,before.mix);
  assert.ok(Math.abs(after.scale/before.scale-after.zoom/before.zoom)<1e-10);
  if(w>h)assert.deepEqual(before,after);
  else assert.ok(after.zoom>before.zoom&&after.zoom<=1.09*before.zoom);
 }
});
