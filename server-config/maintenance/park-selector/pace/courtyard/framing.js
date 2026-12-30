// Fit the actual outline of the mirrored L-shaped proxy on focus / resize
// only. A fixed lens during orbit prevents breathing as the silhouette turns.
const {distance:elevationDistance,hulls:elevationHulls,angles:clearance}=ELEVATION_GEOMETRY;
let tightLens=false;
// Keep OrbitControls' requested angle intact. Only the displayed camera,
// shared with picking, rises past the roof and descends on the far side.
function placeElevation(){
 const delta=portrait.position.copy(sheet.position).sub(orbit.target);
 const ring=clearance[id],angle=Math.atan2(delta.z,delta.x);
 const t=((angle/(2*Math.PI)+1)%1)*ring.length,i=Math.floor(t);
 const sample=d=>ring[(i+d+ring.length)%ring.length];
 // Cubic interpolation also keeps the pitch velocity continuous at north.
 const u=t-i,a=sample(0),b=sample(1);
 const floor=T.MathUtils.degToRad(a+(b-a)*u*u*(3-2*u)+
  .5*u*(1-u)*((1-u)*(b-sample(-1))-u*(sample(2)-a)));
 const pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z));
 const overlap=Math.max(0,.068-Math.abs(pitch-floor));
 const tilt=Math.max(pitch,floor)+overlap*overlap/(4*.068);
 const radius=elevationDistance*Math.cos(tilt);
 delta.set(radius*Math.cos(angle),elevationDistance*Math.sin(tilt),radius*Math.sin(angle)).add(orbit.target);
 portrait.lookAt(orbit.target);
 return tightLens?1:1+.93*Math.max(0,Math.sin(tilt)-.36);
}
function fitPhone(w,h,above,below){
 const mesh=buildings.get(id);
 if(!mesh)return;
 tightLens=true;
 placeElevation();
 const p=elevationHulls[id];
 const local=new T.Matrix4().makeRotationFromQuaternion(portrait.quaternion.clone().invert());
 local.multiply(new T.Matrix4().makeTranslation(-orbit.target.x,-orbit.target.y,-orbit.target.z));
 local.multiply(mesh.matrixWorld);
 const v=new V();
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(let i=0;i<p.length;i+=3){
  v.fromArray(p,i).multiplyScalar(.001).applyMatrix4(local);
  const k=elevationDistance/(elevationDistance-v.z);
  x0=Math.min(x0,v.x*k);x1=Math.max(x1,v.x*k);
  y0=Math.min(y0,v.y*k);y1=Math.max(y1,v.y*k);
 }
 // Keep the 40px floor buttons clear. Reserve vertical space for the
 // legend and the bottom apartment card without changing manual zoom.
 const left=54,right=13,upper=Math.max(above,88);
 const scale=Math.max((x1-x0)/Math.max(160,w-left-right),(y1-y0)/Math.max(130,h-upper-below));
 const cx=(x0+x1-(left-right)*scale)/2,cy=(y0+y1+(upper-below)*scale)/2;
 Object.assign(sheet,{left:cx-w*scale/2,right:cx+w*scale/2,top:cy+h*scale/2,bottom:cy-h*scale/2});
}
