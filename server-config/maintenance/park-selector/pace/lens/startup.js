// Load the addressable selector independently of WebGL. The plan and the
// photographic hit masks are already interactive while the camera starts.
const bootPark=()=>{
 const failed=()=>{failure=true;$('pending').classList.add('failed');queueMicrotask(()=>{$('pending').hidden=false;change(code)})};
 if(!window.makePark)return failed();
 renderer=window.makePark(change,marker,failed,u=>choose(u,false),valid,enterPhase,showCommon);
 if(renderer)stage()
};
function startScene(){
 const script=document.createElement('script');
 script.src='engine.js';script.async=true;
 script.onload=()=>requestAnimationFrame(()=>setTimeout(bootPark,0));
 script.onerror=bootPark;document.head.append(script);
}
requestAnimationFrame(()=>requestAnimationFrame(startScene));
