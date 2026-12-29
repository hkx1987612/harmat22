// Keep the part of a facade under the wheel or pinch midpoint in place.
// Shifting the orthographic frame leaves the real orbit axis, hit mesh and
// light positions unchanged. Preserve fractions of the frame on resize.
const fingers=new Map(),offset=new T.Vector2();
let zoomOrigin=null,pinchCenter=null;
const inElevation=()=>eye===sheet&&visible&&keys.includes(id)&&!whole&&!top;
function rememberPoint(x,y){
 if(!inElevation())return;
 const box=canvas.getBoundingClientRect();
 zoomOrigin={x:(x-box.left)/box.width-.5,y:.5-(y-box.top)/box.height,zoom:eye.zoom};
}
const captureInput={capture:true,passive:true};
canvas.addEventListener('wheel',e=>rememberPoint(e.clientX,e.clientY),captureInput);
function recordFinger(e){
 if(e.pointerType!=='touch'||!inElevation())return;
 if(e.type==='pointerdown'){
   fingers.set(e.pointerId,[e.clientX,e.clientY]);
   if(fingers.size===2){
     const [a,b]=fingers.values();
     // Android sends the two moves separately. A rolling midpoint would
     // shift the view towards whichever finger arrived first.
     rememberPoint((a[0]+b[0])/2,(a[1]+b[1])/2);
     pinchCenter=zoomOrigin;
   }
 }
 if(fingers.size===2&&pinchCenter)zoomOrigin={...pinchCenter,zoom:eye.zoom};
}
canvas.addEventListener('pointerdown',recordFinger,captureInput);
canvas.addEventListener('pointermove',recordFinger,captureInput);
for(const event of ['pointerup','pointercancel','lostpointercapture']){
 canvas.addEventListener(event,e=>{
  if(fingers.delete(e.pointerId))zoomOrigin=pinchCenter=null;
 },captureInput);
}
function reframe(x,y){
 const dx=x*(eye.right-eye.left),dy=y*(eye.top-eye.bottom);
 eye.left+=dx;eye.right+=dx;eye.top+=dy;eye.bottom+=dy;
}
function keepPoint(point){
 if(!inElevation())return;
 const bound=.5*Math.max(0,1-1/eye.zoom);
 const change=point?1/Math.max(1,point.zoom)-1/Math.max(1,eye.zoom):0;
 const x=T.MathUtils.clamp(offset.x+(point?.x||0)*change,-bound,bound);
 const y=T.MathUtils.clamp(offset.y+(point?.y||0)*change,-bound,bound);
 reframe(x-offset.x,y-offset.y);
 offset.set(x,y);
 eye.updateProjectionMatrix();
}
function resetPoint(){
 offset.set(0,0);
 zoomOrigin=pinchCenter=null;
 fingers.clear();
}
