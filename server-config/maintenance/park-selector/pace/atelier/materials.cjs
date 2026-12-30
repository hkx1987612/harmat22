// This scene uses a hemisphere only. No direct or environment illumination
// samples the specular intensity maps. Keep the actual glass reflection probe.
// Restrict the optimization to this exact material set, never the park GLB.
function atelierMaterials(parser){
 const source=info=>{
   const t=parser.json.textures?.[info?.index];
   return parser.json.images?.[t?.extensions?.EXT_texture_webp?.source??t?.source]?.uri;
 };
 return {name:'HarmatInteriorFinishes',beforeRoot(){
   const materials=parser.json.materials||[];
   if(!materials.some(m=>source(m.extensions?.KHR_materials_specular?.specularTexture)==='finish-6aca9787a219d2.webp'))return;
   for(const m of materials){
     const ext=m.extensions;
     if(ext?.KHR_materials_specular){
       const url=source(ext.KHR_materials_specular.specularTexture);
       if(!url||url==='finish-6aca9787a219d2.webp'||url==='finish-9ef869225c1ac4.webp')delete ext.KHR_materials_specular;
     }
     // Replace near-flat metal/trim control maps with their sampled linear
     // G/B means. Keep the colour textures and masonry normal maps intact.
     const p=m.pbrMetallicRoughness;
     if(!p)continue;
     const controls=source(p.metallicRoughnessTexture);
     const trim=controls==='finish-959dbcfc0181fb.webp';
     if(!trim&&controls!=='finish-6ff2aad5fcf438.webp')continue;
     p.metallicFactor=(p.metallicFactor??1)*(trim ? .1957:.9965);
     p.roughnessFactor=(p.roughnessFactor??1)*(trim ? .8193:.1846);
     delete p.metallicRoughnessTexture;
     const normal=source(m.normalTexture);
     if(normal==='finish-73c959a6b14324.webp'||normal==='finish-1b77ea80de7298.webp')delete m.normalTexture;
   }
 }};
}
module.exports=atelierMaterials;
