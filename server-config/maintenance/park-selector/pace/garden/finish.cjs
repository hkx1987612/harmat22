// Small-scale relief rides on the atlas and lighting from the daylight pass.
// No extra textures, light sources or depth prepasses on the phone.
module.exports=({view,fast,option,replace})=>{
 const shade=(a,b)=>{fast['status-light']=replace(fast['status-light'],a,b)};
 const park=(a,b)=>{view.park=replace(view.park,a,b)};
 const read=name=>option('garden/'+name+'.glsl');

 // Put shade at the feet of the tree and soften the sweep along the sun.
 park('width*.65,street?.52:.29','width*(street?.75:.71),street?.57:.36');
 park('const k=bright*(.65+.65*y);',`const k=bright*(.57+.745*y)*(1.+(edge-.5)*.064*mirror);`);
 park('float contact=1.-smoothstep(.0,.13,length(p));',`float rootDistance=length(p);
    float contact=1.-smoothstep(.015,.157,rootDistance);
    float lowShade=1.-smoothstep(.032,.39,rootDistance);`);
 park('vec2 delta=p-vec2(.18,.18);','vec2 delta=p-vec2(.246,.133);');
 park('contact*.51+canopy*vShadow.z*(.33+.67*soft)','contact*.49+.118*lowShade+canopy*vShadow.z*(.41+.59*soft)');
 shade('float tuft=meadow(lawn*5.7)-.5;', 'float tuft=lod>.01?meadow(lawn*5.7)-.5:0.;');
 shade('float tuft2=meadow(blades*vec2(8.7,4.6))-.5;', 'float tuft2=closeGrass>.01?meadow(blades*vec2(8.7,4.6))-.5:0.;');
 shade('diffuseColor.rgb*=mix(stone,cutGrass,blade);',read('garden'));
 shade('diffuseColor.rgb*=1.-vec3(.45,.39,.32)*occlusion;',`
     float footing=occlusion*(1.-occlusion);
     diffuseColor.rgb*=1.-vec3(.468,.401,.318)*occlusion-vec3(.17,.14,.12)*footing;`);
 shade('diffuseColor.rgb*=1.+(.085+.12*road)*aggregate+.043*(meadow(sitePoint.xz*.97)-.5);',`
    float wash=meadow(sitePoint.xz*.64)-.5;
    float pavingDetail=1.-smoothstep(.08,.33,footprint);
    vec2 grid=sitePoint.xz*1.25;
    vec2 seam=abs(fract(grid+.5)-.5);
    float joint=1.-smoothstep(.0,.02+footprint,min(seam.x,seam.y));
    diffuseColor.rgb*=1.+(.103+.125*road)*aggregate+.093*wash-.094*joint*(1.-road)*pavingDetail;`);
 // 'play' uses local court coordinates, including in the later phases.
 shade('float edge=max(abs(court.x),abs(court.y));',JSON.stringify(`
  vec2 paver=fract(vec2(court.x+.5*mod(tileRow,2.),court.y*2.));
  vec2 border=min(paver,1.-paver);
  float inset=1.-smoothstep(.0,.009+foot,min(border.x,.5*border.y));
  diffuseColor.rgb*=1.-.136*inset*(1.-mat)*(1.-smoothstep(.045,.15,foot))+.09*wear;
  float edge=max(abs(court.x),abs(court.y));`).slice(1,-1));
 shade('diffuseColor.rgb*=1.-.18*smoothstep(5.70,6.01,edge);',
   'diffuseColor.rgb*=1.-.23*smoothstep(5.57,6.01,edge);');
 shade('vec3 viewGlass=room*(1.-fresnel)*1.19+((.94+.23*fresnel)*reflection+reflectedSky)*skyOcclusion;',read('glazing'));
 shade('float soffit=smoothstep(2.44,3.10,seam)*(1.-smoothstep(14.98,15.77,sitePoint.y));',`
     float soffit=smoothstep(2.15,3.12,seam)*(1.-smoothstep(14.98,15.77,sitePoint.y));
     float fascia=1.-smoothstep(.0,.092+fwidth(sitePoint.y),abs(seam-.198));
     diffuseColor.rgb*=1.-.123*fascia-.079*soffit;`);
 shade('outgoingLight*=1.-.21*railFoot;',`
   float railLip=smoothstep(.84,1.,rail)*rimDetail;
   outgoingLight*=1.-.306*railFoot;
   outgoingLight+=railLip*vec3(.051,.055,.057)*upward;`);
 shade('stone*=1.-.234*underside-.258*toeShade-.114*drip;',
   'stone*=1.-.279*underside-.32*toeShade-.127*drip;');
 // The main proxy roof colour was being flattened before the final
 // terrain pass. Match the planted surfaces without tinting other storeys.
 shade('vec3(.186,.205,.219)*(.935+.21*wallY)', 'vec3(.186,.205,.219)*(.89+.255*wallY)');
 shade('float lush=clamp(.44+.42*cloud+.43*tufts+.57*leaf+.41*(meadow(spot*.67)-.5),0.,1.);',
   'float lush=clamp(.44+.55*cloud+.56*tufts+.61*leaf+.48*(meadow(spot*.67)-.5),0.,1.);');
 shade('plant*=.65+.35*margin;',
   'plant*=(.55+.45*margin)*mix(vec3(.92,.97,.99),vec3(1.083,1.016,.87),clamp(.42+cloud+.3*tufts,0.,1.));');
 shade('stone*=.74+.26*smoothstep(.0,.09+width,-path);',
   'stone*=.68+.32*smoothstep(.0,.125+width,-path);');
 shade('return surface*light*(proxy?1.06:1.);','return surface*light*(proxy?1.017:1.);');
};
