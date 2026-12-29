// Compute the silhouette in camera space but keep the points in the model's
// coordinate system. The fill and click target remain on the surveyed ground.
export function outlinePoints(corners,camera) {
 const points=corners.map(v=>v.clone().project(camera));
 if(points.some(p=>p.z>=1||p.z< -1))return [];
 const order=points.map((_,i)=>i).sort((a,b)=>points[a].x-points[b].x||points[a].y-points[b].y);
 function turn(i,j,k) {
  const a=points[i],b=points[j],c=points[k];
  return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 }
 const chain=indices=>{
  const list=[];
  for(const k of indices){
   while(list.length>=2&&turn(list[list.length-2],list[list.length-1],k)<=0)list.pop();
   list.push(k);
  }
  list.pop();return list;
 };
 return chain(order).concat(chain(order.reverse()));
}
