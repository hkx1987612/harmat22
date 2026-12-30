import test from 'node:test';
import assert from 'node:assert/strict';
import orientDeck from './orient-deck.cjs';
import atelierMaterials from './materials.cjs';

function roof(name){
 const pts=[],order=[];
 for(const [level,slope,side] of [[15.816,0,-1],[16.851,0,-1],[16.848,.1,1],[17.05,0,1],[9.85,0,1]]){
  const first=pts.length;
  pts.push([0,level,0],[0,level,1],[1,level+slope,0]);
  order.push(first,first+(side>0?1:2),first+(side>0?2:1));
 }
 const read=items=>({getX:i=>items[i][0],getY:i=>items[i][1],getZ:i=>items[i][2]});
 const normals=pts.map((_,i)=>[0,i<6?-1:1,0]);
 const index={count:order.length,getX:i=>order[i],setX:(i,v)=>{order[i]=v}};
 const attributes={position:read(pts),normal:{...read(normals),setXYZ:(i,...v)=>{normals[i]=v}}};
 return {mesh:{name,geometry:{index,attributes}},order,normals};
}

test('reorient the mirrored roof and hatch without flipping correct caps or terrace',()=>{
 const {mesh,order,normals}=roof('A3');
 orientDeck(mesh);
 assert.deepEqual(order,Array.from({length:15},(_,i)=>i));
 assert.ok(normals.every(n=>n[1]===1));
 orientDeck(mesh);
 assert.deepEqual(order,Array.from({length:15},(_,i)=>i));
 for(const name of ['A1','A4','B2','A2_1']){
  const sample=roof(name),before=sample.order.slice();
  orientDeck(sample.mesh);
  assert.deepEqual(sample.order,before);
 }
});

test('only the profiled finish set drops redundant map requests',()=>{
 const json={
   images:['future.webp','finish-959dbcfc0181fb.webp','finish-1b77ea80de7298.webp'].map(uri=>({uri})),
   textures:[0,1,2].map(source=>({extensions:{EXT_texture_webp:{source}}})),
   materials:[
    {extensions:{KHR_materials_specular:{specularTexture:{index:0}}},normalTexture:{index:2}},
    {pbrMetallicRoughness:{metallicRoughnessTexture:{index:1},metallicFactor:.5},normalTexture:{index:2}}
   ]
 };
 const original=structuredClone(json);
 atelierMaterials({json}).beforeRoot();
 assert.deepEqual(json,original);
 json.images[0].uri='finish-6aca9787a219d2.webp';
 atelierMaterials({json}).beforeRoot();
 assert.deepEqual(json.materials[0],{extensions:{},normalTexture:{index:2}});
 assert.deepEqual(json.materials[1],{pbrMetallicRoughness:{metallicFactor:.1957/2,roughnessFactor:.8193}});
});
