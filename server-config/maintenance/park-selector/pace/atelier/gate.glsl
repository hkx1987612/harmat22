// Keep the real booth opening, planter, gate and vehicle positions.
float pitch=max(.001,length(fwidth(local)));
float crisp=1.-smoothstep(.021,.12,pitch);
float grit=fract(sin(dot(floor(local.xz*36.+local.y*52.),vec2(61.72,22.58)))*3573.)-.5;
if(local.x< -3.4 && local.z> -9.5){
  if(abs(vColor.r-.0865)<.004 && abs(vColor.g-.127)<.004){
    float sky=smoothstep(.52,2.92,local.y+.23*sin(local.z*2.7));
    vec3 pane=mix(vec3(.027,.058,.056),vec3(.195,.29,.34),sky);
    diffuseColor.rgb=mix(pane,vec3(.039,.062,.07),smoothstep(2.40,2.9,local.y));
  }
  if(local.y>3.055 && local.y<3.12 && vColor.r>.39){
    vec2 joint=abs(fract(local.xz*vec2(1.13,.53)+.5)-.5);
    float seam=1.-smoothstep(.0,.012+pitch,min(joint.x,joint.y));
    diffuseColor.rgb*=.956+crisp*(.078*grit-.12*seam);
  }
  if(local.y<.14 && local.x< -7.98 && vColor.g>vColor.r){
    vec2 q=local.xz;
    float striation=sin(q.x*4.+sin(q.y))*.057+sin(q.y*11.+q.x*6.)*.043;
    float row=length(vec2(q.x+10.61,mod(q.y+1.19+.8865,1.773)-.8865));
    diffuseColor.rgb*=vec3(.66,.88,.86)*(.93+striation+.34*crisp*grit)*(.65+.35*smoothstep(.05,.81,row));
  }
}
if(local.y<.16 && local.z> -9.5){
  vec2 side=abs(local.xz+vec2(5.56,4.52))-vec2(1.87,4.17);
  float shade=1.-smoothstep(.0,.68,length(max(side,vec2(0.))));
  diffuseColor.rgb*=1.-shade*.27+.10*crisp*grit;
}
if(local.y>.2 && local.y<2.8 && max(vColor.r,vColor.b)<.08){
  diffuseColor.rgb*=.91+.26*smoothstep(.21,1.82,local.y);
  diffuseColor.rgb+=vec3(.011,.013,.017)*smoothstep(1.38,1.81,local.y);
}
if(abs(vColor.r-.22)<.006 && abs(vColor.g-.14)<.006){
  vec2 pot=local.xz-vec2(4.047,-5.81);
  float root=length(pot-clamp(floor(pot/vec2(1.23,-1.42)+.5),vec2(0.),vec2(1.,2.))*vec2(1.23,-1.42));
  diffuseColor.rgb*=(.55+.45*smoothstep(.05,.47,root))*(.93+.49*crisp*grit);
}
