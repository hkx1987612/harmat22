// Static samples and live geometry share one linear-light correction.
// Limit it to warm wall pixels; leave dark window frames and the sky alone.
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
 edit(/      \$\{later\?[\s\S]*?\(1\.-closeView\)\);[^}]*\}/,[
 '      vec3 albedo=diffuseColor.rgb;',
 '      float wallY=dot(albedo,vec3(.23,.69,.08));',
 '      float mineral=smoothstep(.035,.21,(albedo.r-albedo.b)/(.012+albedo.r))*(1.-windowArea);',
 '      float shade=1.-smoothstep(.20,.80,wallY);',
 '      float fillLight=shade*smoothstep(.008,.045,wallY);',
 '      vec3 limestone=vec3(1.09,1.005,.889)*(wallY*1.014+.133*fillLight);',
 '      diffuseColor.rgb=mix(albedo,limestone,min(.86,mineral*(.58+shade*.38)));',
 '      totalEmissiveRadiance+=vec3(.074,.073,.068)*(.25+.75*mineral)*fillLight;',
 '      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(wallY+.045)*vec3(.96,.988,1.01),'+
        '$'+'{later?"0.22":"0.05"}*(1.-.52*windowArea));'
 ].join('\n'));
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
