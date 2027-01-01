const path=require('node:path');
module.exports=({view,replace})=>{
 const budget=JSON.stringify(path.join(__dirname,'budget.mjs'));
 view.park=`import {motionBudget} from ${budget};\n`+view.park;
 const park=(a,b)=>{view.park=replace(view.park,a,b)};
 // On WebKit keep the multisample surface allocated. Resize the viewport
 // only; a reallocating canvas can go blank despite successful readPixels.
 park('function rasterize(w,h){',`const motion=motionBudget();
const depthOnly=[renderer.getContext().DEPTH];
function rasterize(w,h){`);
 park(' const pixels=economy?1350000:phone?(active?(touchKit?425000:390000):2160000)',
      ' const pixels=touchKit&&phone?motion(active,performance.now(),economy,w*h):economy?1350000:phone?(active?390000:2160000)');
 park("active&&ratio>=1.15?'pixelated':'auto'","active&&ratio>=1?'pixelated':'auto'");
 park('  renderer.render(scene,shownCamera);',`  renderer.render(scene,shownCamera);
  if(touchKit&&(spin||dragging)){
   // Depth is cleared on the next frame. Keep color for the compositor.
   const gl=renderer.getContext();
   gl.invalidateFramebuffer(gl.FRAMEBUFFER,depthOnly);
  }`);
 park('  group.hidden=!numbered;', '  if(group.hidden===numbered)group.hidden=!numbered;');
};
