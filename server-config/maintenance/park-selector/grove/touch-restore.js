// Some touch browsers omit the compatibility click immediately after orbiting.
// Only translate a stationary, single-finger tap on the restore button.
function touchRestore(btn){
 let start;
 const cancel=()=>{start=null};
 btn.addEventListener('touchstart',e=>{
  start=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY,at:e.timeStamp}:null;
 },{passive:true});
 btn.addEventListener('touchmove',e=>{
  if(start&&(e.touches.length!==1||Math.hypot(start.x-e.touches[0].clientX,start.y-e.touches[0].clientY)>7))cancel();
 },{passive:true});
 btn.addEventListener('touchcancel',cancel,{passive:true});
 btn.addEventListener('touchend',e=>{
  const first=start;cancel();
  if(!first||e.touches.length||e.changedTouches.length!==1||e.timeStamp-first.at>550||!btn.isConnected||!e.cancelable)return;
  const point=e.changedTouches[0];
  if(Math.hypot(point.clientX-first.x,point.clientY-first.y)>7||!btn.contains(document.elementFromPoint(point.clientX,point.clientY)))return;
  e.preventDefault();
  btn.click();
 },{passive:false});
}
