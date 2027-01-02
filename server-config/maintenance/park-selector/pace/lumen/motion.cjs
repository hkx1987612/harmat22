// Keep the existing GL layer and selection surface alive.
module.exports=({view,replace})=>{
 const park=(a,b)=>{view.park=replace(view.park,a,b)};
 park('let fixedW=0,fixedH=0;',`let fixedW=0,fixedH=0;
const relay=touchKit && (navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches) && devicePixelRatio>=2
 ? motionRelay(renderer.getContext(),canvas) : null;`);
 park('motion(active,performance.now(),economy,w*h)',
      '(active&&relay?.engaged()? (economy?318000:Math.max(282000,Math.min(w*h,850000))) : motion(active,performance.now(),economy,w*h))');
 park('  if(touchKit&&(spin||dragging)){',`  relay?.present(spin||dragging,width,height,lastRatio);
  if(touchKit&&(spin||dragging)){`);
 park("  if(changed||!active||unit!==selected)marker.hide();",
      "  if(changed||!active||unit!==selected){marker.hide();relay?.stop()}");
 park('export function park(onBlock,buttons,unavailable,onUnit,eligible,onPhase,onCommon){',`
// A cropped Retina canvas can still be composited at its full backing size.
// Only on sustained missed deadlines, present the smaller viewport through
// one reusable pixel-pack buffer. Never wait for the GPU or queue old views.
function motionRelay(gl,canvas){
 const pack=gl.PIXEL_PACK_BUFFER;
 let buffer,screen,ctx,data,bytes,fence,follow;
 let last=0,count=0,slow=0,disabled=false,proven=false,shown=false;
 let sample=0,directTime=0,n=0,start=0;
 function clearPending(){
  if(follow)cancelAnimationFrame(follow);
  if(fence)gl.deleteSync(fence);
  follow=fence=null;
 }
 function stop(){
  clearPending();
  if(shown){
   canvas.style.opacity='';
   screen.remove();
   shown=false;
  }
  count=slow=sample=last=n=start=0;
 }
 function disable(){
  stop();
  if(buffer)gl.deleteBuffer(buffer);
  buffer=screen=ctx=data=bytes=null;
  disabled=true;
 }
 function allocate(w,h){
  if(screen?.width===w&&screen.height===h)return;
  stop();
  screen??=document.createElement('canvas');
  screen.setAttribute('aria-hidden','true');
  screen.style.cssText='position:absolute;inset:0;pointer-events:none;transform:scaleY(-1);image-rendering:pixelated';
  screen.width=w;screen.height=h;
  ctx=screen.getContext('2d',{alpha:false});
  data=ctx.createImageData(w,h);
  bytes=new Uint8Array(data.data.buffer);
  buffer??=gl.createBuffer();
  if(!buffer)throw Error('No pixel buffer');
  gl.bindBuffer(pack,buffer);
  gl.bufferData(pack,bytes.length,gl.STREAM_READ);
  if(gl.getBufferParameter(pack,gl.BUFFER_SIZE)!==bytes.length)throw Error('Incomplete pixel buffer');
 }
 function show(){
  follow=0;
  if(!fence)return;
  const status=gl.clientWaitSync(fence,0,0);
  if(status===gl.TIMEOUT_EXPIRED)return;
  if(status===gl.WAIT_FAILED)return disable();
  gl.deleteSync(fence);fence=null;
  gl.bindBuffer(pack,buffer);
  gl.getBufferSubData(pack,0,bytes);
  gl.bindBuffer(pack,null);
  if(bytes[3]!==255)return disable();
  ctx.putImageData(data,0,0);
  if(!shown){
   canvas.after(screen);
   canvas.style.opacity='0';
   shown=true;
  }
  if(proven)return;
  const now=performance.now();
  if(!n++)start=now;
  if(n===14){
   // Software readback is not a win on every WebKit implementation.
   if((now-start)/13>directTime*.98)return disable();
   proven=true;
  }
 }
 function present(active,w,h,scale){
  if(disabled)return;
  if(!active||Math.min(w,h)>500||canvas.width*canvas.height<1100000)return stop();
  try{
   const now=performance.now(),dt=now-last;
   last=now;
   // Ignore pauses with a finger held down, and bursts of duplicate events.
   if(dt>90)n=0;
   if(!buffer){
    if(dt<8||dt>90){count=slow=sample=0;return}
    if(dt>33.5)slow++;
    sample+=dt;
    if(++count<6)return;
    if(slow<4){count=slow=sample=0;return}
    directTime=sample/count;
   }
   const x=Math.min(canvas.width,Math.floor(w*scale)),y=Math.min(canvas.height,Math.floor(h*scale));
   if(x*y>460000)return stop();
   allocate(x,y);
   if(follow){cancelAnimationFrame(follow);follow=0}
   if(fence)show();
   if(disabled)return;
   if(fence)return disable();
   gl.bindBuffer(pack,buffer);
   gl.readPixels(0,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,0);
   gl.bindBuffer(pack,null);
   fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
   if(!fence)return disable();
   gl.flush();
   follow=requestAnimationFrame(()=>{try{show()}catch{gl.bindBuffer(pack,null);disable()}});
  }catch{gl.bindBuffer(pack,null);disable()}
 }
 canvas.addEventListener('webglcontextlost',disable);
 return {present,stop,engaged:()=>!!buffer&&!disabled};
}

export function park(onBlock,buttons,unavailable,onUnit,eligible,onPhase,onCommon){`);
};
