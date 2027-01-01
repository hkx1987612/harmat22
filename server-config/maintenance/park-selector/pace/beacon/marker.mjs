// Coordinates are relative to the 3D viewport, not to the full page or
// the WebKit back buffer. Include the leader in the clearance check.
export function labelOffset(x,y,width,height,obstacles){
 const wide=width>=640, stem=wide?36:24;
 const half=38, h=28;
 if(x<7||x>width-7)return null;
 for(const direction of [-1,1]){
  const dy=direction*(stem+h/2);
  const y1=Math.min(y-6,y+dy-h/2),y2=Math.max(y+6,y+dy+h/2);
  if(y1<4||y2>height-4)continue;
  let left=6,right=width-6;
  for(const r of obstacles){
   if(y1>=r.bottom+4||y2<=r.top-4)continue;
   if(r.left>x)right=Math.min(right,r.left-4);
   else left=Math.max(left,r.right+4);
  }
  if(right-left<2*half||x<left+6||x>right-6)continue;
  return {dx:Math.min(right-half,Math.max(left+half,x))-x,dy};
 }
 return null;
}

function envelope(unit,register){
 const [scale,cx,cz]=register(unit.b,unit.level);
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const path of unit.shapes)for(const [x,z] of path){
  left=Math.min(left,x);right=Math.max(right,x);
  top=Math.min(top,z);bottom=Math.max(bottom,z);
 }
 return [(left-cx)/scale,(top-cz)/scale,(right-cx)/scale,(bottom-cz)/scale];
}

export function createMarker(view,register,floors,pick){
 const marker=document.createElement('div'),label=document.createElement('span');
 marker.className='unit-beacon';
 marker.setAttribute('aria-hidden','true');
 marker.hidden=true;
 marker.append(label);
 view.append(marker);
 let hit,scheduled,last;
 const plans=new WeakMap();
 function hide(){
  if(!last)return;
  clearTimeout(scheduled);
  last=null;
  marker.hidden=true;
 }
 function position(unit,building,camera){
  const area=view.getBoundingClientRect();
  const {width:w,height:h}=area;
  if(!w||!h||!building.visible)return;
  const obstacles=[];
  for(const el of document.querySelectorAll('#floors,#tools,#corner,#legend,#full,.quick-rail,.quick-unit,#marks button:not([hidden])')){
   const r=el.getBoundingClientRect();
   if(r.width&&r.height)obstacles.push({left:r.left-area.left,top:r.top-area.top,right:r.right-area.left,bottom:r.bottom-area.top});
  }
  function showPoint(point){
   const q=point.clone().project(camera);
   if(Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))>1)return false;
   const x=(q.x+1)*w/2,y=(1-q.y)*h/2;
   const offset=labelOffset(x,y,w,h,obstacles);
   // Test against all visible buildings, never label the far side of the block.
   if(!offset||pick(area.left+x,area.top+y)!==unit)return false;
   marker.style.left=x+'px';
   marker.style.top=y+'px';
   marker.style.setProperty('--leader',Math.abs(offset.dy)+'px');
   marker.style.setProperty('--shift',offset.dx+'px');
   marker.classList.toggle('below',offset.dy>0);
   marker.dataset.state=unit.status;
   label.textContent=unit.code;
   marker.hidden=false;
   return true;
  }
  if(hit?.unit===unit&&showPoint(hit.point))return;
  // With a plan, list or deep link, probe the near faces at window height.
  // Never infer ownership from a footprint: only the normal picker can confirm it.
  if(!plans.has(unit))plans.set(unit,envelope(unit,register));
  const [x0,z0,x1,z1]=plans.get(unit),cx=(x0+x1)/2,cz=(z0+z1)/2;
  const local=building.worldToLocal(camera.position.clone());
  const dx=local.x-cx,dz=local.z-cz;
  const x=dx>0?x1:x0,z=dz>0?z1:z0;
  const xFace=[[x,cz],[x,cz+(z1-z0)*.28],[x,cz-(z1-z0)*.28]];
  const zFace=[[cx,z],[cx+(x1-x0)*.28,z],[cx-(x1-x0)*.28,z]];
  const probes=Math.abs(dx)>Math.abs(dz)?xFace.concat(zFace):zFace.concat(xFace);
  const y=floors[unit.level],height=floors[unit.level+1]-y;
  for(const ratio of [unit.level===0?.73:.55,.28]){
   for(const [px,pz] of probes){
    local.set(px,y+height*ratio,pz).applyMatrix4(building.matrixWorld);
    if(showPoint(local))return;
   }
  }
 }
 function place(unit,building,camera){
  if(last?.unit===unit&&last.state===unit.status&&last.view.equals(camera.matrixWorld)
    &&last.lens.equals(camera.projectionMatrix)&&last.width===view.clientWidth&&last.height===view.clientHeight)return;
  hide();
  last={unit,state:unit.status,view:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),
   width:view.clientWidth,height:view.clientHeight};
  scheduled=setTimeout(()=>position(unit,building,camera),64);
 }
 return {place,hide,remember(unit,point){hit=point?{unit,point}:null;hide()}};
}
