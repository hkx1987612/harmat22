const path=require('node:path');
module.exports=function buildRim({lib,parts}){
 const T=require(require.resolve('three',{paths:[lib]}));
 const {areas}=require(path.join(parts,'phase-labels.js'));
 const {place,frameBounds,anchor}=require('../lens.js');
 // Keep the four corners on the same perimeter plane as the original divider.
 const rim=areas[0].pts.slice(0,4).map(([x,z])=>[x,.16,z]);
 const labels={};
 const frames=Array.from({length:12},(_,k)=>{
  const {mix,xs,w,h}=frameBounds(k);
  const c=new T.PerspectiveCamera(360*Math.atan(xs*h/w)/Math.PI,w/h,.21,1600);
  place(c,new T.Vector3(),mix);c.updateProjectionMatrix();c.updateMatrixWorld();
  if(!mix)labels[k]=areas.map(a=>{
   const [x,z]=anchor(a,mix);
   const v=new T.Vector3(x,.16,z).project(c);
   return [+((v.x+1)*w*.5).toFixed(2),+((1-v.y)*h*.5).toFixed(2)];
  });
  return rim.map(p=>{
    const v=new T.Vector3(...p).project(c);
    return [+((v.x+1)*.5).toFixed(6),+((1-v.y)*.5).toFixed(6)];
  });
 });
 return {rim,frames,labels};
};
