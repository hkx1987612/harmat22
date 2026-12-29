
const canopy=groups.find(o=>o.name==='SiteContext_Meadow');
for(const canopy of groups){
  const g=canopy.geometry,pos=g.attributes.position,b=g.attributes.plantBase,index=g.index;
  const local=(x,z)=>parcels.some(({pts})=>{
   let inside=false;
   for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const [u,v]=pts[i],[p,q]=pts[j];
    if((v>z)!==(q>z)&&x<(p-u)*(z-v)/(q-v)+u)inside=!inside;
    const dx=p-u,dz=q-v,t=T.MathUtils.clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz),0,1);
    if((x-u-t*dx)**2+(z-v-t*dz)**2<16)return true;
   }
   return inside;
  });
  const tags=new Uint8Array(pos.count),colors=new Uint8Array(pos.count*3);
  const a=[],c=[];
  // Each tree has three planes and an overhead cap. Keep the original root, two
  // planes and cap outside the lots, with a cheap height gradient instead of PBR.
  for(let i=0;i<pos.count;){
   const tree=b.getY(i)>0,n=tree?16:4;
   const x=tree?b.getX(i):pos.getX(i),z=tree?b.getZ(i):pos.getZ(i);
   const dx=x+28.11,dz=z-59.15,lateral=.99804*dx+.0625*dz,along=.0625*dx-.99804*dz;
   if((along>11&&along<31.45&&lateral>6.36&&lateral<9.32)||(along>2&&along<29.4&&lateral>-(along<11?11.2:3.98)&&lateral<(along<11?8:5.74))){

    tags.fill(3,i,i+n);i+=n;continue;
   }
   const inner=local(x,z);

   if(!inner)for(let k=i;k<i+n;k++){
    const level=tree?Math.min(1,pos.getY(k)/b.getY(i)):Math.min(1,pos.getY(k));
    const tone=.37+.46*level;
    tags[k]=tree&&k-i>=8&&k-i<12?2:1;
    colors[k*3]=213*tone;colors[k*3+1]=222*tone;colors[k*3+2]=230*tone;
   }
   i+=n;
  }
  for(let i=0;i<index.count;i+=3){
   const x=index.getX(i),y=index.getX(i+1),z=index.getX(i+2);
   if(tags[x]===3)continue;
   if(!tags[x])a.push(x,y,z);
   else{if(tags[x]!==2)c.push(x,y,z)}
  }

  g.setIndex(a);
  if(c.length){
   const other=new T.BufferGeometry();
   other.setAttribute('position',pos);other.setAttribute('uv',g.attributes.uv);
   other.setAttribute('color',new T.BufferAttribute(colors,3,true));
   other.setIndex(c);
   const m=new T.MeshBasicMaterial({map:canopy.material.map,vertexColors:true,side:T.DoubleSide,alphaTest:.39,alphaToCoverage:true});
   const rim=new T.Mesh(other,m);rim.name='Outside_Green';canopy.add(rim);
  }
}
