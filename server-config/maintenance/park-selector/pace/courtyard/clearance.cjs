// Bake a minimum viewing angle per bearing from the actual 14 buildings.
// The phone only interpolates this small circular table, even on an early tap.
const assert=require('node:assert/strict');
module.exports=function clearance(nodes,distance){
 const rad=Math.PI/180,grid=512,step=.5;
 const roofs=new Float32Array(grid*grid),ownership=new Uint8Array(grid*grid);
 const sites=[];
 const cell=(x,z)=>Math.round(x/step+260)+grid*Math.round(z/step+280);
 for(const n of nodes){
  if(!/^[ABC][1-6]$/.test(n.getName()))continue;
  const [x0,,z0]=n.getTranslation(),code=n.getName(),samples=new Map();
  const owner=sites.push({x0,z0,code,samples});
  const m=n.getWorldMatrix();
  assert([0,5,10].every(i=>m[i]===1)&&m[12]===x0&&m[14]===z0);
  const attr=n.getMesh().listPrimitives()[0].getAttribute('POSITION');
  for(let i=0;i<attr.getCount();i++){
   const [x,h,z]=attr.getElement(i,[]);
   if(h<.5&&code.startsWith('A'))samples.set(Math.round(x)+','+Math.round(z),[x,z]);
   if(h<8)continue;
   const at=cell(x0+x,z0+z);
   for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
    const index=at+j*grid+k;
    if(h>roofs[index]){roofs[index]=h;ownership[index]=owner}
   }
  }
 }
 assert.equal(sites.length,14);
 const result={};
 for(const [index,{x0,z0,code,samples}] of sites.entries()){
  if(!code.startsWith('A'))continue;
  assert(samples.size>12);
  const profile=Array.from({length:120},(_,i)=>{
   let pitch=0;
   // Ground floor glazing to the lens. A second pass accounts for the
   // shorter horizontal reach of the same orbit at steeper angles.
   for(let pass=0;pass<2;pass++){
    const radius=distance*Math.cos(pitch);
    const x=radius*Math.cos(i*3*rad),z=radius*Math.sin(i*3*rad);
    let slope=0;
    for(const [u,v] of samples.values()){
     const dx=x-u,dz=z-v,length=Math.hypot(dx,dz);
     for(let t=6;t<Math.min(83,length);t+=step){
      const cellId=cell(x0+u+t*dx/length,z0+v+t*dz/length);
      if(!roofs[cellId]||ownership[cellId]===index+1)continue;
      slope=Math.max(slope,((roofs[cellId]-1.5)*length/t+1.5-7)/radius);
     }
    }
    pitch=Math.max(pitch,Math.atan(slope));
   }
   return Math.min(54,pitch/rad);
  });
  // Spread the approach over the corners; no step at north or a roof edge.
  const envelope=profile.map((_,i)=>Math.max(...profile.map((v,j)=>{
   const gap=Math.min(Math.abs(i-j),120-Math.abs(i-j));
   return v-3.3*gap;
  })));
  result[code]=envelope.map((v,i)=>Math.ceil((envelope[(i+118)%120]+2*envelope[(i+119)%120]+
    3*v+2*envelope[(i+1)%120]+envelope[(i+2)%120])/9));
 }
 return result;
};
