// Reflected warm light on the first-phase survey meshes only. Preserve the
// detailed facade, terrace, glazing, selection masks and planned phases.
module.exports=({view,fast,replace})=>{
 const lift=[
  'float reflectedBrick=brick*(1.-smoothstep(.19,.57,max(gl_FragColor.r,gl_FragColor.g)));',
  'gl_FragColor.rgb*=1.+vec3(.255,.205,.152)*reflectedBrick;'
 ].join('\n');
 const hook='     const block=m.userData.roofCode;';
 fast['status-light']=replace(fast['status-light'],hook,hook+`
     if(key==='model')shader.fragmentShader=shader.fragmentShader.replace(
       'vec3 lightIn=max',${JSON.stringify(lift+'\n')}+'vec3 lightIn=max');`);

 // Interpolation noise at even tile boundaries can switch the atlas row.
 // Snap only the categorical ID, never the projected shadow coordinates.
 view.park=replace(view.park,'float id=-1.-vShadow.z;','float id=floor(-1.-vShadow.z+.5);');
};
