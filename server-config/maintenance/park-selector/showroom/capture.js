// Offline-only camera pass. Use the actual opening scene, never the tour
// image or a published apartment snapshot. No capture code ships in app.js.
window.bakeFrame=key=>{
 const {mix,xs,w,h}=frameBounds(key);
 const cam=bird.clone();
 cam.aspect=w/h;
 cam.zoom=1;
 cam.fov=360*Math.atan(xs*h/w)/Math.PI;
 const target=new V();
 place(cam,target,mix);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 setView(target,false);
 renderer.setPixelRatio(1);
 renderer.setSize(w,h,false);
 phases.beforeRender(cam,true,key>1?400:1440);
 renderer.render(scene,cam);
 const webp=canvas.toDataURL('image/webp',key===0||key===11?.87:.84).split(',')[1];
 const point=v=>{
   const p=v.clone().project(cam);
   return [Math.round((p.x+1)*w*50)/100,Math.round((1-p.y)*h*50)/100];
 };
 const blocks=keys.map(k=>point(coords.get(k)));
 const phases2=phaseData.map(a=>{const [x,z]=anchor(a,mix);return point(new V(x,.16,z))});
 const yard=phaseData[0].pts.map(([x,z])=>point(new V(x,.16,z)));
 // A tiny ID buffer mirrors the renderer's building-only hit test. Store
 // horizontal runs only, without collecting any visitor or sales data.
 const mw=key===0||key===11?960:540,mh=Math.round(mw*h/w);
 const buf=new T.WebGLRenderTarget(mw,mh);
 const ids=new T.Scene(),pixels=new Uint8Array(mw*mh*4);
 for(const [code,mesh] of buildings){
  (hi.get(code)||mesh).traverse(child=>{
   if(!child.isMesh)return;
   const copy=new T.Mesh(child.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
  copy.matrixAutoUpdate=false;copy.matrix.copy(child.matrixWorld);
  copy.material.color.setRGB((keys.indexOf(code)+1)/255,0,0);
   ids.add(copy);
  });
 }
 renderer.setRenderTarget(buf);renderer.render(ids,cam);
 renderer.readRenderTargetPixels(buf,0,0,mw,mh,pixels);
 renderer.setRenderTarget(null);buf.dispose();
 ids.children.forEach(b=>b.material.dispose());
 const paths=['','','',''];
 for(let y=0;y<mh;y++){
  for(let x=0;x<mw;){
    const from=x,idx=((mh-y-1)*mw+x)*4,k=pixels[idx];x++;
    while(x<mw&&pixels[idx+(x-from)*4]===k)x++;
    if(k)paths[k-1]+='M'+from+' '+y+'h'+(x-from)+'v1H'+from+'Z';
  }
 }
 if(paths.some(p=>!p))throw Error('Missing roof');
 return {webp,w,h,xs,blocks,phases:phases2,yard,mw,mh,paths};
};
