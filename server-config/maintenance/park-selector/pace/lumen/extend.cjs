// Daylight, material and landscape detail for the warm-brick selector.
module.exports=({view,fast,replace})=>{
 const park=(a,b)=>{view.park=replace(view.park,a,b)};
 const shade=(a,b)=>{fast['status-light']=replace(fast['status-light'],a,b)};

 // 1. The play area, crown silhouettes and glazing use this daylight vector.
 park('new V(-96,84,-11)','new V(-88,84,-46)');
 park('0xffe7bb,4.78','0xffe9c2,4.54');
 park('0xffe5b7,2.38','0xffeed5,2.07');
 park("'#fff4f7','#efdacc',1.68","'#edf4ff','#f2dbc6',1.78");
 park('sky.intensity=wide?1.68:1.76','sky.intensity=wide?1.78:1.86');
 park('shade.radius=2.15*res/4096','shade.radius=2.68*res/4096');
 shade('gl_FragColor.rgb=lightIn*(1.+.355*weight)+vec3(.0033,.0036,.0039)*room;',`
 // Preserve hue through the highlight shoulder; leave coloured UI tints alone.
 float hot=max(0.,peak-.54);
 float roll=hot*hot/((.50+hot)*max(.54,peak));
 float neutral=1.-smoothstep(.31,.67,chroma);
 gl_FragColor.rgb=lightIn*(1.+.326*weight-neutral*roll)+vec3(.0034,.004,.0051)*room;`);
 // The rendered gate and perimeter are separate meshes.
 shade('diffuseColor.rgb+=vec3(.008,.010,.013)*metal*(sill+.18);',`
     float cap=smoothstep(.72,.97,abs(dot(normalize(vNormal),viewMatrix[1].xyz)));
     diffuseColor.rgb*=1.-(1.-metal)*(.09+.26*cap+.19*(1.-toe));
     diffuseColor.rgb+=vec3(.007,.010,.015)*metal*(sill+.18);`);
 park('box(roof,2.752,-115.979,7.09,.116,1.285,cap);',
      'box(roof,2.752,-115.979,7.09,.116,1.285,0xb5b0a5);');
 park('lighting*=.69+.34*smoothstep(.0,1.31,p.y);','lighting*=.57+.35*smoothstep(.0,1.31,p.y);');

 // 2. Use the existing vertex bake for local depth, not a screen-space filter.
 // This happens before the inventory/selection overlay, never in the hit pass.
 shade('float toeShade=1.-smoothstep(.0,1.12,sitePoint.y);',`float toeShade=1.-smoothstep(.0,1.12,sitePoint.y);
     #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      float niche=1.-smoothstep(.30,.96,vColor.r);
      stone*=vec3(1.)-niche*vec3(.24,.205,.152);
     #endif`);
 shade('stone*=1.-.279*underside-.32*toeShade-.127*drip;',`stone*=1.-.307*underside-.35*toeShade-.132*drip;`);
 shade('warm*.146+lip*.109','warm*.176+lip*.139');
 shade('diffuseColor.rgb*=vec3(1.)-soffit*vec3(.23,.20,.16);',`
     float recess=0.;
     #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
       recess=1.-smoothstep(.33,.99,vColor.r);
     #endif
     diffuseColor.rgb*=vec3(1.)-soffit*vec3(.33,.29,.22)-recess*vec3(.19,.16,.12);
     diffuseColor.rgb*=mix(vec3(.81,.87,.94),vec3(.97,.989,1.),smoothstep(-.8,.15,dot(normalize(vNormal),viewMatrix[1].xyz)));`);
 shade('m.envMapIntensity=1.10;m.roughness=.28;', 'm.envMapIntensity=.98;m.roughness=.35;');
 shade('outgoingLight+=vec3(.13,.129,.116)*rail*rimDetail*(.36+.64*upward);',`outgoingLight+=vec3(.091,.095,.104)*rail*rimDetail*(.18+.82*upward);
   outgoingLight*=.79+.18*upward+.053*rail;`);

 // Lower panes see the garden. Upper panes see sky. Keep the four real
 // reflection images and the existing pane IDs, silhouettes and drapes.
 shade('env=mix(env,vec3(luminance),.34);','env=mix(env,vec3(luminance),.407);');
 shade('vec3 bounced=mix(env,vec3(dot(env,vec3(.26,.64,.10))),.27)*coolTint;',`
 float canopy=smoothstep(.025,.35,env.g-env.r*.83)*(1.-elevation);
 vec3 bounced=env*mix(vec3(.62,.705,.835),coolTint,.52+.42*elevation);
 bounced*=vec3(.941,.955,1.033)+canopy*vec3(-.079,.07,-.044);`);
 shade('vec3 reflection=bounced*(.68+fresnel)+ambient*(.63+fresnel);',`
 vec3 reflection=bounced*(.66+.23*variation+fresnel)+ambient*(.48+.14*elevation+fresnel);
 reflection*=.81+.16*variation+.15*depth;
 reflection+=vec3(.013,.029,.028)*(1.-elevation)*(1.-horizon);`);
 shade('vec3 reflectedSky=vec3(.056,.097,.135)*skyBand+.016*elevation;',`
 vec3 reflectedSky=vec3(.065,.123,.177)*skyBand+vec3(.013,.029,.048)*elevation;
 reflectedSky*=.78+.22*smoothstep(.1,.8,pane.y)+.11*variation;`);
 shade('viewGlass*=1.-.34*mullionShadow-.17*(1.-smoothstep(.01,.08+pixel.y,1.-pane.y));',`
 viewGlass*=1.-.42*mullionShadow-.225*(1.-smoothstep(.01,.135+pixel.y,1.-pane.y));
 viewGlass*=mix(vec3(.92,.966,.98),vec3(1.),skyOcclusion);`);
 // A lighter-weight version for the survey meshes, with no additional samplers.
 shade('diffuseColor.rgb+=vec3(.03,.055,.064)*windowArea*sky;',`
      vec3 glassNormal=normalize(vNormal);
      float sideView=1.-abs(dot(glassNormal,normalize(vViewPosition)));
      vec3 windowSky=mix(vec3(.009,.027,.025),vec3(.059,.101,.144),sky);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.62+.23*pane)+windowSky*(.46+.76*sideView),windowArea);`);
 shade('diffuseColor.rgb=mix(albedo,facing,brick*.94);',`diffuseColor.rgb=mix(albedo,facing,brick*.94);
      float canopyLine=mod(sitePoint.y+.22-.15*step(9.27,sitePoint.y),3.15);
      float trim=smoothstep(2.62,3.14,canopyLine)*(1.-flatTop)*(1.-brick);
      diffuseColor.rgb*=1.-.158*trim;`);

 // 3. Reuse the planted root, crown and lawn maps. No per-leaf geometry.
 shade('vec3 sunward=normalize(vec3(-.72,.88,-.37));','vec3 sunward=normalize(vec3(-88.,84.,-46.));');
 shade('float transmission=.25+.23*sunEdge;',`float transmission=.22+.29*sunEdge;
  float shelterLeaf=smoothstep(.47,.72,.51-.25*sunEdge-.39*rough-.19*grouped);
  diffuseColor.rgb*=mix(vec3(1.02,1.045,1.01),vec3(.71,.81,.94),shelterLeaf*rise);
  diffuseColor.rgb*=mix(vec3(.84,.9,.99),vec3(1.015,1.02,.985),outer);`);
 park('const cut=depth?.35:0,bright=depth>0?1.14:depth?.73:1;', 'const cut=depth?.35:0,bright=depth>0?1.11:depth?.65:1;');
 park('(.38+.81*y+.29*y*y+.11*facing)','(.32+.79*y+.38*y*y+.16*facing)');
 park('float exposure=.35*side*sun.x+.27*(t-.52)*sun.y+.14*sun.z;',`
    float dome=1.-min(1.,side*side+.58*(t-.6)*(t-.6));
    float exposure=.415*side*sun.x+.50*(t-.56)*sun.y+.17*sun.z*dome;
    vColor.rgb*=mix(vec3(.82,.92,1.04),vec3(1.06,1.025,.94),smoothstep(.19,.9,t));`);
 park('gl_FragColor=vec4(.051,.086,.099,.435*density*feather);','gl_FragColor=vec4(.042,.073,.092,.48*density*feather);');
 shade('float mown=sin(1.29*plot.x+.215*plot.y+.16*sweep+.38*sin(.16*plot.y));',`float mown=sin(1.29*plot.x+.215*plot.y+.64*sweep+.74*sin(.16*plot.y));`);
 shade('float lay=.968+.107*mown+.104*tuft+.086*tuft2+1.16*comb+.76*fineGrass+.095*grain*lod;',`
 float lay=.949+.053*mown+.112*tuft+.091*tuft2+1.07*comb+.82*fineGrass+.10*grain*lod;
 lay*=1.+.24*sweep+.196*turfPatch;`);
 shade('living*=1.-.32*under-.34*rim-.16*verge;',`
 living*=1.-.35*under-.39*rim-.175*verge;
 vec3 grassShade=mix(vec3(.99,1.,1.015),vec3(.79,.895,1.09),smoothstep(.02,.81,soil.g));
 living*=grassShade*vec3(.92,.985,1.08);`);
 shade('float seamShadow=verge*(.077+.074*clump)+.075*occlusion*(1.-occlusion);',`float seamShadow=verge*(.11+.085*clump)+.16*occlusion*(1.-occlusion);`);
 shade('vec3(.71,.708,.65)*occluded','vec3(.79,.757,.70)*occluded');
 shade('vec3(.917,.91,.94)*(1.+.139*unitTint','vec3(.826,.858,.924)*(1.+.165*unitTint');
 shade('1.-.136*inset*(1.-mat)','1.-.199*inset*(1.-mat)');
 shade('float tip=smoothstep(.04,.65,sitePoint.y);','float tip=smoothstep(.06,.68,sitePoint.y);');
 shade('(.14+.42*canopy*petals+.095*tip)','(.11+.35*canopy*petals+.072*tip)');
};
