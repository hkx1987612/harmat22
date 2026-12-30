module.exports=({view,replace})=>{
 const park=(from,to)=>{view.park=replace(view.park,from,to)};
 // A media-query change can redraw at the new buffer size before the resize
 // observer fires. Fit the camera independently, before submitting that frame.
 park(' function fit(){\n  const w=view.clientWidth,h=view.clientHeight;\n  if(!w||!h)return;',`
 let lensWidth=0,lensHeight=0;
 function fit(){
  const w=view.clientWidth,h=view.clientHeight;
  if(!w||!h)return;
  projectView(w,h);
  draw();
 }
 function projectView(w,h){
  lensWidth=w;lensHeight=h;`);
 park('    eye.updateProjectionMatrix();\n    draw();\n    return;',
      '    eye.updateProjectionMatrix();\n    return;');
 park('  eye.updateProjectionMatrix();draw();\n }\n let broad=0;',
      '  eye.updateProjectionMatrix();\n }\n let broad=0;');
 park('  rasterize(view.clientWidth,view.clientHeight);',`
  const width=view.clientWidth,height=view.clientHeight;
  if(lensWidth!==width||lensHeight!==height)projectView(width,height);
  rasterize(width,height);`);
 park('bufferW===view.clientWidth&&bufferH===view.clientHeight',
      'lensWidth===view.clientWidth&&lensHeight===view.clientHeight');
 // Short, wide phones should use the existing side panel, not the tablet
 // floating card. The same height threshold selects the short camera fit.
 view.app=replace(view.app,"const shortScreen=matchMedia('(max-width:840px) and (max-height:515px)');",`
const shortScreen=matchMedia('(max-height:515px)');
// The WordPress host has a 300px minimum even if less is visible below
// its header. In that case the parent can resize without resizing the iframe.
if(window.frameElement){
 const frame=window.frameElement;
 function visibleInset(){
  const clip=innerHeight<=300&&!document.fullscreenElement?
    Math.min(60,Math.max(0,frame.getBoundingClientRect().bottom-parent.innerHeight)):0;
  document.documentElement.style.setProperty('--park-clip',clip+'px');
 }
 function watchInset(){
  parent.addEventListener('resize',visibleInset);
  visibleInset();
 }
 watchInset();
 window.addEventListener('resize',visibleInset);
 window.addEventListener('pageshow',watchInset);
 window.addEventListener('pagehide',()=>parent.removeEventListener('resize',visibleInset));
}`);
 park('const short=compact&&innerWidth>=610&&innerHeight<=478&&innerWidth>innerHeight;',
      'const short=innerHeight<=515&&innerWidth>innerHeight;');
 // On a shallow canvas the roof and the bottom tools, not the width,
 // define the available frame. Reuse the same measured facade hull.
 park('if(framed&&compact&&w<620&&!short)fitPhone(w,h,above,fitBottom);',
      'if(framed&&(short||compact&&w<620))fitPhone(w,h,above,fitBottom,short);');
 park('function fitPhone(w,h,above,below){','function fitPhone(w,h,above,below,short){');
 park('const left=54,right=13,upper=Math.max(above,88);',`
 const left=54,right=short?46:13,upper=short?(w<460?43:32):Math.max(above,88);
 if(short)below=49;`);
 park('Math.max(130,h-upper-below)','Math.max(short?108:130,h-upper-below)');
};
