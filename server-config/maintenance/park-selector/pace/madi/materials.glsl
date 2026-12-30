vec3 p=streetPt;
float px=length(fwidth(p));
vec2 q=p.xz+vec2(.3,0.);
float detail=1.-smoothstep(.032,.16,px);
vec2 texCoord=floor((p.xz+vec2(p.y,-p.y))*47.);
vec3 noiseSeed=fract(texCoord.xyx*vec3(.1031,.1030,.0973));
noiseSeed+=dot(noiseSeed,noiseSeed.yzx+33.33);
float grain=fract((noiseSeed.x+noiseSeed.y)*noiseSeed.z)-.5;
float lighting=1.+.139*grain*detail;
if(surfaceType>4.5 && surfaceType<5.5){
 // Subpixel balusters dissolve at a distance instead of flickering.
 float u=(p.z> -79.079?p.x:p.z)*7.4;
 float f=fwidth(u),s=abs(fract(u+.5)-.5);
 float coverage=1.-smoothstep(.115-min(.09,.49*f),.129+.49*f,s);
 if(coverage<mix(.5,1.1,smoothstep(.35,1.05,f)))discard;
}else if(surfaceType>7.5){
 vec2 s=vec2(p.x+p.z,p.y-p.z)*8.;
 float leaf=.5+.5*cos(s.x)*sin(s.y);
 lighting*=.39+.65*smoothstep(.03,.76,p.y)+.24*leaf+.85*detail*grain;
}else if(surfaceType>6.5){
 float tuft=sin(p.x*3.1)*cos(p.z*5.+sin(23.*p.x));
 lighting*=.82+.081*tuft+.52*detail*grain;
}else if(surfaceType>5.5){
 vec2 pavers=abs(fract(p.xz*1.63+.5)-.5);
 lighting*=1.-.139*detail*(1.-smoothstep(.0,.017+.34*px,min(pavers.x,pavers.y)));
 float edge=abs(abs(q.x)-3.14);
 lighting*=1.-.24*(1.-smoothstep(.1,.57,edge));
}else if(surfaceType>3.5){
 lighting*=.43+.58*smoothstep(-3.43,.2,p.y);
 lighting*=.89+.10*smoothstep(.0,.55,-p.y);
}else if(surfaceType>1.5){
 lighting*=.69+.34*smoothstep(.0,1.31,p.y);
 if(surfaceType<2.5){
  vec2 brick=vec2(p.x*1.65,p.y*5.5);
  brick.x+=.5*mod(floor(brick.y),2.);
  vec2 grout=abs(fract(brick+.5)-.5);
  lighting*=1.-.22*detail*(1.-smoothstep(.012,.054+px,min(grout.x*2.8,grout.y)));
 }
}else if(surfaceType>.5){
 // Paint the dividing stripe directly onto both grades, up to the turn.
 float aa=max(.002,.50*fwidth(q.x));
 float stripe=clamp((.072+aa-abs(q.x))/(2.*aa),0.,min(1.,.072/aa));
 if(q.y>=-116.18&&q.y< -87.45)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.923,.913,.862),stripe);
 float post=length(vec2(abs(q.x)-2.734,q.y+115.67));
 lighting*=.62+.38*smoothstep(.12,.48,post);
 float armShade=abs(q.y+115.94-.51*clamp(q.x-.105,.0,1.05));
 lighting*=1.-.21*(1.-smoothstep(.0,.11+aa,armShade))*smoothstep(.09,.27,q.x);
 float wall=1.-smoothstep(.0,.74,2.95-abs(q.x));
 float tail=1.-smoothstep(.02,1.65,-79.12-q.y);
 float port=1.-smoothstep(-1.6,1.54,q.x+2.96);
 float shadeEdge=1.-smoothstep(.0,1.56,2.95+q.x-.30*sin(q.y*.17));
 float fenceShade=smoothstep(.71,.91,cos((q.y+q.x*.5)*46.4))*detail;
 lighting*=1.-.49*wall-.27*tail;
 lighting*=1.-shadeEdge*(.27+.11*fenceShade);
 lighting*=1.-.84*port*smoothstep(-87.5,-86.,q.y);
 lighting*=1.-.31*smoothstep(.0,3.3,-p.y);
 // Soft tire and underbody occlusion is local to the driveway.
 vec2 d0=abs(p.xz-vec2(-1.66,-112.74));
 vec2 d1=abs(p.xz-vec2(1.01,-95.7));
 vec2 d2=abs(mat2(.582,-.813,.813,.582)*(p.xz-vec2(-3.23,-83.12)));
 vec2 radius=vec2(1.03,2.19);
 float shape=min(max(d0.x-radius.x,d0.y-radius.y),min(max(d1.x-radius.x,d1.y-radius.y),max(d2.x-radius.x,d2.y-radius.y)));
 lighting*=.19+.81*smoothstep(-.4,.5,shape);
}
diffuseColor.rgb*=max(.08,lighting);
