const path=require('node:path');
const fs=require('node:fs');
module.exports=function grove(ctx){
 const {replace,option}=ctx;
 let park=require('./gestures.cjs')(ctx);
 // A multisampled, opaque canvas resolves leaf coverage only once. The
 // transparent default would blend the resolved edge with the page again.
 park=replace(park,"renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})",
   `const surface=document.createElement('canvas');
    const config={antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'};
    const gl=surface.getContext('webgl2',config);
    if(!gl)throw Error('WebGL unavailable');
    renderer=new T.WebGLRenderer({...config,canvas:surface,context:gl})`);
 let light=ctx.modules['status-light'];
 const patch=(a,b)=>{light=replace(light,a,b)};
 park=replace(park,'const above=compact?52:66,below=compact?96:innerWidth<=1120?118:82;',
    `const short=compact&&innerWidth>=610&&innerHeight<=478&&innerWidth>innerHeight;
  const above=short?44:compact?52:66,below=short?60:compact?96:innerWidth<=1120?118:82;`);
 const atlas=path.resolve('grove-build/soil.webp');
 if(!fs.existsSync(atlas)&&!process.argv.includes('--bake'))throw Error('Generate the shadow mask before packaging');
 const bitmap=process.argv.includes('--bake')?'':'data:image/webp;base64,'+fs.readFileSync(atlas).toString('base64');
 patch('const paths={value:null};', 'const paths={value:null};\nconst bakedGarden='+JSON.stringify(bitmap)+';\n'+option('receiver.js'));
 patch('const map=await new T.TextureLoader().loadAsync(window.tour.paving);',
    'const [map]=await Promise.all([new T.TextureLoader().loadAsync(window.tour.paving),loadReceiver()]);');
 patch("   if(key==='foliage'){",`   if(key==='garden'||key==='walk')lightGround(shader);
   if(key==='foliage'){
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',\`
      #include <normal_fragment_begin>
      // Use the rounded crown also for the direct and sky light.
      vec3 treeNormal=normalize(mat3(viewMatrix)*leafDirection);
      normal=normalize(mix(normal,treeNormal,.86));
      nonPerturbedNormal=normal;
    \`);`);
 patch("  case 'Ground':",`  case 'Streets':
   o.receiveShadow=true;
   m.roughness=1;
   layer(m,'walk','');
   break;
  case 'Ground':`);
 patch("m.roughness=1;m.alphaTest=.45;m.alphaToCoverage=false;",
    "m.roughness=1;m.alphaTest=.33;m.alphaToCoverage=true;m.shadowSide=T.DoubleSide;");
 patch(/   layer\(m,'foliage',[\s\S]+?\n   \x60\);/,"   layer(m,'foliage',\x60\n"+option('canopy.glsl')+
   `\n    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.55,.88,1.19),vec3(1.06,1.02,.88),leafTint),.30);
    diffuseColor.rgb+=vec3(.046,.036,.012)*gapLight*rise*outer*.45;
   `+"\x60);");
 patch("m.alphaTest=.47;m.roughness=.95;", "m.alphaTest=.34;m.alphaToCoverage=true;m.roughness=.94;");
 patch('totalEmissiveRadiance+=diffuseColor.rgb*(.18+.31*canopy*petals);',`
    float tip=smoothstep(.02,.58,sitePoint.y);
    diffuseColor.rgb*=mix(vec3(.69,.77,.82),vec3(1.21,1.06,1.13),tip);
    totalEmissiveRadiance+=diffuseColor.rgb*(.14+.42*canopy*petals+.095*tip);
   `);
 // Soften the transition from the masonry to the recessed bands.
 patch('stone*=1.-.065*underside;',`float toeShade=1.-smoothstep(.0,1.12,sitePoint.y);
     stone*=1.-.085*underside-.17*toeShade;
     stone*=mix(vec3(.89,.936,.976),vec3(1.),smoothstep(.04,1.3,sitePoint.y));`);
 patch('float reveal=1.-smoothstep(.0,.09,abs(seam-.09));',`float reveal=1.-smoothstep(.0,.09,abs(seam-.09));
     diffuseColor.rgb*=mix(vec3(.86,.903,.96),vec3(1.),smoothstep(.02,.75,sitePoint.y));`);
 park=replace(park,'sky.intensity=wide?1.42:1.89;', 'sky.intensity=wide?1.60:2.04;');
 patch("   shader.uniforms.streetMap=paths;", `   shader.uniforms.streetMap=paths;
   shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',\`
    ${option('sunlight.glsl')}
    #include <tonemapping_fragment>
   \`);`);
 ctx.modules['status-light']=light;
 return replace(park,'sun.shadow.normalBias=.024;', 'sun.shadow.normalBias=.021;');
};
