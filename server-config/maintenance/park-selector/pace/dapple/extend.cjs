// Extend the warm-brick build without changing the material tint or the key lights.
module.exports=({view,fast,replace})=>{
 const park=(a,b)=>{view.park=replace(view.park,a,b)};
 const shade=(a,b)=>{fast['status-light']=replace(fast['status-light'],a,b)};

 // Reuse the same four-species atlas, seed sequence and vertex buffer.
 // Child boughs have real x/z positions, so they overlap differently on a turn.
 park('  const mid=[.517,.495,.503,.5][species];',
      '  const branch=6.2831853*w+2.7*u;');
 park(`   const start=pos.length/3,cut=depth?.29:0,bright=depth>0?1.05:depth?.69:1;`,
      `   const start=pos.length/3,mid=[.517,.495,.503,.5][kind];
   const cut=depth?.35:0,bright=depth>0?1.14:depth?.73:1;
   const bx=x+offset*Math.cos(branch),bz=z+offset*Math.sin(branch);
   const facing=offset?Math.max(-1,Math.min(1,(-.88*(bx-x)-.46*(bz-z))/(.17*width))):0;`);
 park(`   const rows=depth?[cut,1]:[0,.25,1];`,
      `   const rows=depth?[cut,.66,1]:local?[0,.25,.64,1]:[0,.25,1];`);
 park(`    pos.push(x,base,z);
    shape.push((edge-(flip===1?mid:1-mid))*width*s+offset,h*(y*s+(1-s)*.6),h,depth);`,
      `    pos.push(bx,base,bz);
    shape.push((edge-(flip===1?mid:1-mid))*width*s,h*(y*s+(1-s)*(depth>0?.69:.535)),h,depth);`);
 park(`    const k=bright*(.57+.745*y)*(1.+(edge-.5)*.064*mirror);
    shade.push(tint.r*k,tint.g*k,tint.b*k);`,
      `    const lift=local?(.38+.81*y+.29*y*y+.11*facing):(.57+.745*y);
    const k=bright*lift*(1.+(edge-.5)*.064*mirror);
    const tip=local?Math.max(-.55,y-.56+.26*facing):0;
    shade.push(tint.r*k*(1.+tip*.21),tint.g*k*(1.+tip*.058),tint.b*k*(1.-tip*.15));`);
 park(`  if(gardenTree)shadow(x+.67*h,z+.352*h,.041,width*.70,-1-species);`,
      `  if(gardenTree||(local&&!street&&h>3.4&&x>-95&&z>-109))
   shadow(x+.66*h,z+.345*h,.041,width*.75,-1-species);`);
 park(`   layer(.69,-.118,(v-.5)*width*.61,(species+1)%4,-mirror);
   layer(.53,.105,(u-.5)*width*.52,(species+3)%4,mirror);
  }else if(local&&h>3.1&&!street)layer(.65+.13*u,-.146,(v-.5)*.24*width,(species+3)%4,-mirror);`,
      `   layer(.67+.08*v,-.049,-(.15+.096*u)*width,(species+1)%4,-mirror);
   layer(.51+.12*u,.048,(.17+.083*v)*width,(species+3)%4,mirror);
  }else if(local&&h>3.1&&!street){
   layer(.65+.13*u,-.068,-(.12+.08*v)*width,(species+3)%4,-mirror);
   if(v>.43)layer(.51+.087*u,.038,(.13+.053*u)*width,(species+1)%4,mirror);
  }`);
 park('.38*density*feather','.435*density*feather');
 park('float exposure=.28*side*sun.x+.19*(t-.52)*sun.y+.14*sun.z;',
      'float exposure=.35*side*sun.x+.27*(t-.52)*sun.y+.14*sun.z;');

 // Reuse the surveyed footprint receiver. Separate short-range contact from the
 // broad cast shadow. Keep both ramp masks and the neighbour cutaway intact.
 shade('float footing=occlusion*(1.-occlusion);',
       'float toe=smoothstep(.35,.91,occlusion);float footing=occlusion*(1.-occlusion);');
 shade('1.-vec3(.468,.401,.318)*occlusion-vec3(.17,.14,.12)*footing;',
       '1.-vec3(.545,.482,.398)*occlusion-vec3(.42,.36,.29)*footing-.098*toe;');
 shade('1.-vec3(.282,.238,.172)*shelter;','1.-vec3(.335,.286,.226)*shelter;');

 // Fade contrast on the environment only, relative to the centre of the estate.
 // No fog pass, extra depth texture or dependence on the camera's zoom distance.
 shade('function lightGround(shader){',`export function softenDistance(shader){
 const decl='varying float parkDepth;\\n';
 shader.vertexShader=decl+shader.vertexShader.replace('#include <worldpos_vertex>',
  'vec2 landscape=(modelMatrix*vec4(transformed,1.)).xz;\\n'+
  'parkDepth=dot(landscape-vec2(-26.,-33.),-vec2(viewMatrix[0][2],viewMatrix[2][2]));\\n'+
  '#include <worldpos_vertex>');
 shader.fragmentShader=decl+shader.fragmentShader.replace('#include <colorspace_fragment>',
  'gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.626,.652,.633),.205*smoothstep(69.,224.,parkDepth));\\n#include <colorspace_fragment>');
}
function lightGround(shader){`);
 shade("if(key==='garden'||key==='walk')lightGround(shader);",
  `if(key==='garden'||key==='walk')lightGround(shader);
   if(['garden','walk','street','foliage'].includes(key))softenDistance(shader);
   if(key==='model'||key==='model-planned'||key.startsWith('detail-')){
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
     'diffuseColor.rgb*=.78+.22*smoothstep(-.03,1.04,sitePoint.y);\\n#include <roughnessmap_fragment>');
   }`);
 park('import {setView,courtyard,','import {softenDistance,setView,courtyard,');
 park("scene.background=new T.Color('#dfecec');","scene.background=new T.Color('#e6ece8');");
 park("const rim=new T.Mesh(other,m);rim.name='Outside_Green';","m.onBeforeCompile=softenDistance;\n   const rim=new T.Mesh(other,m);rim.name='Outside_Green';");
 park(' };\n const trees=new T.Mesh(geo,mat);','  softenDistance(shader);\n };\n const trees=new T.Mesh(geo,mat);');
 // Preserve one CSS pixel per point on tablets when the six-frame
 // WebKit sample is slow. Filtered upscaling here was slower than 1:1.
 const fs=require('node:fs');
 const budget=fs.readFileSync(require.resolve('../glide/budget.mjs'),'utf8');
 const gate=replace(budget.replace('export function motionBudget','function motionBudget'),
  'return Math.max(limited?318000:425000,Math.min(area,850000));',
  'return Math.max(limited?282000:425000,Math.min(area,850000));');
 park(/import \{motionBudget\} from [^\n]+;/,gate);
};
