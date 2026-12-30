// Partition the final indexed wall AFTER both gate openings have been cut.
// Every triangle belongs to one cell. Bounds include all three endpoints,
// including rails spanning cells. No new vertex buffers or camera-time rebuild.
function partitionWall(T,wall){
 if(!wall?.isMesh||wall.isInstancedMesh||!wall.visible||!wall.parent)return;
 const g=wall.geometry;
 if(!g.index||g.groups.length||g.drawRange.start||g.drawRange.count!==Infinity||Array.isArray(wall.material))return;
 const src=g.index.array,p=g.getAttribute('position');
 if(!p||!src.length||src.length%3||wall.children.length)return;
 const cells=new Map(),cellFor=new Uint16Array(src.length/3);
 const size=42;
 for(let j=0;j<src.length;j+=3){
  const first=src[j],x=Math.floor(p.getX(first)*wall.scale.x/size),z=Math.floor(p.getZ(first)*wall.scale.z/size);
  const key=x*1024+z;
  let cell=cells.get(key);
  if(!cell){
   cell={id:cells.size,count:0,box:new T.Box3()};
   cells.set(key,cell);
  }
  cellFor[j/3]=cell.id;
  cell.count+=3;
 }
 if(cells.size<2||cells.size>40)return;
 const parts=[...cells.values()],order=new src.constructor(src.length),v=new T.Vector3();
 let offset=0;
 for(const part of parts){part.start=part.next=offset;offset+=part.count}
 for(let j=0;j<src.length;j+=3){
  const part=parts[cellFor[j/3]];
  for(let k=j;k<j+3;k++){
   const index=src[k];order[part.next++]=index;
   part.box.expandByPoint(v.fromBufferAttribute(p,index));
  }
 }
 const shared=new T.BufferAttribute(order,1);
 const container=new T.Group();
 container.name=wall.name;container.userData=wall.userData;
 container.position.copy(wall.position);container.quaternion.copy(wall.quaternion);container.scale.copy(wall.scale);
 for(const part of parts){
  const shape=new T.BufferGeometry();
  for(const name in g.attributes)shape.setAttribute(name,g.attributes[name]);
  shape.setIndex(shared);shape.setDrawRange(part.start,part.count);
  shape.boundingBox=part.box;
  shape.boundingSphere=part.box.getBoundingSphere(new T.Sphere());
  const mesh=new T.Mesh(shape,wall.material);
  mesh.name='Boundary_'+part.id;mesh.userData.pickable=false;
  mesh.castShadow=wall.castShadow;mesh.receiveShadow=wall.receiveShadow;
  container.add(mesh);
 }
 wall.parent.add(container);
 wall.removeFromParent();
}
module.exports=partitionWall;
