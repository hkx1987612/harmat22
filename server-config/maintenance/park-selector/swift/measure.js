window.getAtlas=b=>{
 const a=createAtlas(b,window.tour.units),bytes=a.texture.image.data,runs=[];
 for(let i=0,j;i<bytes.length;i=j){
  for(j=i+1;j<bytes.length&&bytes[i]===bytes[j];j++);
  runs.push((j-i)*256+bytes[i]);
 }
 let k=0;
 for(const run of runs){
  const end=k+Math.floor(run/256);
  while(k<end)if(bytes[k++]!==(run&255))throw Error("wrong ID");
 }
 a.texture.dispose();
 return {codes:window.tour.units.filter(u=>u.b===b).map(u=>u.code),runs};
};
