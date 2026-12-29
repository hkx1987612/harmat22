// Let the browser paint the selected floor or building before submitting
// more work. This scheduler is only used during model preparation.
let quietUntil=0;
function givePriority(){
 quietUntil=performance.now()+145;
}
function listenToTaps(on){
 for(const type of ['pointerdown','pointerup','keydown'])
  window[on?'addEventListener':'removeEventListener'](type,givePriority,true);
}
listenToTaps(true);
async function yieldToInput(){
 const until=performance.now()+360;
 do{
  if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
  else await new Promise(resolve=>setTimeout(resolve,0));
  const rest=quietUntil-performance.now();
  if(rest>0)await new Promise(resolve=>setTimeout(resolve,rest));
 }while(quietUntil>performance.now()&&performance.now()<until);
}
async function drainUploads(){
 const gl=renderer.getContext();
 if(!gl.fenceSync||gl.isContextLost())return yieldToInput();
 const end=performance.now()+280;
 const token=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
 if(!token)return yieldToInput();
 try{
  gl.flush();
  await yieldToInput();
  while(!gl.isContextLost()&&performance.now()<end&&gl.clientWaitSync(token,0,0)===gl.TIMEOUT_EXPIRED)
   await new Promise(resolve=>setTimeout(resolve,5));
 }finally{gl.deleteSync(token)}
}
