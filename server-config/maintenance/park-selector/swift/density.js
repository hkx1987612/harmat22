// Supersample in the drawing buffer, not by stretching a screenshot. Orbit
// controls never change the projection when switching quality levels.
const coarse=matchMedia('(pointer:coarse)').matches;
const economy=navigator.connection?.saveData||navigator.deviceMemory<=2;
const limit=Math.min(renderer.capabilities.maxTextureSize,renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE));
let dragging=false,settle,baseZoom=1;
let bufferW=0,bufferH=0,lastRatio=0;
function rasterize(w,h){
 const phone=coarse||innerWidth<=840;
 const active=dragging||spin;
 const zoom=eye===bird?Math.max(eye.zoom/baseZoom,105/Math.max(1,eye.position.distanceTo(orbit.target))):eye.zoom;
 const close=zoom>1.3;
 const quality=phone?Math.min(3,Math.max(1.5,devicePixelRatio)):Math.min(3,Math.max(close?2.45:2,devicePixelRatio));
 const dpr=active?Math.min(quality,phone?1.22:1.35):quality;
 const pixels=economy?1350000:phone?(active?390000:2160000):(active?3040000:9140000);
 const maxSide=Math.min(limit,phone?3072:Math.max(3840,w,h));
 const ratio=Math.min(dpr,economy?1.5:3,Math.sqrt(pixels/(w*h)),maxSide/w,maxSide/h);
 if(w!==bufferW||h!==bufferH||Math.abs(ratio-lastRatio)>.0001){
   renderer.setDrawingBufferSize(w,h,ratio);
   bufferW=w;bufferH=h;lastRatio=ratio;
 }
}
let activeGesture=false,dragFrame=0;
function cancelDragFrame(){
 if(dragFrame)cancelAnimationFrame(dragFrame);
 dragFrame=0;
}
orbit.addEventListener('start',()=>{
 clearTimeout(settle);
 activeGesture=true;
});
orbit.addEventListener('end',()=>{
 activeGesture=false;
 clearTimeout(settle);
 if(!dragging)return;
 settle=setTimeout(()=>{cancelDragFrame();dragging=false;draw()},155);
});
function orbitChanged(){
 if(!activeGesture){draw();return}
 dragging=true;
 // OrbitControls can emit several changes between two screen refreshes.
 if(!dragFrame)dragFrame=requestAnimationFrame(()=>{dragFrame=0;draw()});
}
function resetGesture(){
 cancelDragFrame();
 clearTimeout(settle);
 activeGesture=false;
 dragging=false;
}
