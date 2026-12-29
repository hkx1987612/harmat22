// Reflection probes are the four actual courtyard panoramas. Lookup is
// parallax-corrected from the pane's position, not fixed to the screen.
{
vec3 incident=normalize(isOrthographic?focusAt-cameraPosition:sitePoint-cameraPosition);
vec3 faceNormal=normalize(cross(dFdx(sitePoint),dFdy(sitePoint)));
vec3 reflected=reflect(incident,faceNormal);
vec3 local=sitePoint-vec3(homeOrigin.x,6.,homeOrigin.y);
float radius=46.;
float rayDepth=dot(reflected,local);
float travel=max(1.,sqrt(max(1.,rayDepth*rayDepth+radius*radius-dot(local,local)))-rayDepth);
vec3 trace=normalize(local+reflected*travel);
vec2 coord=vec2(atan(trace.z,trace.x)*.159154943+.5,clamp(.5+.5*trace.y/max(length(trace.xz),.001),.002,.998));
vec2 dx=dFdx(coord),dy=dFdy(coord);
dx.x-=floor(dx.x+.5);
dy.x-=floor(dy.x+.5);
vec3 env=textureGrad(outlook,coord,dx,dy).rgb;
float luminance=dot(env,vec3(.23,.66,.11));
env=mix(env,vec3(luminance),.34);
vec2 pane=windowPanel.xy;
float variation=windowPanel.z;
float facing=abs(dot(incident,faceNormal));
float fresnel=.14+.74*pow(clamp(1.-facing,0.,1.),4.);
vec2 pixel=max(fwidth(pane),vec2(.0001));
vec2 edge=min(pane,1.-pane);
vec2 frame=smoothstep(vec2(.012,.008)-pixel*.6,vec2(.033,.022)+pixel*.6,edge);
float reveal=frame.x*frame.y;
// Trace a recessed reveal immediately behind each existing glazed plane.
// Offset the drape, not the reflected image, as the viewer moves.
vec2 tangent=abs(faceNormal.x)>abs(faceNormal.z)?vec2(0.,1.):vec2(1.,0.);
vec2 slope=vec2(dot(tangent,incident.xz),incident.y)/max(.26,facing);
vec2 behind=pane+slope*vec2(.105,.066);
vec2 inset=min(behind,1.-behind);
vec2 inner=smoothstep(-pixel,pixel+.018,inset);
float depth=inner.x*inner.y;
float u=behind.x;
float drapeSide=variation>.58?1.-u:u;
float amount=.06+.48*smoothstep(.35,.91,variation);
float fabric=(1.-smoothstep(amount-pixel.x-.015,amount+pixel.x+.015,drapeSide))*smoothstep(.20,.45,variation);
float pleat=34.*u+variation*8.;
float fine=1.-smoothstep(.68,2.7,fwidth(pleat));
float folds=.84+fine*(.117*sin(pleat)+.039*sin(2.*pleat+.7));
float revealShade=mix(.56,1.,smoothstep(.0,.13,edge.x));
float ceiling=1.-.49*smoothstep(.51,1.02,pane.y);
vec3 room=mix(vec3(.006,.016,.026),vec3(.033,.047,.061),variation);
room+=vec3(.039,.032,.024)*(1.-smoothstep(.0,.24,behind.y));
vec3 cloth=mix(vec3(.25,.248,.232),vec3(.42,.372,.295),variation)*folds;
room=mix(room,cloth,fabric*.84);
room=mix(vec3(.065,.067,.067),room,depth)*ceiling*revealShade;
float horizon=smoothstep(-.51,.22,trace.y);
float elevation=smoothstep(.0,15.2,sitePoint.y);
vec3 coolTint=mix(vec3(.37,.63,.77),vec3(.82,.93,1.),horizon);
vec3 bounced=mix(env,vec3(dot(env,vec3(.26,.64,.10))),.27)*coolTint;
vec3 ambient=mix(vec3(.016,.039,.065),vec3(.088,.152,.219),horizon);
ambient+=(.26+.74*elevation)*vec3(.012,.026,.046);
float skyOcclusion=1.-.35*smoothstep(.67,.99,pane.y);
vec3 reflection=bounced*(.68+fresnel)+ambient*(.63+fresnel);
float glint=pow(max(0.,dot(reflected,normalize(vec3(-.69,.67,-.34)))),28.);
vec3 viewGlass=room*(1.-fresnel)+reflection*skyOcclusion+vec3(.20,.175,.149)*glint;
viewGlass+=vec3(.065,.085,.098)*(1.-smoothstep(.003,.018+pixel.y,pane.y));
outgoingLight=outgoingLight*.09+viewGlass*mix(.49,1.,reveal);
}
