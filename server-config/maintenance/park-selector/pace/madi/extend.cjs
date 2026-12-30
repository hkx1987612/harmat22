// Preview only. Do not edit the studio assets or the apartment hit meshes.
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
    '\n    if(abs(sitePoint.x+.30)<2.956 && sitePoint.z> -111.86 && sitePoint.z< -79.12)discard;')+
    '\nexport {center as plantFocus,focused as plantDetail};';
 park('import {setView,courtyard,','import {plantFocus,plantDetail,setView,courtyard,');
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
