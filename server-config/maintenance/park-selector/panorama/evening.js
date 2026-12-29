// Lighting is confined to the optional walk. Do not touch the live picker
// shaders or use sales data to decide which windows are illuminated.
import * as T from 'three';
export function evening(scene,sun){
 const power={value:0},ambient=scene.children.find(o=>o.isHemisphereLight);
 const materials=new Set();
 const street=/^(Ground|Borders|Iron_and_stone|Courtyard_Play|Entry_Mark)$/;
 scene.traverse(o=>{
   if(!o.isMesh||materials.has(o.material))return;
   const m=o.material;
   materials.add(m);
   const detail=m.userData.courtCode,glass=detail&&m.transparent;
   const mode=glass?'glass':street.test(m.name)?'ground':detail?'facade':/^[BC][1-6]$/.test(o.name)?'future':'';
   if(!mode)return;
   const prev=m.onBeforeCompile,prior=m.customProgramCacheKey();
   m.customProgramCacheKey=()=>prior+'-light-'+mode;
   m.onBeforeCompile=(s,r)=>{
     prev.call(m,s,r);
     s.uniforms.nightMix=power;
     s.vertexShader='varying vec3 worldPos2;\n'+s.vertexShader.replace('#include <project_vertex>',
      'worldPos2=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
     const glaze=mode==='glass'||mode==='future';
     const effect=glaze?`
       vec2 grid=vec2(floor((worldPos2.x+worldPos2.z)/3.48),floor((worldPos2.y+.12)/3.15));
       float r=fract(52.982*fract(dot(grid,vec2(.06711056,.00583715))));
       float lit=smoothstep(.31,.44,r);
       float warm=fract(9.64*r+.31);
       vec3 shade=mix(vec3(1.,.51,.19),vec3(.99,.78,.49),warm);
       float paneY=fract((worldPos2.y+.22)/3.15);
       float falloff=.73+.27*cos(3.14*(paneY-.48));
       float valid=${mode==='glass'?'1.':'smoothstep(.012,.036,diffuseColor.b-diffuseColor.r)*(1.-abs(normal.y))'};
       outgoingLight=mix(outgoingLight,outgoingLight*.18+shade*lit*falloff*(.48+.38*warm),nightMix*valid);`
       :`
       vec2 pts=worldPos2.xz+vec2(50.2,116.3);
       vec2 lane=vec2(abs(pts.x)-2.15,mod(pts.y+4.,8.)-4.);
       float glow=exp(-dot(lane,lane)*.187)*step(-2.,pts.y)*step(pts.y,46.);
       vec2 gate=vec2(abs(pts.x)-3.6,pts.y);
       glow+=exp(-dot(gate,gate)*.15)*1.5;
       vec2 base=vec2(mod(worldPos2.x+5.,10.)-5.,mod(worldPos2.z+5.,10.)-5.);
       glow+=.33*exp(-dot(base,base)*.25);
       outgoingLight+=nightMix*diffuseColor.rgb*vec3(1.75,.9,.32)*glow*exp(-max(worldPos2.y,0.)*.29);`;
     s.fragmentShader='varying vec3 worldPos2;\nuniform float nightMix;\n'+s.fragmentShader.replace('#include <opaque_fragment>',effect+'\n#include <opaque_fragment>');
   };
 });
 const sky=new T.Mesh(new T.SphereGeometry(1020,40,20),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{amount:power},
   vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 v;uniform float amount;
     void main(){
       vec3 ray=normalize(v);
       float y=smoothstep(-.04,.42,ray.y);
       vec3 day=mix(vec3(.84,.9,.98),vec3(.23,.52,.85),y);
       vec3 night=mix(vec3(.143,.148,.246),vec3(.008,.025,.089),y);
       float west=pow(max(0.,dot(ray,normalize(vec3(-.75,.04,.5)))),4.);
       vec3 col=mix(day,night,amount)+vec3(.19,.064,.023)*west*(1.-y)*amount;
       gl_FragColor=vec4(col,1.);
       #include <colorspace_fragment>
     }`
 }));
 sky.frustumCulled=false;sky.renderOrder=-5;
 sky.onBeforeRender=(renderer,scene,cam)=>{sky.position.copy(cam.position);sky.updateMatrixWorld()};
 scene.add(sky);
 const mix=(color,from,to,k)=>color.set(from).lerp(new T.Color(to),k);
 return v=>{
   power.value=v;
   sun.intensity=2.48-1.83*v;
   ambient.intensity=1.81-1.04*v;
   mix(sun.color,'#ffefd6','#aabffa',v);
   mix(ambient.color,'#e2efff','#94b6ed',v);
   mix(ambient.groundColor,'#e3d4ba','#767993',v);
   mix(scene.fog.color,'#e4ebe7','#273b56',v);
 };
}
