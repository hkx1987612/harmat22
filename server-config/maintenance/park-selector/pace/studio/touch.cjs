// At an unassigned point require a local consensus, never a nearest listing.
// Keep one-sided balcony edges tappable without reaching across a shared wall.
function resolveFacade(hit,e,sample){
 if(e.pointerType!=='touch'&&e.pointerType!=='pen'||hit.unit||hit.common||hit.blocked||
    hit.floor==null||!hit.covered)return hit;
 const radius=Math.min(7,Math.max(4,Math.round((e.width||10)*.36)));
 const diagonal=Math.round(radius*.7);
 const offsets=[[0,-3],[0,3],[-radius,0],[radius,0],[-diagonal,-diagonal],
  [diagonal,-diagonal],[-diagonal,diagonal],[diagonal,diagonal]];
 let home,votes=0,near=false;
 for(const [x,y] of offsets){
  const n=sample(e.clientX+x,e.clientY+y);
  if(n.common||n.blocked)return hit;
  if(!n.unit)continue;
  if((home&&home!==n.unit)||(hit.surface&&hit.surface!==n.unit)||n.unit.level!==hit.floor)return hit;
  home=n.unit;votes++;
  if(Math.abs(x)+Math.abs(y)<=5)near=true;
 }
 return votes>=2&&(near||votes>=3)?{...hit,unit:home}:hit;
}
module.exports=resolveFacade;
