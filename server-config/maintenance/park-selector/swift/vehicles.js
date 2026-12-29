// Generic, unbranded scale sedan. Local -Z is forward. Reuse the indexed
// shell at both elevations; there are no external textures or moving parts.
{
 const position=[],color=[],kind=[],indices=[];
 const black=0x171e24, chrome=0xc9d2d7, paint=0xe6e7ea, glass=0x233541;
 const mix=(a,b,t)=>a+(b-a)*t;
 const PI=Math.PI, arc=2*PI;
 function grid(rows,cols,point,tint,type=0){
  const start=kind.length,rgb=new T.Color(tint);
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   position.push(...point(i/rows,j/cols,i,j));
   color.push(rgb.r,rgb.g,rgb.b);kind.push(type);
   if(i&&j){
    const a=start+(i-1)*(cols+1)+j-1,b=a+cols+1;
    indices.push(a,b,b+1,a,b+1,a+1);
   }
  }
 }
 function strip(a,b,c,d,col,type=0){
  grid(1,1,(i,j)=>i?(j?d:c):(j?b:a),col,type);
 }
 const shell=[[-2.25,.618,.71],[-2.225,.738,.727],[-2.13,.822,.762],[-1.95,.872,.792],[-1.41,.917,.848],[-.98,.901,.868],[-.73,.895,.883],[.64,.901,.911],[1.39,.921,.919],[1.83,.904,.912],[2.104,.872,.901],[2.202,.804,.884],[2.223,.724,.857]];
 function profile(z){
  const k=Math.max(1,shell.findIndex(row=>row[0]>=Math.min(2.223,z)));
  const a=shell[k-1],b=shell[k],t=(z-a[0])/(b[0]-a[0]);
  return [mix(a[1],b[1],t),mix(a[2],b[2],t)];
 }
 const hubs=[-1.355,1.343];
 const axle=z=>hubs[z>0?1:0];
 const stations=shell.map(p=>p[0]);
 for(const z of hubs)for(let i=0;i<=12;i++)stations.push(z+.373*Math.cos(PI*i/12));
 stations.sort((a,b)=>a-b);
 function sill(z){
  const q=(z-axle(z))/.373;
  return Math.abs(q)<.99999?.323+.366*Math.sqrt(1-q*q):.189;
 }
 // Rolled metal shoulders, recessed sills and open wheel arches.
 for(const side of [-1,1]){
  const face=(z,v)=>{
   const [w,h]=profile(z),y=sill(z),m=Math.min(.695,h-.07);
   const p=[[.935,y],[.98,Math.max(y,.274)],[.994,Math.max(y,.417)],[1.001,Math.max(y,m)],[.998,h-.054],[.974,h-.016],[.908,h],[.818,h+.009],[.68,h+.035],[.45,h+.041],[0,h+.047]][v];
   return [side*w*p[0],p[1],z];
  };
  grid(stations.length-1,10,(u,v,i,j)=>face(stations[i],j),paint,1);
  grid(stations.length-1,1,(u,v,i)=>{
   const [x,y,z]=face(stations[i],0);
   return [x-side*v*.282,y+.005*v,z];
  },black);
  for(const z of hubs){
   grid(14,1,(u,v)=>[side*(profile(z)[0]+.003-v*.004),.319+(.395-.032*v)*Math.sin(PI*u),z+(.384-.015*v)*Math.cos(PI*u)],0x59636b);
  }
  grid(3,1,(u,v)=>[side*.887,.208+.057*v,mix(-.982,.963,u)],0x252a2c);
  for(const k of [-.026,.837]){
   grid(2,1,(u,v)=>[side*(profile(k+.176*(u-.5))[0]+.011),profile(k)[1]-.118+.039*v,k+.176*(u-.5)],0x44484c);
  }
  for(const k of [-.911,.195,.986]){
   grid(3,1,(u,v)=>{const z=k+.011*v+u*(k<0?.035:k>.5?-.059:.015);return [side*profile(z)[0]*(u<.2?.989:1.002),mix(.285,profile(z)[1]-.048,u),z]},0x55595a);
  }
  grid(10,1,(u,v)=>{const z=mix(-.885,.976,u);return [side*(profile(z)[0]+.002),.36+.043*u+.024*v,z]},0x737d87,3);
  grid(10,1,(u,v)=>{const z=-2.096+1.009*u;return [side*(.578+.069*u+.009*v),profile(z)[1]+.045,z]},0x849097);
  // Body-colored mirror with lower black trim and glass.
  strip([side*.81,.944,-.794],[side*.9,.939,-.757],[side*.969,1.001,-.764],[side*.96,.959,-.716],black);
  grid(7,8,(u,v)=>[side*(.965+.109*Math.sin(u*PI)*Math.cos(v*arc)),1.02+.061*Math.cos(u*PI),-.727+.102*Math.sin(PI*u)*Math.sin(arc*v)],paint,1);
  grid(1,1,(u,v)=>[side*(.878+.149*u),.986+.06*v,-.659-u*.026],glass,2);
 }
 // Nose and tail: sculpted bumpers, inset plates, wrap-around lenses.
 for(const end of [-1,1]){
  const front=end<0,z=front?-2.25:2.223,[w,h]=profile(z);
  grid(6,12,(u,v,i)=>[(v*2-1)*w*[.935,.98,.994,1.001,.998,.974,.908][i],[.189,.274,.417,Math.min(.695,h-.07),h-.054,h-.016,h][i]+(i===6?.047*(1-Math.pow(Math.abs(v*2-1),3)):0),z+end*[0,.025,.035,.01,0,0,0][i]],paint,1);
  grid(1,8,(u,v)=>[(v*2-1)*(.564-.098*u),.216+.197*u,z+end*.04],black);
  if(front)grid(1,8,(u,v)=>[(v*2-1)*(.31+.051*u),.48+.134*u,z-.041],0x151920);
  grid(1,1,(u,v)=>[(v*2-1)*.25,.331+.115*u,z+end*.049],0x393e42);
  grid(1,1,(u,v)=>[(v*2-1)*.24,.34+.096*u,z+end*.052],0xdde1e0);
  for(const side of [-1,1]){
   const lens=(u,v)=>{
    const a=Math.max(0,u-.5)*.8;
    const edge=profile(z-end*a)[0];
    const x=u<=.5?mix(.328,w+.017,u*2):edge+.017;
    return [side*x,h-.198+.119*v+(.062+.053*(1.-v))*u,z+end*(u<=.5?.046:-a)];
   };
   grid(5,1,(u,v)=>[side*(.35+.202*u),.26+.034*v,z+end*.047],0x383c41);
   grid(16,1,lens,front?0x283237:0xb81923);
   grid(16,1,(u,v)=>{const p=lens(.045+.91*u,.53+.26*v);p[2]+=end*.013;p[0]+=side*.009;return p},front?0xe9f9ff:0xf7483c,4);
  }
 }
 // Greenhouse sections: z, bottom glass width, shoulder, roof height, top width.
 const cab=[[-1.093,.762,.876,.894,.736],[-.941,.793,.878,1.031,.718],[-.528,.799,.898,1.323,.666],[-.316,.806,.907,1.414,.648],[-.079,.807,.916,1.456,.641],[.367,.805,.931,1.471,.643],[.685,.797,.941,1.443,.636],[.847,.792,.945,1.402,.63],[1.092,.779,.953,1.277,.609],[1.43,.756,.958,1.055,.622],[1.548,.716,.965,.977,.617]];
 function cabin(t){
  const k=Math.min(cab.length-2,Math.floor(t));
  return cab[k].map((x,i)=>mix(x,cab[k+1][i],t-k));
 }
 function roof(t,v){
  const [z,w,b,h,r]=cabin(t);
  return [r*v,h+.044*(1-v*v),z];
 }
 for(const [a,b,tint,type] of [[0,3,glass,2],[3,7,paint,1],[7,10,glass,2]]){
  grid(b-a,12,(u,v)=>roof(mix(a,b,u),v*2-1),tint,type);
 }
 for(const side of [-1,1]){
  const flank=(t,v,d=0)=>{
   const [z,w,b,h,r]=cabin(t);
   return [side*(mix(w,r,v)+.014*Math.sin(PI*v)+d),mix(b,h,v),z];
  };
  grid(10,4,(u,v)=>flank(u*10,v),paint,1);
  // Side glazing is inset from the A/C pillars and framed at the belt line.
  for(const [start,finish] of [[.82,4.49],[4.74,8.77]]){
   grid(9,3,(u,v)=>flank(mix(start,finish,u),mix(.062,.887,v),.015),glass,2);
  }
  grid(1,3,(u,v)=>flank(4.44+.34*u,.043+.86*v,.019),black);
  grid(10,1,(u,v)=>flank(u*10,.025*v,.007),0x6a7479,3);
  grid(10,1,(u,v)=>flank(u*10,.929+.07*v,.006),paint,1);
  grid(10,1,(u,v)=>flank(u*10,.902+.022*v,.018),0x43494b);
 }
 // Tires with rounded sidewalls, dark brake recesses and five alloy spokes.
 for(const side of [-1,1])for(const z of hubs){
  const point=(x,r,a)=>[side*x,.329+r*Math.sin(a),z+r*Math.cos(a)];
  const tire=[[.676,.227],[.676,.292],[.704,.326],[.872,.326],[.901,.31],[.911,.267],[.907,.211]];
  grid(tire.length-1,20,(u,v,i)=>point(...tire[i],v*arc),0x1d2126);
  grid(1,20,(u,v)=>point(.909,.178+u*.039,arc*v),0xadb8be,3);
  grid(1,20,(u,v)=>point(.898,.182*u,arc*v),0x252933);
  for(let i=0;i<5;i++){
   const a=i*arc/5;
   grid(1,1,(u,v)=>point(.914,.037+u*.153,a+.17*u+(v-.5)*(.61-u*.36)),chrome,3);
  }
  grid(1,8,(u,v)=>point(.918,.049*u,arc*v),0x9ca6a8,3);
 }
 const shellGeometry=new T.BufferGeometry();
 for(const [name,data,size] of [['position',position,3],['color',color,3],['surface',kind,1]]){
  shellGeometry.setAttribute(name,new T.Float32BufferAttribute(data,size));
 }
 shellGeometry.setIndex(indices);shellGeometry.computeVertexNormals();
 function car(x,z,reverse,tint){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.69});
  m.onBeforeCompile=shader=>{
   shader.uniforms.lacquer={value:new T.Color(tint)};
   shader.vertexShader='attribute float surface;varying float trim;varying float carY;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n trim=surface;carY=position.y;');
   shader.fragmentShader='varying float trim;varying float carY;uniform vec3 lacquer;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float h=refl.y+.057*sin(7.*refl.x)+.042*sin(16.*refl.z);
    float sky=smoothstep(.03,.24,h);
    vec3 reflection=mix(vec3(.045,.065,.045),vec3(.69,.825,.936),sky);
    float ribbon=smoothstep(.4,.51,h)*(1.-smoothstep(.52,.61,h));
    if(trim>.5 && trim<1.5){
     outgoingLight=outgoingLight*lacquer*(.63+.5*sky)+.09*reflection+.12*ribbon;
     outgoingLight*=.61+.56*smoothstep(.24,.81,carY)+.26*exp(-abs(carY-.675)*34.);
    }else if(trim>1.5 && trim<2.5){
     outgoingLight=outgoingLight*.38+reflection*(.08+.115*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.))+.029*ribbon;
    }else if(trim>2.5 && trim<3.5)outgoingLight+=.23*reflection;
    else if(trim>3.5)outgoingLight+=.4*vColor.rgb;
    #include <opaque_fragment>
   `);
  };
  const mesh=new T.Mesh(shellGeometry,m);
  const pitch=z<-12?.173:0;
  mesh.position.set(x,.111+pitch*(z+9.5),z);
  mesh.rotation.set(-Math.atan(pitch),reverse?PI:0,0);
  mesh.name=reverse?'Gate_Saloon':'Ramp_Saloon';mesh.userData.pickable=false;
  booth.add(mesh);
 }
 car(-1.591,-7.524,true,0xbec4c9);
 car(1.287,-23.7,false,0xf1f0eb);
}
