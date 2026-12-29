// Some WebKit compositors lose the WebGL layer when the backing store
// changes size. Keep it allocated between gestures and crop just the
// rendered viewport. This uses one canvas, no frame copies or readbacks.
const touchKit=(navigator.vendor.startsWith('Apple')||/AppleWebKit/.test(navigator.userAgent)&&!/(?:Chrom|Edg)/.test(navigator.userAgent))&&(innerWidth<=840||navigator.maxTouchPoints>0);
let fixedW=0,fixedH=0;
function resizeScene(w,h,ratio){
 if(!touchKit){
  renderer.setDrawingBufferSize(w,h,ratio);
  // Align the raster and viewport at fractional phone ratios (e.g. 2.625).
  if(!Number.isInteger(w*ratio)||!Number.isInteger(h*ratio)){
   renderer.setViewport(0,0,canvas.width/ratio,canvas.height/ratio);
  }
  return;
 }
 if(!fixedW){
  const max=Math.min(limit,3072),dpr=Math.min(Math.max(1.5,devicePixelRatio),3);
  const ceiling=Math.min(dpr,economy?1.5:3,Math.sqrt((economy?1350000:2160000)/(w*h)),max/w,max/h);
  fixedW=Math.floor(w*ceiling);fixedH=Math.floor(h*ceiling);
  renderer.setDrawingBufferSize(fixedW,fixedH,1);
  view.style.overflow='hidden';
  canvas.style.transformOrigin='0 100%';
  renderer.setScissorTest(true);
 }
 const px=Math.min(fixedW,Math.floor(w*ratio)),py=Math.min(fixedH,Math.floor(h*ratio));
 renderer.setViewport(0,0,px,py);
 renderer.setScissor(0,0,px,py);
 canvas.style.transform=px===fixedW&&py===fixedH?'none':'scale('+(fixedW/px)+','+(fixedH/py)+')';
}
