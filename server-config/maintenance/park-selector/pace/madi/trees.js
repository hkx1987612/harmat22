// Use a single photographic atlas and a bent, camera-aligned silhouette. The
// lower trunk remains at the surveyed root; high angles reveal crown, not a star.
if(atlasMap){
 atlasMap.colorSpace=T.SRGBColorSpace;
 const pos=[],shape=[],shade=[],uv=[],faces=[];
 const shadePos=[],shadeUv=[],shadeFaces=[];
 let seed=32761;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function shadow(x,z,level,radius,strength){
  const start=shadePos.length/3;
  for(const dz of [-1,1])for(const dx of [-1,1]){
   shadePos.push(x+radius*dx,level,z+radius*dz);
   shadeUv.push(dx,dz,strength);
  }
  shadeFaces.push(start,start+2,start+1,start+1,start+2,start+3);
 }
 function plant(x,z,height,local,street=false){
  const u=random(),v=random(),w=random();
  const species=street?(w<.39?2:w<.77?1:0):Math.floor(w*4);
  const mid=[.517,.495,.503,.5][species];
  const base=street?.154:.013;
  const h=street?height:height*(local?.88+.115*u:.88+.072*u);
  const width=h*(street?.82+.14*v:.78+.24*v);
  const mirror=u>.5?-1:1;
  const c=[0xa9d2d3,0xcddeb9,0xc4d8c8,0xadc4cf,0xe2dbb1][Math.floor(random()*5)];
  const tint=new T.Color(c).multiplyScalar((local?1.31:1.04)*(.91+.25*random()));
  function layer(s,depth,offset,kind,flip){
   const start=pos.length/3,cut=depth?.29:0,bright=depth?.69:1;
   // The atlas has a small clear gutter between species.
   const rows=depth?[cut,1]:[0,.25,1];
   for(const y of rows)for(const edge of [0,1]){
    pos.push(x,base,z);
    shape.push((edge-(flip===1?mid:1-mid))*width*s+offset,h*(y*s+(1-s)*.6),h,depth);
    uv.push(.5*((kind%2)+.007+.986*(flip===1?edge:1-edge)),
            .5*(1-Math.floor(kind/2)+.021+.97*y));
    const k=bright*(.65+.65*y);
    shade.push(tint.r*k,tint.g*k,tint.b*k);
   }
   for(let j=1;j<rows.length;j++){
    const a=start+2*j;
    faces.push(a-2,a-1,a,a,a-1,a+1);
   }
  }
  if(local)shadow(x,z,street?.149:.043,width*.65,street?.52:.29);
  layer(1,0,0,species,mirror);
  if(local&&h>3.1&&!street)layer(.65+.13*u,-.146,(v-.5)*.24*width,(species+3)%4,-mirror);
 }
 // Maintain clearance at low windows once, in world space. A tree must
 // never change its height when it crosses the camera's foreground.
 const footprints=keys.map(code=>new T.Box3().setFromObject(buildings.get(code)));
 const groundPt=new T.Vector3();
 for(const [x,z,height,local] of treeRoots){
  let h=height;
  groundPt.set(x,1,z);
  for(const bounds of footprints){
   const distance=bounds.distanceToPoint(groundPt);
   h=Math.min(h,3.8+.28*distance);
  }
  if(z< -77&&z> -116.4&&x> -11&&x<8)h=Math.min(4.44,h);
  if(x> -57&&x< -43&&z< -100&&z> -116)h=Math.min(5.1,h);
  plant(x,z,h,local);
 }
 for(const [x,h] of avenue)plant(x,-119.14,h,true,true);
 const geo=new T.BufferGeometry();
 for(const [attr,data,n] of [['position',pos,3],['treeShape',shape,4],['uv',uv,2],['color',shade,3]])
  geo.setAttribute(attr,new T.Float32BufferAttribute(data,n));
 geo.setIndex(faces);geo.computeBoundingSphere();geo.boundingSphere.radius+=18;
 const mat=new T.MeshBasicMaterial({map:atlasMap,vertexColors:true,alphaTest:.31,alphaToCoverage:true});
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 treeShape;varying float crownFade;\n'+shader.vertexShader.replace('#include <project_vertex>', `
    float h=treeShape.z;
    float t=treeShape.y/treeShape.z;
    vec4 root=modelViewMatrix*vec4(position,1.);
    vec3 vertical=mat3(modelViewMatrix)*vec3(0.,1.,0.);
    float tilt=smoothstep(.08,.99,vertical.z);
    vec3 offset=vertical*(h*t);
    float bend=tilt*smoothstep(.0,.24,t);
    offset=mix(offset,vertical*(h*.607)+vec3(0.,(t-.607)*h,0.),bend);
    offset.x+=treeShape.x;
    offset.z+=treeShape.w*h;
    // The projected sun moves across the crown, not the trunk or its shadow.
    vec3 sun=mat3(viewMatrix)*normalize(vec3(-88.,84.,-46.));
    float side=clamp(treeShape.x/h*1.95,-1.,1.);
    float exposure=.28*side*sun.x+.19*(t-.52)*sun.y+.14*sun.z;
    vColor.rgb*=vec3(1.+exposure)+vec3(.039,.015,-.029)*max(exposure*3.,0.);
    vec4 mvPosition=root+vec4(offset,0.);
    gl_Position=projectionMatrix*mvPosition;
    crownFade=1.-smoothstep(.72,.99,vertical.z)*(1.-smoothstep(.15,.43,t));
  `);
  // Mip filtering and lower gesture resolution used to erase thin crowns.
  shader.fragmentShader='varying float crownFade;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
    vec2 scale=fwidth(vMapUv);
    float coverage=smoothstep(.005,.042,max(scale.x,scale.y));
    float a=diffuseColor.a*crownFade;
    float cut=alphaTest+.056-.16*coverage;
    #ifdef ALPHA_TO_COVERAGE
      float edge=clamp(.42*fwidth(a),.045,.16);
      diffuseColor.a=smoothstep(cut-edge,cut+edge,a);
      if(diffuseColor.a<=.001)discard;
    #else
      if(a<cut)discard;
    #endif
  `);
 };
 const trees=new T.Mesh(geo,mat);
 trees.name='Park_Broadleaves';trees.userData.pickable=false;model.add(trees);
 // A single, low-overdraw pass for the footprint and dappled crown shadow.
 // The park retains its baked occlusion, so only the new verge gets full shade.
 const decals=new T.BufferGeometry();
 decals.setAttribute('position',new T.Float32BufferAttribute(shadePos,3));
 decals.setAttribute('shadeUV',new T.Float32BufferAttribute(shadeUv,3));
 decals.setIndex(shadeFaces);
 const mask=new T.ShaderMaterial({
  depthWrite:false,transparent:true,uniforms:{foliage:{value:atlasMap}},
  vertexShader:`
   attribute vec3 shadeUV;
   varying vec3 vShadow;
   void main(){
    vShadow=shadeUV;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 vShadow;
   uniform sampler2D foliage;
   void main(){
    vec2 p=vShadow.xy;
    float contact=1.-smoothstep(.0,.13,length(p));
    vec2 delta=p-vec2(.18,.18);
    float canopy=1.-smoothstep(.23,.82,length(delta));
    float soft=texture2D(foliage,delta*vec2(.33,.31)+vec2(.246,.811),2.65).a;
    gl_FragColor=vec4(.074,.10,.118,min(.8,contact*.51+canopy*vShadow.z*(.33+.67*soft)));
   }`
 });
 const foot=new T.Mesh(decals,mask);
 foot.name='Tree_Footprints';foot.userData.pickable=false;model.add(foot);
}
