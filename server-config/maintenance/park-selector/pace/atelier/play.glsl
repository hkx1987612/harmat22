// The three play courts share a local mesh but have different world transforms.
vec2 court=sitePoint.xz+vec2(47.109,72.513);
float foot=max(.001,length(fwidth(court)));
float crisp=1.-smoothstep(.022,.11,foot);
float granules=(noiseAt(floor(court*56.))-.5)*crisp;
float baseY=sitePoint.y;
if(baseY<.074){
  // Slightly different roughness for rubber, slabs and the sand bed.
  float mat=smoothstep(.02,.07,diffuseColor.g-diffuseColor.r);
  float tileRow=floor(court.y*2.);
  float value=noiseAt(vec2(floor(court.x+.5*mod(tileRow,2.)),tileRow))-.5;
  float wear=meadow(court*1.32)-.5;
  diffuseColor.rgb*=1.+.08*wear+mix(.06*value+.14*granules,.37*granules,mat);
  float edge=max(abs(court.x),abs(court.y));
  diffuseColor.rgb*=1.-.18*smoothstep(5.70,6.01,edge);
}
if(abs(baseY-.509)<.003 && (court.x>5.0 || court.y>5.0)){
  vec2 wood=court.x>5.0?court.xy:court.yx;
  float slat=(wood.x-5.12)*8.;
  float groove=1.-smoothstep(.015,.045+foot*5.,abs(fract(slat+.5)-.5));
  float fibre=meadow(wood*vec2(32.,2.8))-.5;
  diffuseColor.rgb*=1.02+crisp*(.24*fibre-.47*groove+.17*(noiseAt(vec2(floor(slat),1.))-.5));
}
if(baseY>.074){
  diffuseColor.rgb*=mix(vec3(.64,.69,.73),vec3(1.05,1.02,1.),smoothstep(.075,.52,baseY));
  diffuseColor.rgb*=1.+.11*granules;
}
