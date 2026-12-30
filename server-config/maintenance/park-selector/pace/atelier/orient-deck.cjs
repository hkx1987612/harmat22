// Only the overview meshes are mirrored. The skylight and vent caps
// on A3 already point up, so check the three surfaces independently.
function orientDeck(o){
 if(o.name!=='A2'&&o.name!=='A3')return;
 const {index,attributes:{position:p,normal:n}}=o.geometry;
 if(!index||!n)return;
 const batch=[[],[],[]],area=[0,0,0];
 for(let i=0;i<index.count;i+=3){
   const a=index.getX(i);
   if(p.getY(a)<15.45)continue;
   const b=index.getX(i+1),c=index.getX(i+2);
   const lo=Math.min(p.getY(a),p.getY(b),p.getY(c)),hi=Math.max(p.getY(a),p.getY(b),p.getY(c));
   if(lo<15.45)continue;
   // The flat hatch (16.851 m) belongs to the roof, not to the sloping caps.
   const cap=lo>16.54&&hi>=16.83&&hi<16.96&&(hi-lo>.001);
   const skylight=lo>17.04&&hi<17.06;
   const group=cap?1:skylight?2:0;
   batch[group].push(i);
   if(!group&&(lo<15.813||hi>15.819))continue;
   area[group]+=(p.getZ(a)-p.getZ(b))*(p.getX(b)-p.getX(c))-(p.getX(a)-p.getX(b))*(p.getZ(b)-p.getZ(c));
 }
 const flip=new Set();
 for(let k=0;k<batch.length;k++){
   if(area[k]>=-.001)continue;
   for(const i of batch[k]){
     const b=index.getX(i+1),c=index.getX(i+2);
     index.setX(i+1,c);index.setX(i+2,b);
     flip.add(index.getX(i)).add(b).add(c);
   }
 }
 for(const i of flip)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));
}
module.exports=orientDeck;
