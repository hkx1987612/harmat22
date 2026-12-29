// Build only. Orthographic contact and sun masks use the selected park meshes,
// including real cutout UVs. No drawing or ray tracing runs in the viewer.
window.bakeGarden=()=>{
 const W=1024,stage=new T.Scene(),camera=new T.OrthographicCamera(-128,128,128,-128,1,160);
 camera.position.set(-16,75,-25);
 camera.up.set(0,0,-1);
 camera.lookAt(-16,0,-25);
 const target=new T.WebGLRenderTarget(W,W,{depthBuffer:true});
 const zLimit={value:2},project={value:new T.Vector2()},vegetation=[],meshes=[],walls=[];
 const branches=[],data=new Uint8Array(W*W*4);
 const make=(o,mask)=>{
   const m=o.material;
   const mat=new T.ShaderMaterial({
    uniforms:{zLimit,project,atlas:{value:mask?m.map:null},cut:{value:m.alphaTest||.39}},
    side:T.DoubleSide,
    vertexShader:`
    varying vec2 uv0;varying float height;uniform vec2 project;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      height=p.y;uv0=uv;
      p.xz+=p.y*project;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader:`
    uniform sampler2D atlas;uniform float zLimit,cut;
    varying float height;varying vec2 uv0;
    void main(){
      if(height>zLimit||height<.075)discard;
      ${mask?'if(texture2D(atlas,uv0).a<cut)discard;':''}
      gl_FragColor=vec4(1.);
    }`
   });
   const copy=new T.Mesh(o.geometry,mat);
   copy.frustumCulled=false;copy.matrixAutoUpdate=false;copy.matrix.copy(o.matrixWorld);
   stage.add(copy);meshes.push(copy);
   if(mask)vegetation.push(copy);
   else if(/^[ABC][1-6]$/.test(o.name)||o.parent?.name?.startsWith('A'))walls.push(copy);
 };
 scene.updateMatrixWorld(true);
 scene.traverseVisible(o=>{
  if(!o.isMesh||!o.material.name)return;
  const n=o.material.name;
  if(['Ground','Streets','Context','Root_Shade','House_Shade'].includes(n)||o.material.transparent)return;
  const plant=n==='Canopy'||n==='Borders';
  if(n==='Canopy'){
    const a=o.geometry.attributes.plantBase;
    for(let i=0;i<a.count;i+=4)if(a.getY(i)>0){
      branches.push([a.getX(i),a.getZ(i),a.getY(i)]);
      i+=12;
    }
  }
  make(o,plant);
 });
 if(vegetation.length<2||!walls.length||branches.length<30)throw Error('Missing courtyard geometry');
 const previous=renderer.getClearColor(new T.Color());
 renderer.setRenderTarget(target);renderer.setClearColor(0,1);
 function pass(y,x,z){
  zLimit.value=y;project.value.set(x,z);
  renderer.render(stage,camera);
  renderer.readRenderTargetPixels(target,0,0,W,W,data);
  const a=new Uint8Array(W*W);
  for(let i=0;i<a.length;i++)a[i]=data[i*4];
  return a;
 }
 const near=pass(1.7,0,0);
 const high=pass(60,0,0);
 const shadow=new Float32Array(W*W);
 const count=21;
 for(let j=0;j<count;j++){
  const phi=j*2.399963,r=.042*Math.sqrt(j/count);
  const a=pass(60,88/84+r*Math.cos(phi),46/84+r*Math.sin(phi));
  for(let i=0;i<shadow.length;i++)shadow[i]+=a[i]/count;
 }
 for(const m of meshes)m.visible=vegetation.includes(m);
 const shrubs=pass(2.55,0,0);
 for(const [x,z,height] of branches){
  const px=(x+144)*4,py=(103-z)*4,rad=Math.min(11,2+height*.81);
  for(let y=Math.max(0,Math.floor(py-rad));y<=Math.min(W-1,py+rad);y++)
  for(let x=Math.max(0,Math.floor(px-rad));x<=Math.min(W-1,px+rad);x++){
    const t=Math.max(0,1-((x-px)**2+(y-py)**2)/(rad*rad));
    near[y*W+x]=Math.max(near[y*W+x],Math.round(255*t*t));
  }
 }
 renderer.setRenderTarget(null);renderer.setClearColor(previous,1);
 for(const m of meshes)m.material.dispose();
 target.dispose();
 // Three short separable box passes approximate a Gaussian in world units.
 function soft(src,r){
  const a=new Float32Array(src),b=new Float32Array(src.length);
  for(let j=0;j<3;j++){
   for(let y=0;y<W;y++){
    let sum=0;
    for(let x=-r;x<W;x++){
     if(x+r<W)sum+=a[y*W+x+r];
     if(x>r)sum-=a[y*W+x-r-1];
     if(x>=0)b[y*W+x]=sum/(2*r+1);
    }
   }
   for(let x=0;x<W;x++){
    let sum=0;
    for(let y=-r;y<W;y++){
     if(y+r<W)sum+=b[(y+r)*W+x];
     if(y>r)sum-=b[(y-r-1)*W+x];
     if(y>=0)a[y*W+x]=sum/(2*r+1);
    }
   }
  }
  return a;
 }
 const toes=soft(near,1),base=soft(near,4),sky=soft(high,11),mulch=soft(shrubs,1);
 const film=document.createElement('canvas');film.width=film.height=W;
 const ctx=film.getContext('2d'),im=ctx.createImageData(W,W);
 for(let i=0;i<shadow.length;i++){
  const j=i*4;
  im.data[j]=toes[i]*.78+base[i]*.60+sky[i]*.32;
  im.data[j+1]=shadow[i];
  im.data[j+2]=mulch[i];
  im.data[j+3]=255;
 }
 ctx.putImageData(im,0,0);
 const pack=document.createElement('canvas');
 pack.width=pack.height=864;
 const pctx=pack.getContext('2d');
 pctx.imageSmoothingQuality='high';
 pctx.drawImage(film,0,0,864,864);
 return {webp:pack.toDataURL('image/webp',.66).split(',')[1],parts:meshes.length,crowns:branches.length};
};
