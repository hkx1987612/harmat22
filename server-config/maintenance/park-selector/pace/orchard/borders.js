// Reuse the crown atlas and the existing depth-tested batch. Chosen roots
// stay locked to the edges of the beds, including at a high camera angle.
{
 let state=4456;
 const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 function shrub(x,z,h,w,kind,gain,base=.009){
  const n=pos.length/3,flip=rng()>.5;
  const col=new T.Color([0xd4e5cf,0xc0e2d4,0xe3e6ba,0xdae4cb][kind]);
  for(const high of [0,1])for(const side of [0,1]){
   pos.push(x,base,z);
   shape.push((side-.5)*w,high*h,h,0);
   uv.push(.5*((kind%2)+.012+.976*(flip?1-side:side)),.5*(1-Math.floor(kind/2)+.287+.70*high));
   const k=gain*(high?1.29:.62)*(.91+.17*rng());
   shade.push(col.r*k,col.g*k,col.b*k);
  }
  faces.push(n,n+1,n+2,n+2,n+1,n+3);
 }
 // Negative treeShape.z means the vertex is a fixed part of the hedge,
 // not a tree card. Use a chamfered section and UVs from the crown centre.
 function hedgeRun(x,z,dx,dz,len){
  const xs=dz/len,zs=-dx/len;
  const profile=[[-.38,.03],[-.41,.63],[-.29,.775],[.26,.775],[.41,.64],[.38,.03]];
  const n=Math.ceil(len/.25),start=pos.length/3,ring=profile.length;
  for(let i=0;i<=n;i++){
   const t=i/n,end=i===0||i===n;
   const height=.795+.035*Math.sin(13*t)+.087*rng()-(end?.1:0);
   const gain=(.94+.16*rng())*(end?.78:1);
   for(let j=0;j<ring;j++){
    const [side,level]=profile[j],r=side*(end?.84:1)+.09*(rng()-.5);
    pos.push(x+t*dx+r*xs-47.109,height*level+.037*(rng()-.5),z+t*dz+r*zs-72.513);
    shape.push(0,0,-1,0);
    uv.push(.106+.255*Math.abs((i%8)/4-1),.676+.227*j/(ring-1)+.04*rng());
    const k=[.21,.68,1.05,1.01,.70,.21][j]*gain*(.97-.24*side*(xs+.53*zs));
    shade.push(.129*k,.229*k,.073*k);
    if(i>0&&j>0){
     const a=start+i*ring+j;
     faces.push(a-ring-1,a-1,a,a-ring-1,a,a-ring);
    }
   }
  }
  for(let j=1;j<ring-1;j++){
   const e=start+n*ring;
   faces.push(start,start+j,start+j+1,e,e+j+1,e+j);
  }
 }
 for(const [x,z,u,v] of BED_LAYOUT){
  const dx=u-x,dz=v-z,len=Math.hypot(dx,dz),hedge=z>10||Math.abs(x)>10;
  if(hedge)hedgeRun(x,z,dx,dz,len);
  const count=Math.ceil(len/.31),h=hedge?.54:.38;
  for(let i=0;i<=count;i++){
   const along=i/count;
   const shift=(rng()-.5)*.24;
   const a=x-47.109+along*dx+shift*dz/len;
   const b=z-72.513+along*dz-shift*dx/len;
   const part=h*(.84+.23*rng()+.095*Math.sin(i*.65));
   if(hedge){
    // Break the clipped silhouette with two staggered rows of leaf tips.
    for(const sign of [-1,1]){
     const gap=sign*(.26+.09*rng()),size=.47+.12*rng();
     shrub(a+gap*dz/len,b-gap*dx/len,part,size,rng()<.73?1:0,1.08,.23);
    }
    if(rng()<.39)shrub(a+.38*dz/len,b-.38*dx/len,.32,.49,2,.87);
   }else{
    shrub(a,b,part,h*(1.11+.39*rng()),Math.floor(rng()*4),1.02);
    shrub(a-.24*dz/len,b+.24*dx/len,part*.68,h*.97,1,.97);
   }
  }
 }
}
