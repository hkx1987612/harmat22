// The Meshopt index order is spatially local. Bound short contiguous ranges
// once, then let Three test the exact triangles in intersected ranges only.
function indexForTaps(group){
 const stride=3*128,local=new T.Ray(),inverse=new T.Matrix4(),point=new V();
 group.traverse(mesh=>{
  const g=mesh.geometry,idx=g?.index;
  if(!mesh.isMesh||!idx||idx.count<3000||g.drawRange.start||g.drawRange.count!==Infinity||
    mesh.isSkinnedMesh||mesh.isInstancedMesh||mesh.morphTargetInfluences||Array.isArray(mesh.material))return;
  const boxes=[],p=g.getAttribute('position');
  for(let i=0;i<idx.count;i+=stride){
   const b=new T.Box3();
   for(let j=i,end=Math.min(i+stride,idx.count);j<end;j++)
     b.expandByPoint(point.fromBufferAttribute(p,idx.getX(j)));
   boxes.push(b.expandByScalar(.0001));
  }
  const exact=mesh.raycast;
  mesh.raycast=function(raycaster,intersections){
   if(g.drawRange.start||g.drawRange.count!==Infinity||g!==this.geometry)
     return exact.call(this,raycaster,intersections);
   local.copy(raycaster.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert());
   // No changed geometry or face numbering, including at a shared wall.
   try{
    for(let i=0;i<boxes.length;){
     if(!local.intersectsBox(boxes[i])){i++;continue}
     const first=i++;
     while(i<boxes.length&&local.intersectsBox(boxes[i]))i++;
     g.setDrawRange(first*stride,Math.min(idx.count,i*stride)-first*stride);
     exact.call(this,raycaster,intersections);
    }
   }finally{g.setDrawRange(0,Infinity)}
  };
 });
}
