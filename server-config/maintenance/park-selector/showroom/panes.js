// The glass in the supplied GLB has no UVs. Measure contiguous pane faces
// using their existing triangle indices; never change vertices or hit tests.
function measurePanes(mesh){
 const g=mesh.geometry,p=g.attributes.position,index=g.getIndex();
 if(g.getAttribute('paneCoords')||!index)return;
 mesh.updateWorldMatrix(true,false);
 const parent=Int32Array.from({length:p.count},(_,i)=>i);
 function root(i){
   while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i]}
   return i;
 }
 for(let k=0;k<index.count;k+=3){
   const a=root(index.getX(k));
   parent[root(index.getX(k+1))]=a;
   parent[root(index.getX(k+2))]=a;
 }
 const world=new V(),bounds=new Map(),output=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){
   const k=root(i);
   if(!bounds.has(k))bounds.set(k,new T.Box3());
   bounds.get(k).expandByPoint(world.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld));
 }
 for(let i=0;i<p.count;i++){
   const {min,max}=bounds.get(root(i));
   const spanX=max.x-min.x,spanZ=max.z-min.z;
   world.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
   if(max.y-min.y>.20&&Math.max(spanX,spanZ)>.13){
     output[i*3]=spanX>spanZ?(world.x-min.x)/spanX:(world.z-min.z)/spanZ;
     output[i*3+1]=(world.y-min.y)/(max.y-min.y);
     output[i*3+2]=.5+.5*Math.sin(Math.floor((min.x+min.z)*.7)*117.13+Math.floor(min.y*.45)*9.83);
   }
 }
 g.setAttribute('paneCoords',new T.BufferAttribute(output,3));
}
