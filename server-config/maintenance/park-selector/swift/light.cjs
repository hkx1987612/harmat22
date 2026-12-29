// Keep the site's baked lighting; omit the additional sun, haze and shadow pass.
module.exports=({park,modules,option,replace})=>{
 const sub=(a,b)=>{park=replace(park,a,b)};
 sub(/ const air=new T\.Fog[^;]*;/,'');
 sub(/ const sky=new T\.HemisphereLight[^;]+;\s+const sun=[^\n]+/," const sky=new T.HemisphereLight('#fcfdff','#b8bdb4',3.04);scene.add(sky);");
 sub(/ renderer\.shadowMap\.enabled=true;[\s\S]*?sun\.shadow\.camera\.updateProjectionMatrix\(\);/,' renderer.shadowMap.enabled=false;');
 sub(/  scene.fog=wide\?air:null;[\s\S]+?renderer.shadowMap.needsUpdate=true;/,'  sky.intensity=wide?3.06:3.15;');
 sub(/  sun.target.position.copy\(target\);[^\n]+\n  renderer.shadowMap.needsUpdate=true;/,'');
 sub(/  const signature=String\(id\)[\s\S]*?renderer.shadowMap.needsUpdate=true;\s+}/,'');
 sub('import {createPhases,siteCodes}', 'import {createPhases,siteCodes,areas as parcels}');
 sub('  scene.add(model);','  scene.add(model);\n  const groups=[];');
 sub('    parkMaterial(o);',"    parkMaterial(o);if(o.material.name==='Canopy')groups.push(o);if(o.material.name==='House_Shade')o.visible=false;");
 sub("  if(buildings.size!==14)",option("park-extra.js")+"\n"+option('post.js').replace('// VEHICLE_INSERT',()=>option('vehicles.js'))+"\n  if(buildings.size!==14)");
 let s=modules['status-light'];
 s=s.replace('haze=clamp((y-115)/24,0,1)','haze=0')
    .replace(/const sun=Math.pow\(Math.max\(0,Math.cos\(a\+\.57\)\),8\);/,'const sun=0;')
    .replace(/float glint=pow[^;]+;/,'').replace('+vec3(.20,.175,.149)*glint','');
 if(/T\.Fog|DirectionalLight|sun\.|\.fog=/.test(park)||s.includes('const sun=Math.')||s.includes('*glint;'))throw Error('direct light');
 // Trim only vegetation fragments intruding past the actual ramp edges.
 s=replace(s,"if(key==='garden'||key==='walk')lightGround(shader);",`if(key==='garden'||key==='walk')lightGround(shader);
   if(key==='foliage'||key==='borders')shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',\x60
   #include <clipping_planes_fragment>
   vec2 gateD=sitePoint.xz-vec2(-28.11,59.15);
   float tDrive=dot(gateD,vec2(.0625,-.99804));
   if(tDrive>6. && tDrive<28. && abs(dot(gateD,vec2(.99804,.0625)))<3.19)discard;
   \x60);`);
 modules['status-light']=s;
 return park;
};
