// This cache belongs to one selector instance. Use the actual glTF image
// URI and sampling state, not material names, as names repeat across blocks.
function shareFinishes(parser,scene,allowed,cache){
 const doc=parser.json;
 scene.traverse(o=>{
  if(!o.isMesh)return;
  for(const material of [o.material].flat())for(const field of ['map','normalMap']){
   const map=material[field];
   if(!map?.image||!map.isTexture||map.isCompressedTexture)continue;
   const i=parser.associations.get(map)?.textures;
   const def=doc.textures?.[i];
   const uri=doc.images?.[def?.extensions?.EXT_texture_webp?.source??def?.source]?.uri;
   if(!uri||!allowed.includes(uri))continue;
   const key=JSON.stringify([field,uri,map.channel,map.colorSpace,map.format,map.type,
     map.wrapS,map.wrapT,map.flipY,map.magFilter,map.minFilter,map.generateMipmaps,
     map.premultiplyAlpha,map.anisotropy,map.offset,map.repeat,map.rotation,map.center,map.matrix.elements]);
   const old=cache.get(key);
   if(old)material[field]=old;
   else cache.set(key,map);
  }
 });
}
module.exports=shareFinishes;
