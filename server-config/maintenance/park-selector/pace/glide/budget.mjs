// Only downshift once per gesture. A single delayed frame (or holding a
// finger still) should not change the resolution of the next rotation.
export function motionBudget(){
 let last=null,frames=0,slow=0,limited=false;
 return (moving,now,economy,area=0)=>{
  if(!moving){
   frames=slow=0;last=null;limited=false;
   return economy?1350000:2160000;
  }
  const gap=last===null?0:now-last;
  last=now;
  if(gap>100)frames=slow=0;
  else if(gap>0&&!limited){
   if(gap>26)slow++;
   if(++frames===6){
    limited=slow>=4;
    frames=slow=0;
   }
  }
  // Where possible give Retina tablets one pixel per CSS pixel. WebKit
  // can then present at 2x without filtering a smaller surface every frame.
  if(economy)return 318000;
  return Math.max(limited?318000:425000,Math.min(area,850000));
 };
}
