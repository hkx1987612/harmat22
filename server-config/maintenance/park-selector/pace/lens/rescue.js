// Do not expand an exact hit into a neighbouring unit. Rescue dead spots
// on a balcony slab only when nearby rays agree on a single address.
 function touchHit(hit,e){
  if(e.pointerType==='mouse'||hit.unit||hit.common||hit.code!==id||!hi.get(id)?.visible||whole)return hit;
  const found=new Set();
  for(const [x,y] of [[-5,0],[5,0],[0,-4],[0,4],[-3,3],[3,-3]]){
    const sample=pick(e.clientX+x,e.clientY+y,true);
    if(sample.common||sample.blocked)return hit;
    if(sample.unit)found.add(sample.unit);
    if(found.size>1)return hit;
  }
  if(found.size===1&&!hit.blocked)return {...hit,unit:[...found][0]};
  return hit
 }
