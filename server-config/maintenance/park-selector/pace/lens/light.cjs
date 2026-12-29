// Only the 14 park proxies receive this correction. The selected full-detail
// facade, garden, neighboring properties and availability overlays stay separate.
module.exports=(light,replace)=>{
 const edit=(a,b)=>{light=replace(light,a,b)};
 edit('if (unit.b !== building || !isClosed(unit)) continue;', 'if (unit.b !== building) continue;');
 edit('mask[id] = 1;', 'mask[id] = isClosed(unit)?1:(window.lensShade?.(unit) || 0);');
 edit('bool booked=id>0. && id<32. && closedHomes[int(clamp(id,0.,31.))]>.5;',[
  'float state=id>0. && id<32.?closedHomes[int(clamp(id,0.,31.))]:0.;',
  'bool booked=state==1.;',
  'if(state==2.&&!pointed&&!chosen){',
  '  float matchLight=dot(outgoingLight,vec3(.26,.65,.09));',
  '  outgoingLight=mix(outgoingLight,vec3(.013,.58,.34)*(.30+1.35*matchLight),.65);',
  '}else if(state==3.&&!chosen){',
  '  outgoingLight=mix(outgoingLight,vec3(.026+.55*dot(outgoingLight,vec3(.23,.66,.11))),.84);',
  '}'
 ].join('\n'));
 // A few baked elevations have the same brick chroma at half the luminance.
 // Bring them into the material range of the detailed facade, not white plaster.
 edit(/      \$\{later\?[\s\S]*?\(1\.-closeView\)\);[^}]*\}/,`      vec3 albedo=diffuseColor.rgb;
      float wallY=dot(albedo,vec3(.23,.69,.08));
      float warmth=(albedo.r-albedo.b)/(.006+albedo.r);
      vec3 plane=cross(dFdx(sitePoint),dFdy(sitePoint));
      float flatTop=step(.94*length(plane),abs(plane.y));
      float brick=smoothstep(.22,.46,warmth)*smoothstep(.007,.032,wallY)*(1.-windowArea)*(1.-flatTop);
      vec2 course=vec2(uv.x*2.7,uv.y*7.2);
      vec2 footprint=fwidth(course);
      course.x+=.5*mod(floor(course.y),2.);
      float joint=1.-smoothstep(.0,.13,min(fract(course.x),fract(course.y)));
      float fleck=(noiseAt(floor(course))-.5)*.49-joint*.12;
      float grain=.53*clamp(wallY-.16,-.16,.33)+fleck*(1.-smoothstep(.43,1.52,max(footprint.x,footprint.y)));
      vec3 facing=vec3(.409,.314,.212)*(.99+grain);
      diffuseColor.rgb=mix(albedo,facing,brick*.94);
      float roof=flatTop*max(1.-step(.095,abs(sitePoint.y-15.79)),1.-step(.055,abs(sitePoint.y-12.70)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.186,.205,.219)*(.935+.21*wallY),roof);
    `);
 edit('vec3 viewGlass=room*(1.-fresnel)+reflection*skyOcclusion;',[
 'float skyBand=smoothstep(-.19,.54,trace.y);',
 'vec3 reflectedSky=vec3(.056,.097,.135)*skyBand+.016*elevation;',
 'vec3 viewGlass=room*(1.-fresnel)*1.06+(1.07*reflection+reflectedSky)*skyOcclusion;',
 'viewGlass+=vec3(.023,.031,.034)*smoothstep(.36,.88,fresnel);'
 ].join('\n'));
 edit('vec3(.125,.134,.142)*upward*(.29+.71*rail)','vec3(.144,.153,.161)*upward*(.35+.77*rail)');
 edit('ambient+=(.26+.74*elevation)', 'ambient+=(.43+.64*elevation)');
 edit('1.-.085*underside-.17*toeShade','1.-.119*underside-.19*toeShade');
 edit('diffuseColor.rgb=bladeTint*shade;',[
   'vec3 sunward=normalize(vec3(-.72,.88,.36));',
   'float sunEdge=smoothstep(-.4,.75,dot(leafDirection,sunward)+.28*rough);',
   'vec3 greenMix=mix(vec3(.84,.96,1.08),vec3(1.145,1.066,.963),sunEdge);',
   'diffuseColor.rgb=bladeTint*shade*greenMix*(.96+.12*rise+.16*micro*grouped);'
 ].join('\n'));
 edit('float transmission=.22;', 'float transmission=.37;');
 edit('float relief=1.+.16*turfPatch+.19*sweep','float relief=1.025+.19*turfPatch+.22*sweep');
 return light;
};
