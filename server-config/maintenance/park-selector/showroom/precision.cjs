const path=require('node:path');
module.exports=function premium({park,modules,part,replace,parts,option}){
 const mod=(a,b)=>{park=replace(park,a,b)};
 mod('import {framing} from '+JSON.stringify(path.join(parts,'framing.js')),'import {framing,frameBounds,place,anchor} from '+JSON.stringify(path.join(__dirname,'lens.js')));
 mod(/    orbit.target.set\(-50.77.+\n    eye.position.+\n    eye.lookAt\(orbit.target\);/,'    place(eye,orbit.target,mix);');
 mod('let eye=sheet;',`let eye=sheet;
 const air=new T.Fog(0xd4e1e9,134,422);`);
 mod(' function fit(){',option('panes.js')+'\n'+option('density.js')+'\n function fit(){');
 mod('orbit.addEventListener(\'change\',draw);',"orbit.addEventListener('change',orbitChanged);");
 mod('  sightline();','  rasterize(view.clientWidth,view.clientHeight);\n  sightline();');
 mod('renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));renderer.setSize(w,h,false);draw();','draw();');
 mod('renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));renderer.setSize(w,h,false);eye.updateProjectionMatrix();','eye.updateProjectionMatrix();');
 mod('    eye.zoom=lens.zoom;',`    const manual=eye.zoom/baseZoom;
    baseZoom=lens.zoom;eye.zoom=baseZoom*manual;`);
 mod('    place(eye,orbit.target,mix);','    baseZoom=eye.zoom=1;place(eye,orbit.target,mix);');
 mod('  rotate(false);\n  eye=', '  resetGesture();rotate(false);\n  eye=');
 mod('spin=next;orbit.autoRotate=next;', 'const changed=spin!==next;spin=next;orbit.autoRotate=next;if(changed)draw();');
 mod('eye.zoom*k,.72,3.1','eye.zoom*k,eye===bird?.72*baseZoom:.72,3.1');
 mod('const [ww,hh]=whole?[555,500]:phase?[122,102]:id?[50,37]:[273,196];',`const framed=keys.includes(id)&&!whole&&!top;
  const [ww,hh]=whole?[555,500]:phase?[122,102]:id?[50,37]:[273,196];`);
 mod(' function focus(u=null){',` let broad=0;
 function focus(u=null){`);
 mod('  const axis=top?',`  // A low, wide stage can show more facade and less roof. Set the tilt
  // only on initial focus, never while dragging or changing resolution.
  broad=id&&keys.includes(id)&&!u&&!whole&&!top?
    T.MathUtils.smoothstep(view.clientWidth/Math.max(1,view.clientHeight),1.48,2.1):0;
  const axis=top?`);
 mod('new V(1.32*side,.575,.57*end)','new V(1.32*side,.575-.182*broad,.57*end)');
 mod('const unit=Math.max(ww/',`// Toolbar and legend layout follows the viewport, not the canvas width:
  // a narrow desktop canvas can sit alongside an apartment list.
  const compact=innerWidth<=840;
  const above=compact?52:66,below=compact?96:innerWidth<=1120?118:82;
  const unit=framed?Math.max(42/Math.max(220,w-(compact?57:102)),(25.65-3.2*broad)/Math.max(150,h-above-below)):Math.max(ww/`);
 mod('const yShift=unit*(narrow?8:9),xShift=id&&keys.includes(id)?(narrow?9:18)*unit:0;',
     `// The elevation centre is 1.6 model units below the orbit pivot.
  const yShift=framed?1.6+unit*(below-above)/2:unit*(narrow?8:9);
  const xShift=id&&keys.includes(id)?(framed?(compact?20:25):(narrow?9:18))*unit:0;`);
 mod('const shadowSize=innerWidth<=840?1024:2048;', 'const shadowSize=innerWidth<=840?1536:Math.min(4096,renderer.capabilities.maxTextureSize);');
 mod('  orbit.object=eye;',`  orbit.object=eye;
  const wide=eye===bird;
  scene.fog=wide?air:null;
  sky.intensity=wide?1.42:1.89;
  sun.intensity=wide?3.12:2.48;
  const span=wide?79:27;
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:wide?212:130});
  sun.shadow.camera.updateProjectionMatrix();
  if(wide){
    sun.target.position.set(-50,3,-76);
    sun.position.copy(sun.target.position).add(new V(-88,84,-46));
  }
  renderer.shadowMap.needsUpdate=true;`);
 mod('   if(phase){block.visible=true;continue}',`   if(hi.get(code)?.visible){block.visible=false;continue}
   if(phase){block.visible=true;continue}`);
 mod('coords.set(o.name,p);',`if(keys.includes(o.name))p.x+=['A1','A3'].includes(o.name)?-5.8:5.8;
   coords.set(o.name,p);`);
 mod('  const fine=hi.has(id)&&visible;',`  const fine=hi.has(id)&&visible;
  const enhanced=visible&&!id&&!whole&&hi.size===4;
  canvas.dataset.quality=enhanced?'detailed':'standard';`);
 mod('obj.visible=fine&&code===id;', 'obj.visible=enhanced||fine&&code===id;');
 mod("const signature=String(id)+':'+fine;", "const signature=String(id)+':'+fine+':'+enhanced;");
 mod('sun.castShadow=fine;','sun.castShadow=fine||enhanced;');
 mod('if(!keys.includes(id)||!visible||!ready||hi.size)return;', 'if((!keys.includes(id)&&economy)||!visible||!ready||hi.size)return;');
 mod('   g.traverse(o=>{if(o.isMesh)facade(o,env)});',`   for(const [code,group] of hi){
    group.traverse(o=>{
     if(!o.isMesh)return;
     // Each glazed facet reflects its own courtyard, including on the overview.
     if(o.material.transparent){
       measurePanes(o);
       o.material=o.material.clone();
       o.material.userData.courtCode=code;
       o.material.userData.courtOrigin=[group.position.x,group.position.z];
     }
     facade(o,env);
    });
   }
   preview.clear();`);
 mod('   if(o.isMesh)parkMaterial(o);',`   if(o.isMesh){
    parkMaterial(o);
    const material=o.material.name;
    if(['Ground','Borders','Iron_and_stone','Courtyard_Play','Canopy'].includes(material))o.receiveShadow=true;
    if(['Borders','Iron_and_stone','Courtyard_Play','Entry_Mark'].includes(material))o.castShadow=true;
   }`);
 mod('  ready=true;$(\'pending\').hidden=true;focus(aim);aim=null;apply();refine();',`  ready=true;focus(aim);aim=null;apply();
  // Wait only behind the matching, interactive still. A failed detailed asset
  // or a slow connection must not prevent use of the low-detail selector.
  const done=()=>{$('pending').hidden=true};
  if(window.arrival&&!id&&!phase&&!economy){
   const timeout=setTimeout(done,1500);
   refine().finally(()=>{clearTimeout(timeout);done()});
  }else{done();refine()}`);
 mod('canvas,buildings,plates,pick,draw,allowed,live:keys,','canvas,buildings:{get:code=>hi.get(code)?.visible?hi.get(code):buildings.get(code)},plates,pick,draw,allowed,live:keys,');
 let hover=part('building-hover.js');
 hover=replace(hover,'hovered.material=original;','for(const [mesh,mat] of original)mesh.material=mat;');
 hover=replace(hover,/original=next.material;\s*next.material=light\(original,live.includes\(code\)\);/,`original=[];
   next.traverse(mesh=>{
     if(!mesh.isMesh)return;
     original.push([mesh,mesh.material]);
     mesh.material=light(mesh.material,live.includes(code));
   });`);
 modules['building-hover']=hover;
 let light=modules['status-light'];
 const shade=(a,b)=>{light=replace(light,a,b)};
 shade('m.map.anisotropy=2;', 'm.map.anisotropy=6;');
 shade('m.roughness=1;m.alphaTest=.49;m.alphaToCoverage=false;', 'm.roughness=1;m.alphaTest=.45;m.alphaToCoverage=false;');
 shade("m.color.set('#e8ecdf');","m.color.set('#e5e0dc');");
 shade('m.map.anisotropy=4;', 'm.map.anisotropy=8;');
 shade('.76*(1.-closeView)', '.48*(1.-closeView)');
 shade('vec3(.04+value*.93)','vec3(.039+value*.84)*vec3(.85,.91,.99)');
 shade("   if(key.startsWith('detail-')){",`   if(key==='detail-glazing'){
     shader.vertexShader='attribute vec3 paneCoords;varying vec3 windowPanel;\\n'+
       shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\nwindowPanel=paneCoords;');
     shader.fragmentShader='varying vec3 windowPanel;\\n'+shader.fragmentShader;
   }
   if(key.startsWith('detail-')){`);
 shade(/vec3 incident=normalize[\s\S]*?outgoingLight\*=mix\(\.84,1\.,smoothstep\(\.08,\.58,v\)\);/,option('glazing.glsl'));
 shade('float detail=1.-smoothstep(.045,.147,length(fwidth(surface)));','float detail=1.-smoothstep(.052,.174,length(fwidth(surface)));');
 shade('vec3 stone=diffuseColor.rgb;',`vec3 stone=diffuseColor.rgb;
     float course=mod(sitePoint.y+.21-.15*step(9.27,sitePoint.y),3.15);
     float underside=smoothstep(2.62,3.15,course);
     stone*=1.-.065*underside;`);
 shade('float grass=.98+lod*(.15*tuft+.25*grain);',`float grass=.99+lod*(.20*tuft+.28*grain);
 float band=sin(dot(lawn,vec2(.085,1.12)));
 grass*=.98+.039*band+.07*clump;`);
 shade("m.color.set('#fff2e0');","m.color.set('#fff5e8');");
 shade('float leafTint=meadow(sitePoint.xz*.14);',`float leafTint=meadow(sitePoint.xz*.1);
    float root=smoothstep(.15,6.3,sitePoint.y);
    vec3 canopy=diffuseColor.rgb;
    float luma=dot(canopy,vec3(.27,.58,.15));
    diffuseColor.rgb=mix(vec3(luma),canopy,.80)*mix(vec3(.71,.81,.85),vec3(1.11,1.02,.92),root);`);
 shade('diffuseColor.rgb*=mix(vec3(flagstone),green,blade);',option('garden.glsl'));
 shade("    shader.vertexShader='attribute vec3 plantBase;",`    shader.fragmentShader='varying vec4 crownPosition;\\n'+shader.fragmentShader;
    shader.vertexShader='varying vec4 crownPosition;attribute vec3 plantBase;`);
 shade('     if(closeView>.5&&plantBase.y>2.8){',`     crownPosition=vec4((transformed.xz-plantBase.xz)/max(.1,plantBase.y),transformed.y/max(.1,plantBase.y),step(2.8,plantBase.y));
     if(closeView>.5&&plantBase.y>2.8){`);
 shade('float mottling=meadow(sitePoint.xz*.78+sitePoint.y*.62);',option('planting.glsl')+'\nfloat mottling=meadow(sitePoint.xz*.78+sitePoint.y*.62);');
 shade('totalEmissiveRadiance+=diffuseColor.rgb*.14;',`float falloff=1.-smoothstep(.025,.16,length(fwidth(sitePoint)));
    float petals=meadow(12.*sitePoint.xz+sitePoint.y*5.);
    totalEmissiveRadiance+=diffuseColor.rgb*(.18+.31*canopy*petals);
    diffuseColor.rgb*=1.+falloff*(petals-.5)*.24;`);
 shade('float joint=1.-smoothstep(.02,.076,min(min(st.y,1.-st.y),min(st.x,1.-st.x)*3.2));',`vec2 margin=min(st,1.-st);
     vec2 foot=max(fwidth(bond),vec2(.0001));
     vec2 mortar=1.-smoothstep(vec2(.013,.039)-foot*.49,vec2(.013,.039)+foot*.49,margin);
     float joint=max(mortar.x,mortar.y)*(1.-smoothstep(.41,1.35,foot.y));`);
 shade('float lip=smoothstep(.87,.971,st.y)-.75*(1.-smoothstep(.035,.14,st.y));',`float lip=(smoothstep(.87,.971,st.y)-.75*(1.-smoothstep(.035,.14,st.y)))*(1.-smoothstep(.25,.78,foot.y));`);
 shade('diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.56,.54),.31);',`diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.56,.54),.31);
 float terra=smoothstep(.028,.13,diffuseColor.r-diffuseColor.b);
 float value=dot(diffuseColor.rgb,vec3(.26,.65,.09));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(value)*vec3(1.04,1.,.96),.16+terra*.47);
 diffuseColor.rgb*=1.-terra*.25;`);
 modules['status-light']=light;
 return park;
};
