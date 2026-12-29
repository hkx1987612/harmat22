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
vec2 frame=smoothstep(vec2(.012,.008)-pixel*.6,vec2(.037,.022)+pixel*.6,edge);
float reveal=frame.x*frame.y;
// Thin drapes sit behind the glazing, with a filtered weave at close range.
float slide=pane.x+.11*dot(incident,vec3(.65,0.,.77));
float pleats=slide*37.+variation*7.;
float resolution=1.-smoothstep(.85,3.05,fwidth(pleats));
float drape=(1.-smoothstep(.04+variation*.49-pixel.x,.12+variation*.49+pixel.x,abs(slide-.5)))*smoothstep(.55,.78,variation);
float folds=.84+.16*resolution*cos(pleats);
float topShade=1.-smoothstep(.67,1.,pane.y);
vec3 room=mix(vec3(.012,.026,.032),vec3(.041,.060,.071),variation);
room=mix(room,vec3(.38,.34,.284)*folds,drape*.77)*(.67+.33*topShade);
float skylight=smoothstep(-.47,.36,trace.y);
vec3 parkLight=env*vec3(.70,.86,1.)+mix(vec3(.019,.032,.043),vec3(.113,.176,.242),skylight);
float sun=pow(max(0.,dot(reflected,normalize(vec3(-.69,.67,-.34)))),28.);
vec3 viewGlass=room*(1.-fresnel)+parkLight*(.66+fresnel)+vec3(.19,.168,.132)*sun;
viewGlass+=vec3(.04,.053,.066)*(1.-smoothstep(.01,.038+pixel.y,1.-pane.y));
outgoingLight=outgoingLight*.13+viewGlass*mix(.68,1.,reveal)*mix(.82,1.,topShade);
}
