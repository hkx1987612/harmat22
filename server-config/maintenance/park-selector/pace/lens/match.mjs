// Both the overview and the unit picker use the public gross price, in HUF.
export const ceilings=[50,60,70,80,90,100,120,150];
export function matchesSale(u,rooms,budget){
 return u.status==='current'&&(!rooms||u.room===rooms)&&
  (!budget||(Number.isSafeInteger(u.price)&&u.price>0&&u.price<=budget));
}
export function alternatives(source,units,rooms,budget){
 if(source.status!=='sold'&&source.status!=='reserved')return [];
 // A closed apartment has no public price. Compare known physical dimensions
 // instead; use the buyer's ceiling as a hard constraint, never a price guess.
 const diff=(a,b,key)=>Math.abs(a[key]-source[key])-Math.abs(b[key]-source[key]);
 return units.filter(u=>u.code!==source.code&&matchesSale(u,rooms,budget))
  .sort((a,b)=>diff(a,b,'room')||diff(a,b,'area')||diff(a,b,'level')||
    Number(b.b===source.b)-Number(a.b===source.b)||
    (a.price??Infinity)-(b.price??Infinity)||a.code.localeCompare(b.code))
  .slice(0,2);
}
