// Mádi utca, looking into the park along +Z. This is a visual reconstruction
// from the sales maquette; nothing below is used for picking or floor areas.
const avenue=[[-94.2,4.4],[-87,4.8],[-82.7,3.98],[-68.3,4.3],[-62.6,4.79],
 [-55,4.18],[-48,4.58],[-41.5,4.09],[-36.4,4.68],[-30.9,3.79],[-16.7,4.62],[-10.3,4.44],[8.5,4.72]];
{
 const perimeter=model.getObjectByName('Site_Perimeter');
 const oldPlate=model.getObjectByName('Entry_Mark');
 const stone=0xc0b7a5,concrete=0xd2cfc5,cap=0xf0ebde,iron=0x232b30;
 const pos=[],color=[],kind=[],faces=[];
 const up=new T.Vector3(0,1,0),dir=new T.Vector3(),quat=new T.Quaternion(),vec=new T.Vector3();
 const cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(.5,.5,1,8);
 function vertex(x,y,z,c,k=0){
  pos.push(x,y,z);color.push(c.r,c.g,c.b);kind.push(k);
 }
 function solid(shape,x,y,z,w,h,d,tint,k=0,rotation=null){
  const rgb=new T.Color(tint),start=kind.length,p=shape.attributes.position;
  for(let i=0;i<p.count;i++){
   vec.set(p.getX(i)*w,p.getY(i)*h,p.getZ(i)*d);
   if(rotation)vec.applyQuaternion(rotation);
   vertex(x+vec.x,y+vec.y,z+vec.z,rgb,k);
  }
  for(const i of shape.index.array)faces.push(start+i);
 }
 function box(...args){solid(cube,...args)}
 function tube(a,b,width,tint){
  dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  const len=dir.length();
  quat.setFromUnitVectors(up,dir.normalize());
  solid(cylinder,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,len,width,tint,0,quat);
 }
 function quad(a,b,c,d,tint,k=0){
  const start=kind.length,rgb=new T.Color(tint);
  for(const [x,y,z] of [a,b,c,d])vertex(x,y,z,rgb,k);
  faces.push(start,start+1,start+2,start,start+2,start+3);
 }
 // The car gate bars are narrower in Z than the adjacent masonry caps.
 // Retain both piers and the separate wicket, plus both covered doorways.
 if(oldPlate&&perimeter?.geometry?.index&&Math.abs(perimeter.scale.x-148.94091)<.001){
  const g=perimeter.geometry,p=g.attributes.position,src=g.index.array;
  const keep=new Uint32Array(src.length);
  let to=0;
  function inGate(i){
   const x=p.getX(i)*perimeter.scale.x,z=p.getZ(i)*perimeter.scale.z;
   return (x> -53.85&&x< -46.27&&z< -116.14&&z> -116.45)||
     (x> -3.24&&x<2.69&&z< -116.245&&z> -116.315);
  }
  for(let i=0;i<src.length;i+=3){
   if(inGate(src[i])&&inGate(src[i+1])&&inGate(src[i+2]))continue;
   keep[to++]=src[i];keep[to++]=src[i+1];keep[to++]=src[i+2];
  }
  if(to<src.length){
   oldPlate.visible=false;
   g.setIndex(new T.BufferAttribute(keep.subarray(0,to),1));
   box(-50.055,.61,-116.28,7.63,1.22,.205,stone,2);
   box(-50.055,1.227,-116.28,7.63,.056,.26,cap);
   for(const y of [1.341,2.50])box(-50.055,y,-116.28,7.63,.05,.052,iron);
   for(let j=0;j<=76;j++)box(-53.805+j*.0987,1.921,-116.28,j%19?.025:.063,1.16,.037,iron);
  }
 }
 // The name is on the wall itself, not on a free-standing billboard.
 const label=document.createElement('canvas');label.width=1024;label.height=164;
 const ctx=label.getContext('2d');
 ctx.font='600 106px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#efe7d5';ctx.fillText('Harmat Lakópark',514,87,927);
 ctx.fillStyle='#39413d';ctx.fillText('Harmat Lakópark',512,82,927);
 const ink=new T.CanvasTexture(label);ink.anisotropy=4;ink.colorSpace=T.SRGBColorSpace;
 const letters=new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false});
 const panel=new T.PlaneGeometry(2.16,.346);
 for(const [pillar,roof] of [[-26.293,-24.06],[-73.903,-74.42]]){
  const name=new T.Mesh(panel,letters);
  name.name='Madi_Stone_Lettering';name.position.set(pillar,1.64,-116.395);
  name.rotation.y=Math.PI;name.userData.pickable=false;
  model.add(name);
  box(roof,2.752,-115.979,7.09,.116,1.285,cap);
  box(roof,2.673,-116.545,7.04,.05,.071,0x97907e);
  box(pillar,1.644,-116.386,2.292,.491,.012,0xcac1ae,3);
  const x=pillar+(pillar< -50?-1:1)*1.084;
  box(x,1.217,-116.411,.126,.31,.05,iron);
  box(x,1.267,-116.446,.072,.062,.015,0x767e7f);
 }
 // One independent boom per lane. The incoming car has cleared its reader.
 const cx=-.30,half=2.95,start=-111.86,end=-87.42,back=-79.12,bottom=-3.325;
 const left=cx+half,right=cx-half;
 box(cx,.031,-113.98,5.92,.032,4.42,0x93908d,1);
 for(const side of [-1,1]){
  const x=cx+side*2.734,z=-115.67,y=1.016;
  const angle=side<0?1.12:.022;
  box(x,.094,z,.396,.095,.519,concrete);
  box(x,.6,z,.292,1.028,.393,0x42494c);
  box(x,.638,z-.205,.223,.876,.021,0xb7b9b6);
  box(x,.83,z-.22,.155,.138,.016,iron);
  box(x,.846,z-.232,.104,.026,.008,side<0?0x61d7a4:0xd43b36);
  box(x,1.132,z,.308,.066,.401,iron);
  tube([x,y,z-.18],[x,y,z-.304],.204,0x303636);
  const pivot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-side*angle);
  const boom=(d,len,h,w,c)=>box(x-side*d*Math.cos(angle),y+d*Math.sin(angle),z-.272,len,h,w,c,0,pivot);
  boom(1.314,2.628,.112,.061,0xfdfbf3);
  for(let i=0;i<5;i++)boom(.481+.49*i,.213,.115,.065,0xc72d22);
  boom(.097,.365,.155,.094,0x394147);
  boom(2.626,.044,.123,.068,0x343e43);
 }
 const foot=(x,z)=>[x,z>end?bottom:.046+(bottom-.046)*(z-start)/(end-start),z];
 quad(foot(right,start),foot(right,end),foot(left,end),foot(left,start),0xa3a5a4,1);
 quad(foot(right,end),foot(right,back),foot(left,back),foot(left,end),0x8c9091,1);
 for(const x of [right,left]){
  // One side retains a full-height wall; the other opens under the pavement.
  const extent=x===left?back:end,sign=Math.sign(x-cx);
  box(x+sign*.09,-1.62,(extent+start)/2,.18,3.47,extent-start+.02,concrete,4);
  box(x+sign*.11,.135,(back+start)/2,.29,.12,back-start+.24,cap);
  box(x+sign*.10,.665,(back+start)/2,.063,1.037,back-start,iron,5);
  for(const y of [.244,1.212])box(x+sign*.1,y,(back+start)/2,.073,.065,back-start+.09,iron);
  for(let z=start;z<back;z+=2.515)box(x+sign*.1,.718,z,.078,1.064,.074,iron);
 }
 box(cx,-1.62,back+.107,6.32,3.47,.226,concrete,4);
 box(cx,.126,back+.08,6.36,.134,.3,cap);
 box(cx,.673,back+.1,6.21,1.01,.055,iron,5);
 for(const y of [.24,1.214])box(cx,y,back+.1,6.25,.064,.076,iron);
 // Side opening, underside of the deck and a dark recessed return.
 const mid=(end+back)/2;
 box(right-.174,-.218,mid,.39,.61,back-end,0xc3c2b9,4);
 box(right-3.68,bottom-.06,mid,7.38,.12,back-end,0x484f54,1);
 box(right-3.68,-.375,mid,7.36,.182,back-end,0x3a3b3e);
 box(right-7.18,-1.58,mid,.21,3.6,back-end,0x12171e);
 for(const z of [back,end])box(right-3.62,-1.64,z,7.25,3.36,.19,0x646667,4);
 // The ground-level promenade continues above the garage, including the cross path.
 for(const x of [-4.855,3.619])box(x,.059,-96.89,x<0?2.708:1.381,.105,38.50,0xb7b5af,6);
 box(-.8,.062,-78.01,11.24,.112,2.00,0xb7b5af,6);
 box(-.5,.047,-74.64,3.2,.09,4.85,0xb3b3ac,6);
 // Clipped hedges stay outside the pedestrian route, with breaks where the
 // cross path and the building entries meet it. Reuse the frontage draw call.
 function hedge(x,z,dx,dz,count){
  for(let j=0;j<count;j++){
   const y=.63+.052*Math.sin(2.94*j+x);
   const rgb=new T.Color(0x5b7340).multiplyScalar(1+.068*Math.sin(j*5));
   box(x+j*dx,y*.47,z+j*dz,.714,y,.716,rgb,8);
   box(x+j*dx-.033*Math.cos(j),y-.036,z+j*dz,.572,.148,.606,rgb,8);
  }
 }
 for(const x of [-6.782,4.696]){
  hedge(x,-114.46,0,.68,42);
  hedge(x,-82.99,0,.68,5);
 }
 hedge(-7.277,-114.46,-.68,19);
 hedge(5.141,-114.46,.68,18);
 const silver=0x8a928e;
 for(const z of [-112.21,-102.58,-93.35,-83.9]){
  const x=-3.795;
  tube([x,.11,z],[x,.534,z],.209,silver);
  tube([x,.53,z],[x,4.944,z],.106,silver);
  tube([x,4.925,z],[x+.146,5.282,z],.106,silver);
  tube([x+.124,5.26,z],[x+.941,5.875,z],.106,silver);
  tube([x+.927,5.87,z],[x+1.303,5.93,z],.106,silver);
  box(x+1.414,5.904,z,.609,.106,.233,0x576163);
  box(x+1.449,5.842,z,.502,.031,.18,0xf5ebcc);
 }
 // Grass verge and curb radii follow the existing curb opening.
 for(const sign of [-1,1]){
  const edge=sign===1?35:-96;
  const curb=z=>cx+sign*(3.04+1.64-Math.sqrt(Math.max(0,1.64**2-(z+118.341)**2)));
  for(let i=0;i<12;i++){
   const a=-118.341-i*.136,b=a-.136;
   quad([edge,.133,a],[curb(a),.133,a],[curb(b),.133,b],[edge,.133,b],0x81925b,7);
   quad([curb(a),.133,a],[curb(a),.043,a],[curb(b),.043,b],[curb(b),.133,b],concrete);
  }
  box((edge+curb(-119.973))/2,.121,-119.98,Math.abs(edge-curb(-119.973)),.053,.104,0xb1b1a6);
 }
 for(let x=-93;x<37;x+=7.75)box(x,.043,-124.05,3.39,.012,.124,0xe3e1d4);
 cube.dispose();cylinder.dispose();
 const geo=new T.BufferGeometry();
 for(const [key,a,d] of [['position',pos,3],['color',color,3],['finish',kind,1]])
  geo.setAttribute(key,new T.Float32BufferAttribute(a,d));
 geo.setIndex(faces);geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({roughness:.91,vertexColors:true,side:T.DoubleSide});
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float finish;varying float surfaceType;varying vec3 streetPt;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n surfaceType=finish; streetPt=position;');
  shader.fragmentShader='varying float surfaceType;varying vec3 streetPt;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  // MADI_SURFACES
  `);
 };
 const mesh=new T.Mesh(geo,mat);mesh.name='Madi_Approach';mesh.userData.pickable=false;
 model.add(mesh);
}
