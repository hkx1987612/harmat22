// Offline-only camera pass. Use the actual opening scene, never the tour
// image or a published apartment snapshot. No capture code ships in app.js.
window.bakeFrame=key=>{
 const ratio=key===11?3:1.28-.082*key;
 const mix=key===11?0:key/10;
 const xs=key===11?2.45:key===0?1.43:1.082-.432*mix;
 const ys=key===11?.596:key===10?1.89:(1.03*(1.055-.432*mix)/(ratio-.041));
 const w=key===11?1860:key===0?1600:900;
 const h=Math.round(w*ys/xs);
 const cam=bird.clone();
 cam.aspect=w/h;
 cam.zoom=1;
 cam.fov=360*Math.atan(xs*h/w)/Math.PI;
 cam.position.set(-91.8,91.06+72*mix,-154.87-18*mix);
 const target=new V(-50.77+mix*15,2,-76.05+mix*5);
 cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 setView(target,false);
 renderer.setPixelRatio(1);
 renderer.setSize(w,h,false);
 phases.beforeRender(cam,true,key>1?400:1440);
 renderer.render(scene,cam);
 const webp=canvas.toDataURL('image/webp',.79).split(',')[1];
 const point=v=>{
   const p=v.clone().project(cam);
   return [Math.round((p.x+1)*w*50)/100,Math.round((1-p.y)*h*50)/100];
 };
 const blocks=keys.map(k=>point(coords.get(k)));
 const phases2=phaseData.map(({center})=>point(new V(center[0],.16,center[1])));
 const yard=phaseData[0].pts.map(([x,z])=>point(new V(x,.16,z)));
 // A tiny ID buffer mirrors the renderer's building-only hit test. Store
 // horizontal runs only, without collecting any visitor or sales data.
 const mw=480,mh=Math.round(mw*h/w);
 const buf=new T.WebGLRenderTarget(mw,mh);
 const ids=new T.Scene(),pixels=new Uint8Array(mw*mh*4);
 for(const [code,mesh] of buildings){
  const copy=new T.Mesh(mesh.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
  copy.matrixAutoUpdate=false;copy.matrix.copy(mesh.matrixWorld);
  copy.material.color.setRGB((keys.indexOf(code)+1)/255,0,0);
  ids.add(copy);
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
