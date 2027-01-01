
if(firstGarden>.5&&orchardReady>.5){
 vec2 courtUV=clamp(court/12.+.5,.008,.992);
 float occluded=texture2D(orchardMap,courtUV).r;
 float grit=texture2D(orchardMap,court/4.7).g-.51;
 float knot=meadow(court*2.85)-.5;
 if(baseY<.074){
  // The EPDM surface and paving share vertices; keep the existing outline.
  float safety=smoothstep(.02,.07,diffuseColor.g-diffuseColor.r);
  vec2 flags=vec2(court.x+.5*mod(floor(2.*court.y),2.),2.*court.y);
  float unitTint=noiseAt(floor(flags))-.5;
  float corner=length(max(abs(court)-vec2(4.975),0.));
  float kerb=smoothstep(.83,.895,corner);
  vec3 limestone=vec3(.917,.91,.94)*(1.+.139*unitTint+.115*knot+.31*grit-.148*kerb);
  vec3 cork=vec3(1.48,.81,.72)*(1.+.46*grit+.18*knot);
  diffuseColor.rgb*=mix(limestone,cork,safety);
  diffuseColor.rgb*=1.-vec3(.71,.708,.65)*occluded;
 }else{
  vec2 inside=abs(court-vec2(-2.456,3.206))-vec2(2.793,1.91);
  float surround=max(inside.x,inside.y);
  if(surround<-.033&&baseY<.285){
   float ripple=meadow(court*vec2(3.1,5.3))-.5;
   float hollow=1.-smoothstep(.0,.31,-surround);
   float scallop=smoothstep(.108,.258,baseY);
   float disturbance=meadow(court*vec2(8.,13.))-.5;
   vec3 sand=vec3(1.09,.874,.548)*(.973+.21*scallop+.26*ripple+.18*disturbance+.49*grit+.24*granules);
   vec2 pivot=court.x< -2.5?vec2(-4.12,3.985):vec2(-.96,2.284);
   float pocket=1.-smoothstep(.0,.43,length(court-pivot));
   diffuseColor.rgb=mix(diffuseColor.rgb,sand,.96)*(1.-.23*hollow-.55*pocket-.26*occluded);
  }else if(diffuseColor.r>diffuseColor.g*1.52&&diffuseColor.g>.07&&diffuseColor.b<.17){
   // Grain follows the bench slats and rises along the frame posts.
   vec2 wood=baseY>.54?vec2(court.x+court.y,baseY):(court.x>5.?court:court.yx);
   float fibre=meadow(wood*vec2(22.,1.4))-.5;
   diffuseColor.rgb*=vec3(.92,.9,.81)*(1.+.32*fibre+.144*knot+.17*grit);
  }
  float footContact=1.-smoothstep(.06,.32,baseY);
  diffuseColor.rgb*=1.-.15*footContact;
 }
}
