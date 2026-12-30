// Main roof: the 100 mm deck ends at 15.898; the proxy is 81 mm lower.
// Work in the same mirrored coordinates as the green terrace.
if(level>15.88 && p.x<-.09 && p.x> -12.59 && abs(p.y)<14.){
 if(abs(level-15.898)<.004){
   vec2 rim=vec2(6.22,13.97)-abs(p+vec2(6.34,0.));
   vec2 seams=p+vec2(12.56,13.97);
   seams.y+=mod(floor(seams.x),2.)*3.;
   vec2 line=abs(fract(seams/vec2(1.,6.)+.5)-.5)*vec2(1.,6.);
   float join=1.-smoothstep(.0,.017+pixel,min(line.x,line.y));
   float dust=meadow(p*.85)-.5;
   float strip=noiseAt(floor(seams/vec2(1.,6.)))-.5;
   float grain=noiseAt(floor(p*32.))-.5;
   float closeup=1.-smoothstep(.025,.092,pixel);
   float light=(.63+.37*smoothstep(-.02,.37+pixel,min(rim.x,rim.y)));
   vec2 reach=vec2(1.05,-.66)*roofMirror;
   vec2 toWall=vec2(6.22,13.97)+(p+vec2(6.34,0.))*sign(reach);
   light*=.74+.26*smoothstep(.35-pixel,.58+pixel,min(toWall.x,toWall.y*1.6));
   // Project only nearby vents, not the whole scene, onto this receiver.
   if(p.y< -1.5){
     light*=ventShade(p+vec2(3.611,8.159),vec2(.419,.790),reach,pixel)
           *ventShade(p+vec2(5.283,4.830),vec2(.445,.619),reach,pixel)
           *ventShade(p+vec2(8.513,5.465),vec2(.797,.445),reach,pixel)
           *ventShade(p+vec2(9.340,3.663),vec2(.419,.697),reach,pixel);
   }else{
     light*=ventShade(p-vec2(-2.32,1.215),vec2(2.100,1.235),reach*1.17,pixel);
     if(p.y>1.8 && p.y<6.56)
       light*=ventShade(p-vec2(-8.361,3.555),vec2(.915,.445),reach,pixel)
             *ventShade(p-vec2(-8.520,4.835),vec2(.569,.474),reach,pixel);
     if(p.y>4.5)
       light*=ventShade(p-vec2(-3.588,6.250),vec2(.522,.444),reach,pixel)
             *ventShade(p-vec2(-8.065,8.340),vec2(.419,.619),reach,pixel)
             *ventShade(p-vec2(-1.595,7.655),vec2(.429,.514),reach,pixel);
   }
   vec3 base=vec3(.204,.216,.224)*(1.+dust*.094+.081*strip+.155*closeup*grain-join*min(.31,.011/pixel));
   return mix(base,max(.0,light)*base*vec3(.88,.925,1.),1.-light)*(.31+.69*light);
 }
 if(level>15.91 && level<16.636 && p.x> -9.78 && p.x< -.21 && abs(p.y)<8.98){
    float contact=smoothstep(15.90,16.09,level);
    float head=1.-smoothstep(16.48,16.633,level)*step(.15,abs(p.x+2.32))*step(2.5,abs(p.y));
    return src*(.48+.52*contact)*(.54+.46*head);
 }
 if(level>16.90 && level<17.04 && abs(p.y)>2.50){
   float lip=smoothstep(16.916,17.001,level);
   return mix(src,vec3(.089,.122,.144),.73)*(.81+.47*lip+.13*sign(p.y));
 }
}
