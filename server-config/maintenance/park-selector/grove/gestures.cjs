const path=require('node:path');
module.exports=function refine(ctx){
 const {approved,modules,option,replace}=ctx;
 let park=require(path.join(approved,'precision.cjs'))(ctx);
 park=replace(park,'function orbitChanged(){',option('anchor.js')+'\nfunction orbitChanged(){\n if(zoomOrigin){keepPoint(zoomOrigin);zoomOrigin=null}');
 park=replace(park,'function resetGesture(){','function resetGesture(){\n resetPoint();');
 park=replace(park,'bottom:-h*unit/2-yShift});','bottom:-h*unit/2-yShift});\n  if(framed)reframe(offset.x,offset.y);');
 park=replace(park,',3.1);eye.updateProjectionMatrix();draw()}',',3.1);if(inElevation())keepPoint(null);else eye.updateProjectionMatrix();draw()}');
 let light=modules['status-light'];
 light=replace(light,/        bool chosen=id>0\. && id==activeHome\.x;[\s\S]*?\n      \}\n      #include <opaque_fragment>/,option('unitTint.glsl')+'\n      }\n      #include <opaque_fragment>');
 // Limit high frequency noise to resolvable scales when the camera is moving.
 light=replace(light,'+.067*(noiseAt(floor(surface*110.))-.5)','+.065*(1.-smoothstep(.006,.021,length(fwidth(surface))))*(noiseAt(floor(surface*110.))-.5)');
 light=replace(light,'+.06*noiseAt(floor(15.*sitePoint.xz))','+.03+.052*(noiseAt(floor(15.*sitePoint.xz))-.5)*(1.-smoothstep(.03,.095,length(fwidth(sitePoint))))');
 modules['status-light']=light;
 return park;
};
