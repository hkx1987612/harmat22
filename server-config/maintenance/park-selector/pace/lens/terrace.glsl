varying vec3 roofLocal;
uniform vec2 roofMirror;

float curbDistance(vec2 p,vec2 halfSize){
 vec2 d=abs(p)-halfSize;
 return max(d.x,d.y);
}

// A soft footprint, swept from the two existing vent bases. No shadow map.
float ventShade(vec2 p,vec2 halfSize,vec2 reach,float pixel){
 float d=curbDistance(p,halfSize);
 vec2 a=p-reach*.5;
 vec2 n=vec2(-reach.y,reach.x);
 float edge=max(curbDistance(a,halfSize+.5*abs(reach)),abs(dot(a,n))-dot(halfSize,abs(n)));
 return (1.-.39*(1.-smoothstep(-.05-pixel,.12+pixel,edge)))
       *(.56+.44*smoothstep(-pixel,.24+pixel,d));
}

float slabJoint(vec2 p,float pixel){
 vec2 grid=abs(fract(p+.5)-.5);
 float joint=min(grid.x,grid.y);
 return (1.-smoothstep(.0,.017+pixel,joint))*min(.48,.014/pixel);
}

vec3 terraceFinish(vec3 src,bool proxy){
 vec2 p=roofLocal.xz*roofMirror;
 float level=roofLocal.y+(proxy?.081:0.);
 vec2 dx=dFdx(p),dy=dFdy(p);
 float pixel=max(.001,max(length(dx),length(dy)));
 // Match only the two roof housings, not the upper storeys or status masks.
 vec2 a=p-vec2(10.170,8.961),b=p-vec2(6.850,7.970);
 vec2 sa=vec2(.415,.937),sb=vec2(.730,.442);
 if(level>9.948 && level<10.98 && min(curbDistance(a,sa),curbDistance(b,sb))<.003){
   bool first=p.x>8.5;
   vec2 local=first?a:b;
   vec2 edge=(first?sa:sb)-abs(local);
   float minor=min(edge.x,edge.y);
   float grit=(noiseAt(floor(p*47.+level*61.))-.5)*(1.-smoothstep(.025,.077,pixel));
   float slope=first?local.x/.83:local.y/.884;
   if(level>10.918+.099*slope){
     float lip=1.-smoothstep(.0,.023+pixel,minor);
     float bevel=1.-smoothstep(.0,.016+pixel,abs(minor-.042));
     float glint=.92+.18*local.x+.18*local.y+.09*grit+.54*lip-.24*bevel;
     return vec3(.098,.135,.158)*glint;
   }
   if(level>10.733)return vec3(.044,.059,.067)*(.64+.46*smoothstep(10.73,10.77,level));
   float toe=smoothstep(.0,.17,level-9.945);
   float head=smoothstep(.0,.108,10.733-level);
   float flashing=1.-smoothstep(.0,.015+pixel,abs(level-10.013));
   float wash=.88+.16*step(edge.y,edge.x)+.12*grit;
   return mix(src,vec3(.39,.381,.349),.70)*wash*(.44+.56*toe)*(.45+.55*head)*(1.-.52*flashing);
 }
 #ifdef ROOF_HOUSING_ONLY
 return src;
 #else
 // The walkable terrace has a 10 mm fall across its original triangles.
 if(level>9.533 && level<9.546 && p.x>.14 && p.x<5.386 && p.y>5.914 && p.y<13.545){
   vec2 uv=(p-vec2(.14,5.914))/vec2(.58,.635);
   float border=min(min(5.386-p.x,p.x-.14),min(p.y-5.914,13.545-p.y));
   float shade=.68+.32*smoothstep(.0,.19,border);
   float bar=1.-smoothstep(.0,.016+pixel,abs(fract((p.y+.39*p.x)*8.)-.5)*.125);
   shade*=1.-.25*bar*(1.-smoothstep(.11,.76,5.386-p.x))*(1.-smoothstep(.032,.068,pixel));
   float varied=.92+.13*noiseAt(floor(uv))+.08*(meadow(p*5.)-.5);
   shade*=.84+.16*smoothstep(.04,1.3,p.x-.14);
   return mix(vec3(.335,.319,.286),src,proxy?.08:.18)*varied*shade*(1.-.72*slabJoint(uv,pixel));
 }
 if(abs(level-9.945)>.002 || p.x<5.535 || p.x>16.275 || p.y<4.435 || p.y>13.165)return src;

 vec2 lo=p-vec2(5.535,4.435),hi=vec2(16.275,13.165)-p;
 float rim=min(min(lo.x,lo.y),min(hi.x,hi.y));
 // Preserve all planted beds, concrete strips and equipment pads from the GLB.
 float path=min(min(abs(p.x-8.505),abs(p.x-10.905)),abs(p.x-13.305))-.30;
 path=min(path,15.405-p.x);
 path=min(path,max(p.x-8.505,abs(p.y-7.967)-.745));
 path=min(path,curbDistance(p-vec2(10.177,9.312),vec2(.727,1.588)));
 float fine=1.-smoothstep(.028,.115,pixel);
 float closeup=1.-smoothstep(.009,.048,pixel);
 float width=pixel*.65;
 vec2 spot=vec2(p.x*.845-p.y*.535,p.x*.535+p.y*.845)+4.*roofMirror;
 float cloud=meadow(spot*1.6)-.5;
 float tufts=meadow(spot*6.4+cloud)-.5;
 float leaf=(meadow(spot*13.9+tufts)-.5)*fine;
 float grain=noiseAt(floor(spot*29.))-.5;
 float fleck=(noiseAt(floor(p*63.))-.5)*closeup;
 float lush=clamp(.44+.42*cloud+.43*tufts+.57*leaf+.41*(meadow(spot*.67)-.5),0.,1.);
 vec3 plant=mix(vec3(.043,.092,.032),vec3(.187,.252,.077),lush);
 plant*=1.+.16*tufts+.43*leaf+.53*grain*fine+.63*fleck;
 if(!proxy)plant*=clamp(.71+dot(src,vec3(.56,1.82,.35)),.78,1.36);
 float margin=smoothstep(.0,.13+width,min(path,rim));
 plant*=.65+.35*margin;
 float warm=smoothstep(.25,.49,leaf+.41*tufts+.18*cloud)*fine;
 plant+=vec3(.083,.043,.007)*warm;
 vec2 tiles=(p-vec2(8.205,4.435))/vec2(.6,.795);
 vec2 grid=abs(fract(tiles+.5)-.5)*vec2(.6,.795);
 float joint=min(grid.x,grid.y);
 float grout=1.-smoothstep(.0,.013+width,joint);
 float sandstone=noiseAt(floor(tiles))-.5;
 vec3 stone=vec3(.272,.270,.252)*(1.+.16*sandstone+.096*cloud+.10*tufts+.17*grain*fine+.26*fleck);
 stone*=1.-grout*min(.52,.009/pixel);
 stone*=.74+.26*smoothstep(.0,.09+width,-path);
 float grass=smoothstep(-width,width,path+.034*leaf+.032*grain*fine);
 vec3 surface=mix(stone,plant,grass);
 vec2 reach=vec2(1.05,-.66)*roofMirror;
 float light=ventShade(a,sa,reach,pixel)
            *ventShade(b,sb,reach,pixel);
 light*=.49+.51*smoothstep(.0,.47,rim);
 float fence=lo.x;
 float bars=abs(fract((p.y-.62*fence)*8.)-.5)*.125;
 float shadow=1.-smoothstep(.0,.018+width,bars);
 light*=1.-.22*shadow*(1.-smoothstep(.17,.79,fence))*(1.-smoothstep(.014,.059,pixel))*step(0.,reach.x);
 // A narrow light-catching edge on the existing concrete, below the planting.
 float edgeBand=1.-smoothstep(.0,.017+width,abs(path+.036));
 surface+=vec3(.060,.055,.048)*edgeBand*min(1.,.04/pixel);
 float strip=abs(path);
 float reveal=1.-smoothstep(.0,.022+width,strip);
 surface*=1.-.43*reveal*min(1.,.026/pixel);
 return surface*light*(proxy?1.06:1.);
 #endif
}
