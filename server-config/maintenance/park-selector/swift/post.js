// Dimensions estimated from the physical model, not sales geometry. Replace only the matching perimeter patch.
{
 const wall=model.getObjectByName('Site_Perimeter');
 if(wall?.geometry?.index?.count===284439 && Math.abs(wall.scale.x-148.94091)<.001){
 const g=wall.geometry, src=g.index.array;
 // The old gate is centred at (-28.11,59.15) and skewed 3.58 degrees.
 // Ranges are generated from the versioned meshopt buffer. Verify bounds too.
 const rows=[[94890,94908],[94914,94926],[95856,95862],[95868,95892],[170454,170460],[170466,170478],[170484,170502],[266148,266154],[271614,271632],[271638,271776],[271782,271800],[271806,272718]];
 const dst=new Uint32Array(src.length-1188);
 let cursor=0,to=0,safe=true;
 for(const [a,b] of rows){
   for(let j=a;j<b;j++){
    const x=g.attributes.position.getX(src[j])*wall.scale.x+28.11,z=g.attributes.position.getZ(src[j])*wall.scale.z-59.15;
    if(Math.abs(x*.99804+z*.0625)>5.13||Math.abs(z*.99804-x*.0625)>2.01)safe=false;
   }
   dst.set(src.subarray(cursor,a),to);to+=a-cursor;cursor=b;
 }
 if(safe){
 dst.set(src.subarray(cursor),to);g.setIndex(new T.BufferAttribute(dst,1));
 const v=[],n=[],c=[];
 const cube=new T.BoxGeometry(1,1,1),p=cube.attributes.position,f=cube.attributes.normal;
 const brick=0xb6aea1,frame=0x354240,cap=0xf3efe4,glass=0x536465;
 function box(x,y,z,w,h,d,color){
  const rgb=new T.Color(color);
  for(const id of cube.index.array){
   v.push(x+p.getX(id)*w,y+p.getY(id)*h,z+p.getZ(id)*d);
   n.push(f.getX(id),f.getY(id),f.getZ(id));
   c.push(rgb.r,rgb.g,rgb.b);
  }
 }
 // Local +X faces traffic, +Z faces the street; two unequal masonry bays.
 function tile(x,y,z,w,h,d){
  box(x,y,z,w,h,d,brick);
 }
 const lintel=0xe6e3d8,iron=0x333b3d;
 box(-5.72,.092,-4.58,4.52,.118,9.3,0x968d83);
 // Two recessed eaves with deep strip of open slats between them.
 tile(-5.73,1.52,-1.80,4.15,2.81,3.55);
 tile(-5.43,1.52,-7.54,3.49,2.81,3.21);
 box(-4.99,1.515,-4.75,2.10,2.81,2.51,glass);
 box(-6.07,1.515,-5.47,.36,2.81,1.16,brick);
 for(const x of [-3.88,-6.07]){
  for(const z of [-3.62,-4.42,-5.19,-5.94])box(x,1.53,z,.136,2.78,.075,frame);
  for(const y of [.23,2.46,2.85])box(x,y,-4.76,.132,.066,2.42,frame);
  box(x+.078,1.24,-4.55,.041,.44,.038,0xa99c80);
 }
 box(-7.20,1.265,-7.28,.071,2.27,.91,iron);
 box(-7.25,1.163,-7.03,.041,.122,.22,0x9d9586);
 box(-6.343,1.73,-3.609,1.15,1.14,.078,iron);
 box(-6.343,1.73,-3.656,1.02,1.024,.025,glass);
 for(const z of [-1.8,-7.55]){
  const front=z>-5,x=front?-5.75:-5.51,d=front?3.72:4.34,w=front?4.44:4.08,top=front?3.09:3.26;
  box(x,2.969,z,w,.16,d,0xdedbcf);
  box(x,3.061,z,w-.19,.041,d-.19,0xe9e5d9);
  for(const k of [-1,1]){
    box(x,top,z+k*(d/2-.078),w,.312,.156,cap);
    if(k>0||front)box(x+k*(w/2-.076),top,z,.152,.312,d,cap);
  }
 }
 function beam(a,b,w,h,rgb){
  const A=new V(...a),B=new V(...b),mid=A.clone().lerp(B,.5),len=A.distanceTo(B);
  const rot=new T.Quaternion().setFromUnitVectors(new V(0,0,1),B.clone().sub(A).normalize());
  const tint=new T.Color(rgb);
  for(const i of cube.index.array){
   const u=new V(p.getX(i)*w,p.getY(i)*h,p.getZ(i)*len).applyQuaternion(rot).add(mid);
   const m=new V(f.getX(i),f.getY(i),f.getZ(i)).applyQuaternion(rot);
   v.push(...u);n.push(...m);c.push(tint.r,tint.g,tint.b);
  }
 }
 beam([-7.89,3.105,-3.55],[-7.46,3.25,-9.71],.158,.44,cap);
 beam([-3.604,3.085,-3.53],[-3.544,3.247,-5.46],.157,.352,cap);
 for(let i=0;i<27;i++)box(-7.77+.154*i,2.994,-4.537,.066,.094,1.89,iron);
 for(const z of [-3.81,-5.285])box(-5.68,2.92,z,4.22,.114,.075,iron);

 // Reconnect only the two street returns; traffic opening and centre island.
 box(-4.3,1.46,-.011,1.542,2.93,.132,brick);
 for(const x of [-3.586,3.73,5.044])box(x,1.129,-.057,.288,2.21,.31,cap);
 for(const y of [.38,1.941])box(4.398,y,-.066,1.308,.061,.071,iron);
 for(let i=0;i<11;i++)box(3.84+i*.104,1.138,-.063,.041,1.543,.051,iron);
 box(.105,.156,-3.363,.464,.185,1.818,0xb7b2a1);
 for(const k of [-1,1]){
   const z=-3.346+k*.616;
   box(.103,.743,z,.285,1.043,.292,0xb9babc);
   box(.104,1.217,z,.297,.175,.297,frame);
   box(.082+k*1.737,1.184,z,3.204,.068,.071,0xf6f5ee);
   for(let i=0;i<5;i++)box(.085+k*(.411+i*.598),1.186,z,.223,.071,.074,0xb15947);
   box(k===1?3.636:-3.458,.165,-8.332,.323,.179,2.484,0xd7d3c7);
   box(.095+k*.358,.105,-3.32,.066,.012,2.375,0xe7e4da);
 }
 // Return lawn between the post and the neighbouring parcel. No driveway extension.
 box(-10.684,.091,-4.878,5.376,.072,9.018,0x75904e);
 // Access ramp and pedestrian path from the latest overhead reference.
 const pale=0xd6d2c8, rail=0x323836;
 box(0,.069,-4.785,7.23,.086,9.575,0x7d7e7b);
 const start=-9.5,end=-28,length=start-end;
 beam([0,.045,start+.03],[0,-3.19,end-.26],6.12,.135,0xb6b8b2);
 for(const side of [-1,1]){
  const x=side*3.085;
  box(x,-1.47,-18.747,.223,3.396,length+.1,pale);
  box(x,.231,-18.747,.26,.073,length+.12,cap);
  for(const y of [.365,1.203])box(x,y,-18.747,.067,.067,length,rail);
  for(let i=0;i<99;i++)box(x,.783,-9.527-i*.188,.049,.89,.042,rail);
  for(let i=0;i<12;i++)box(x,.735,-9.535-i*1.677,.085,.982,.092,rail);
  beam([side*2.88,.18,-9.59],[side*2.88,-3.05,-28.21],.226,.17,0xcacbc6);
  // Two black sliding gate leaves at the street, as in the physical model.
  for(const y of [.188,1.83])box(side*1.788,y,-.092,3.49,.082,.08,rail);
  for(let j=0;j<=23;j++)box(side*(.062+.15*j),1.006,-.092,.043,1.65,.054,rail);
 }
 box(0,-1.74,-28.03,6.25,3.98,.277,0x262a2b);
 box(0,-.074,-27.938,6.426,.641,.46,0xbfbeb6);
 for(let i=0;i<35;i++)box(-3.05+.18*i,.764,-27.95,.046,.948,.046,rail);
 for(const y of [.329,1.205])box(0,y,-27.96,6.13,.072,.077,rail);

 box(4.648,.168,-7.27,2.7,.28,4.59,0x81694d);
 for(const k of [-1,1]){
   box(4.648,.274,-7.27+k*2.285,2.86,.42,.168,pale);
   box(4.648+k*1.36,.274,-7.27,.152,.42,4.57,pale);
 }
 for(let j=0;j<3;j++)for(let k=0;k<2;k++){
   const x=4.047+1.23*k,z=-5.81-j*1.42;
   for(let q=0;q<7;q++){
    const a=6.28*q/7;beam([x,.32,z],[x+.26*Math.cos(a),q%2?.54:.64,z+.31*Math.sin(a)],.142,.107,q%2?0x47612e:0x788749);
   }
 }
 // Side footway and return just beyond the garage portal.
 box(7.84,.086,-17.554,2.77,.062,32.451,0xaaa79c);
 box(-4.192,.076,-30.46,21.303,.064,1.98,0xaeaca4);
 for(const z of [-11.9,-21.6,-30.88]){
  const x=5.986;
  box(x,2.601,z,.093,5.118,.093,0x717775);
  box(x,.365,z,.159,.59,.159,0x606a68);
  beam([x,4.846,z],[x+.901,5.216,z],.086,.092,0x707975);
  box(x+1.069,5.225,z,.566,.124,.222,0x838785);
  box(x+1.069,5.146,z,.498,.054,.179,0xe2dfcc);
 }
 const geo=new T.BufferGeometry();
 for(const [key,values] of Object.entries({position:v,normal:n,color:c}))geo.setAttribute(key,new T.Float32BufferAttribute(values,3));
 cube.dispose();
 const booth=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.79}));
 booth.material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 pLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pLocal=position;');
  shader.fragmentShader='varying vec3 pLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 local=pLocal;
   // Static ambient occlusion, evaluated only on the small gate patch.
   vec2 xy=local.xz;
   bool ramp=local.z< -9.49;
   float groundY=ramp?.111+(local.z+9.5)*.173:.112;
   if(abs(local.y-groundY)<.049&&abs(local.x)<3.68){
    vec2 car=ramp?vec2(1.287,-23.7):vec2(-1.591,-7.524);
    float tyre=length(max(abs(xy-car)-vec2(.831,1.89),vec2(0.)));
    diffuseColor.rgb*=.22+.78*smoothstep(.04,.58,tyre);
    float footprint=length((abs(xy-car)-vec2(.798,1.35))*vec2(1.,.72));
    diffuseColor.rgb*=.30+.70*smoothstep(.08,.375,footprint);
    float edgeDist=3.56-abs(local.x);
    diffuseColor.rgb*=.82+.18*smoothstep(.0,.69,edgeDist);
    if(!ramp){
     float gate=1.-smoothstep(.0,.45,abs(local.z+.55));
     float slats=smoothstep(.25,.33,fract((local.x+.18*local.z)/.15));
     diffuseColor.rgb*=1.-gate*(.19+.20*(1.-slats));
     float arm=abs(local.z+(local.x>.106?3.04:4.29));
     diffuseColor.rgb*=.79+.21*smoothstep(.01,.115,arm);
    }
   }
   if(local.y<.14&&local.z< -9.49&&abs(local.x)<3.27){
    float slope=smoothstep(9.4,29.,-local.z);
    float edge=smoothstep(2.,3.12,abs(local.x));
    float portal=smoothstep(23.8,28.2,-local.z);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.425,.48),slope)*(1.-.41*edge)*(1.-.84*portal);
   }
   if(local.y<.2 && local.z> -9.5){
    float d=min(length(max(vec2(0.),abs(local.xz-vec2(.105,-3.36))-vec2(.21,.88))),length(max(vec2(0.),abs(local.xz-vec2(4.65,-7.27))-vec2(1.34,2.25))));
    float noise=fract(sin(dot(floor(local.xz*52.),vec2(34.56,59.63)))*4071.);
    diffuseColor.rgb*=(.957+.07*noise)*(1.-.31*exp(-3.9*d));
    if(local.x< -7.94&&local.x> -12.1)diffuseColor.rgb*=.79+.18*noise+.21*sin(local.x*3.154+local.z*.294);
   }
   if(local.y>3.055&&local.y<3.12&&local.x< -3.4){
    vec2 roof=local.z< -4.6?vec2(1.94,2.05)-abs(xy+vec2(5.51,7.55)):vec2(2.104,1.74)-abs(xy+vec2(5.75,1.8));
    diffuseColor.rgb*=.73+.27*smoothstep(-.05,.37,min(roof.x,roof.y));
   }
   if(local.y<.153 && local.x>6.36&&local.x<9.31&&local.z< -1.3){
    vec2 grid=abs(fract(local.xz/.311)-.5);
    diffuseColor.rgb*=1.-.153*smoothstep(.454,.5,max(grid.x,grid.y));
   }
   if(abs(vColor.r-.468)<.005&&abs(vColor.g-.423)<.005){
    float row=pLocal.y/.137;
    vec2 st=vec2((pLocal.x+pLocal.z)/.394+mod(floor(row),2.)*.5,row);
    vec2 seam=abs(fract(st)-.5);
    vec2 aa=min(vec2(.4),fwidth(st))*.5;
    vec2 k=smoothstep(vec2(.482,.452)-aa,vec2(.482,.452)+aa,seam);
    float grain=fract(sin(dot(floor(st),vec2(16.74,35.42)))*12741.);
    diffuseColor.rgb*=.974+.078*grain-.35*max(k.x,k.y)-.19*(1.-smoothstep(.0,.63,pLocal.y))-.23*smoothstep(2.40,2.94,pLocal.y);
   }
  `);
 };
 booth.name='Phase_C_Entry_Post';booth.userData.pickable=false;
 booth.rotation.y=-Math.atan2(.142,2.28);booth.position.set(-28.11,0,59.15);
 scene.add(booth);
 // VEHICLE_INSERT
 // Raised address screen across the inside parapet.
 const screen=new T.MeshBasicMaterial({color:0xf5f2e7,transparent:true,opacity:.54,depthWrite:false,side:T.DoubleSide});
 function fascia(x,z,w,along){
  const pane=new T.Mesh(new T.PlaneGeometry(w,1.018),screen);
  pane.position.set(x,3.615,z);if(along)pane.rotation.y=Math.PI/2;booth.add(pane);
 }
 fascia(-5.531,-5.425,4.09,false);fascia(-5.531,-9.655,4.09,false);
 for(const x of [-7.52,-3.554])fascia(x,-7.54,4.24,true);
 const label=document.createElement('canvas');label.width=512;label.height=128;
 const pen=label.getContext('2d');pen.fillStyle='#414745';pen.textAlign='center';pen.textBaseline='middle';pen.font='76px Arial, sans-serif';pen.fillText('Harmat 22',256,66);
 const tex=new T.CanvasTexture(label);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const sign=new T.Mesh(new T.PlaneGeometry(3.9,.897),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
 sign.position.set(-5.547,3.615,-5.362);sign.renderOrder=3;booth.add(sign);
 const reverse=sign.clone();reverse.position.z=-5.473;reverse.scale.x=-1;reverse.rotation.y=Math.PI;
 reverse.material=sign.material.clone();reverse.material.opacity=.25;booth.add(reverse);
 // Keep the five small trees behind the post inside the lawn, not the road.
 if(canopy?.material.map){
  const geo=canopy.geometry,base=geo.attributes.plantBase;
  let start=0;
  while(start<base.count&&base.getY(start)<3.3)start+=4;
  if(start<base.count){
   const coord=[],uv=[],index=[],p=geo.attributes.position,u=geo.attributes.uv;
   const greenery=[];
   for(let j=0;j<5;j++)greenery.push([-10.61,-1.19-1.773*j,[2.5,2.82,2.77,2.96,2.58][j],.58]);
   for(let j=0;j<42;j++)greenery.push([10.14,-1.42-.695*j,1.07+.088*Math.cos(4*j),1.18]);
   for(let j=0;j<17;j++)greenery.push([6.27+.342*j,-.97,.794+.088*Math.cos(1.4*j),1.11]);
   for(let j=0;j<greenery.length;j++){
    const [x,z,height,span]=greenery[j];
    for(let i=0;i<16;i++){
     const a=start+i,f=height/base.getY(start);
     coord.push(x+(p.getX(a)-base.getX(start))*f*span,p.getY(a)*f+.123,z+(p.getZ(a)-base.getZ(start))*f*span);
     uv.push(u.getX(a),u.getY(a));
    }
    for(let i=0;i<16;i+=4){const a=j*16+i;index.push(a,a+1,a+2,a,a+2,a+3)}
   }
   const sprigs=new T.BufferGeometry();sprigs.setAttribute('position',new T.Float32BufferAttribute(coord,3));sprigs.setAttribute('uv',new T.Float32BufferAttribute(uv,2));sprigs.setIndex(index);
   const hedges=new T.Mesh(sprigs,new T.MeshBasicMaterial({map:canopy.material.map,side:T.DoubleSide,color:0x9eae8d,alphaTest:.42,alphaToCoverage:true}));
   booth.add(hedges);
  }
 }
}
 }
}
