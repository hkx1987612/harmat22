// Local real-time renderer for the film only. No UI, tracking or sales feed.
const shots=[
 [ 0,10,[-84,192,-200,-18,2,-36,38],[-61,163,-194,-21,2,-41,39],0,0],
 [10,19,[-113,88,-162,-50,0,-77,48],[-87,73,-157,-49,2,-77,47],0,0],
 [19,26,[-61,23,-134,-49,3,-112,49],[-51,15,-133,-49,3,-112,46],0,0],
 [26,35,[-43,28,-95,-48,.5,-71,48],[-33,23,-80,-48,1,-71,46],0,0],
 [35,43,[-46,32,-67,-75,7.6,-95,40],[-50,29,-58,-75,7.6,-95,39],0,0],
 [43,52,[-46,62,-149,-48,4,-77,55],[-70,64,-147,-48,4,-77,55],0,1],
 [52,60,[-86,89,-162,-47,4,-78,46],[-105,109,-179,-45,3,-74,46],1,1]
];
const output=document.createElement('canvas'),ctx=output.getContext('2d',{alpha:false});
let width=1920,height=1080;
function initFilm(w,h){
 width=w;height=h;
 output.width=w;output.height=h;
 renderer.setPixelRatio(1);
 renderer.setSize(w,h,false);eye.aspect=w/h;
 const sun=scene.children.find(o=>o.isDirectionalLight);
 sun.shadow.mapSize.setScalar(3072);
 sun.shadow.map?.dispose();sun.shadow.map=null;
 Object.assign(sun.shadow.camera,{left:-76,right:76,top:76,bottom:-76,far:240});
 sun.target.position.set(-49,0,-78);sun.position.copy(sun.target.position).add(new V(-61,56,35));
 sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;
}
function still(s){
 const [a,b,start,end,sky,next]=shots.find(k=>s>=k[0]&&s<k[1])||shots.at(-1);
 const r=(s-a)/(b-a),f=r-.041*Math.sin(r*2*Math.PI);
 const [x,y,z,tx,ty,tz,fov]=start.map((v,i)=>lerp(v,end[i],f));
 const golden=lerp(sky,next,T.MathUtils.smoothstep(r,.06,.94));
 light(golden);scene.fog.density=.00114;
 eye.position.set(x,y,z);eye.fov=fov;eye.lookAt(tx,ty,tz);eye.updateProjectionMatrix();
 setView(new V(tx,ty,tz),false);
 renderer.render(scene,eye);
 ctx.drawImage(renderer.domElement,0,0,width,height);
 ctx.save();
 ctx.scale(width/1920,height/1080);
 const fade=ctx.createLinearGradient(0,700,0,1080);
 fade.addColorStop(0,'rgba(6,23,21,0)');fade.addColorStop(1,'rgba(4,20,20,.66)');
 ctx.fillStyle=fade;ctx.fillRect(0,700,1920,380);
 const title=s<10?1-T.MathUtils.smoothstep(s,6,8):T.MathUtils.smoothstep(s,52.3,53.8);
 ctx.fillStyle='#fffcf4';ctx.textBaseline='alphabetic';
 if(title>0){
   ctx.globalAlpha=title;
   ctx.font='72px Georgia';ctx.fillText('Harmat Lakópark',78,912);
   ctx.font='500 28px Segoe UI';ctx.fillText(s<10?'Budapest X. kerület  /  Harmat utca 22.':'harmat22.hu',81,969);
 }else{
   ctx.globalAlpha=T.MathUtils.smoothstep(s,8,9)*(1-T.MathUtils.smoothstep(s,50.7,52));
   ctx.font='37px Georgia';ctx.fillText('Harmat Lakópark',79,982);
 }
 ctx.globalAlpha=.94;ctx.font='500 22px Segoe UI';ctx.textAlign='right';
 ctx.fillText('Építészeti látványterv',1838,982);ctx.restore();
 return output;
}
const bytes=data=>{let s='';for(let i=0;i<data.length;i+=32768)s+=String.fromCharCode(...data.subarray(i,i+32768));return btoa(s)};
let encoder,results=[],errorReason;
window.movie={
 init:initFilm,
 still:s=>still(s).toDataURL('image/jpeg',.965).split(',')[1],
 async setup(){
   const config={codec:'avc1.640028',width,height,framerate:24,bitrate:13800000,latencyMode:'realtime',avc:{format:'annexb'}};
   const ok=await VideoEncoder.isConfigSupported(config);if(!ok.supported)return false;
   encoder=new VideoEncoder({output:c=>{const b=new Uint8Array(c.byteLength);c.copyTo(b);results.push(bytes(b))},error:e=>{errorReason=e.message}});
   encoder.configure(config);
   return true;
 },
 async step(i,n){
   for(let j=i;j<i+n;j++){
     const frame=new VideoFrame(still(j/24),{timestamp:Math.round(1000000*j/24)});
     encoder.encode(frame,{keyFrame:!((j%48))||shots.some(k=>k[0]*24===j)});frame.close();
   }
   await encoder.flush();if(errorReason)throw Error(errorReason);
   const answer=results;results=[];return answer;
 }
};
