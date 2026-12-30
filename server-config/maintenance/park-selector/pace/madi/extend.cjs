// The street, trees and detail lens leave the studio meshes unchanged.
const fs=require('node:fs'),path=require('node:path');
module.exports=({view,fast,option,replace,read,out,save})=>{
 const add=name=>option('madi/'+name);
 const park=(from,to)=>{view.park=replace(view.park,from,to)};
 const atlas='madi-trees.webp';
 save(atlas,fs.readFileSync(path.join(__dirname,atlas)));
 const html=read(path.join(out,'index.html'));
 save('index.html',replace(html,'<script src="app.js">','<link rel="preload" href="'+atlas+'" as="image" fetchpriority="low"><script src="app.js">'));
 const clip='if(abs(ramp.x)<3.05 && ramp.y>9.52 && ramp.y<27.95)discard;';
 fast['status-light']=replace(fast['status-light'],clip,clip+
    '\n    if(abs(sitePoint.x+.30)<2.956 && sitePoint.z> -111.86 && sitePoint.z< -79.12)discard;');
 const shade=(a,b)=>{fast['status-light']=replace(fast['status-light'],a,b)};
 // Keep the original crossed-plane trees steady if the atlas times out.
 shade(/     if\(closeView>\.5&&plantBase\.y>2\.8\)\{[\s\S]*?transformed\.y\*=k;\s*\}/,'');
 shade('viewGlass+=vec3(.028,.039,.045)*smoothstep(.23,.89,fresnel);',`
    float daylight=max(0.,dot(reflected,normalize(vec3(-88.,84.,-46.))));
    daylight*=daylight;
    daylight*=daylight;
    viewGlass+=vec3(.028,.039,.045)*smoothstep(.23,.89,fresnel)
      +vec3(.124,.116,.096)*daylight*daylight*skyOcclusion;`);
 park(' function draw(){',add('daylight.js')+'\n function draw(){');
 park('  sky.intensity=wide?3.06:3.15;', '  sky.intensity=wide?2.68:2.79;');
 park('  renderer.render(scene,eye);', '  shownCamera=frameCamera();\n  renderer.render(scene,shownCamera);');
 park('clone().project(eye)','clone().project(shownCamera)');
 park('rect.height),eye);','rect.height),shownCamera);');
 park(" Promise.all([load('park'),paving()]).then(async ([model])=>{",`
 const plantingMap=new T.TextureLoader().loadAsync('./madi-trees.webp').catch(()=>null);
 Promise.all([load('park'),paving()]).then(async ([model])=>{`);
 // Use the existing planting survey and phase III clearance. A delayed or
 // unavailable atlas must never stall navigation or leave an empty park.
 park("const canopy=groups.find",`
const atlasMap=await Promise.race([plantingMap,new Promise(resolve=>setTimeout(resolve,85,null))]);
const treeRoots=[];
const canopy=groups.find`);
 park('  const tags=new Uint8Array(pos.count)',`
  const active=new Uint8Array(pos.count);
  if(atlasMap)for(const v of index.array)active[v]=1;
  const tags=new Uint8Array(pos.count)`);
 park('   const inner=local(x,z);',`
   const inner=local(x,z);
   if(atlasMap&&tree){
    if(active[i]&&!(z < -116.3 && z > -121 && x < 5 && x > -97))
     treeRoots.push([x,z,b.getY(i),inner]);
    tags.fill(3,i,i+n);i+=n;continue;
   }`);
 park('   for(let j=0;j<42;j++)greenery.push',`
   if(atlasMap){
    for(const [x,z,height] of greenery.splice(0,5)){
     const root=new T.Vector3(x,0,z).applyQuaternion(booth.quaternion).add(booth.position);
     treeRoots.push([root.x,root.z,height,true]);
    }
   }
   for(let j=0;j<42;j++)greenery.push`);
 // Reuse the phase III saloon geometry and paint program, not the original transforms.
 park(' function car(x,z,reverse,tint){',' function car(x,z,reverse,tint,extra){');
 park('  booth.add(mesh);','  if(extra){extra(mesh);return}\n  booth.add(mesh);');
 park(' car(1.287,-23.7,false,0xf1f0eb);'," car(1.287,-23.7,false,0xf1f0eb);\n"+add('cars.js'));
 const gate="  if(buildings.size!==4)throw Error('Missing buildings');";
 park(gate,replace(add('frontage.js'),'// MADI_SURFACES',add('materials.glsl'))+'\n'+add('trees.js')+'\n'+gate);
};
