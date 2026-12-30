// Reuse existing material samples. Keep the status mask and the real pane UVs;
// neither motion nor the still frame needs a second pass or a shadow map.
module.exports=({fast,replace})=>{
 let light=fast['status-light'];
 const sub=(old,next)=>{light=replace(light,old,next)};
 sub('viewGlass+=vec3(.023,.031,.034)*smoothstep(.36,.88,fresnel);',`
 float paneDetail=1.-smoothstep(.08,.27,max(pixel.x,pixel.y));
 vec2 bevel=(1.-smoothstep(.005+.2*pixel,.022+pixel,edge))*paneDetail;
 float mullionShadow=(1.-smoothstep(.018,.115+pixel.x,edge.x))*(1.-.6*fresnel);
 viewGlass*=1.-.34*mullionShadow-.17*(1.-smoothstep(.01,.08+pixel.y,1.-pane.y));
 viewGlass+=vec3(.066,.080,.086)*(bevel.x*(.52+.48*variation)+bevel.y*.55)*(.46+fresnel);
 viewGlass+=vec3(.028,.039,.045)*smoothstep(.23,.89,fresnel);
 viewGlass+=vec3(.009,.015,.017)*reflection*(variation-.43)*3.;
 `);
 sub('outgoingLight+=vec3(.034,.042,.05)*(.44+.92*rail+.48*upward);',`
   float railFoot=1.-smoothstep(.045,.28,h);
   float rimDetail=1.-smoothstep(.07,.24,length(fwidth(sitePoint)));
   outgoingLight*=1.-.21*railFoot;
   outgoingLight+=vec3(.034,.042,.05)*(.43+.83*rail+.48*upward);
   outgoingLight+=vec3(.13,.129,.116)*rail*rimDetail*(.36+.64*upward);
 `);
 sub('stone*=1.-.21*underside-.25*toeShade;',`
  float drip=1.-smoothstep(.012,.065+fwidth(sitePoint.y)*.6,course);
  stone*=1.-.234*underside-.258*toeShade-.114*drip;
 `);
 sub('diffuseColor.rgb*=1.04-.27*shadePocket+micro*(.19*glints+.073*gapLight);',`
  float canopyRim=edgeLight*sunEdge*gapLight*rise;
  diffuseColor.rgb*=1.025-.35*shadePocket+micro*(.22*glints+.095*gapLight);
  diffuseColor.rgb+=vec3(.056,.067,.017)*canopyRim;
  diffuseColor.rgb*=mix(vec3(.89,.94,.97),vec3(1.035,1.02,1.),rise);
 `);
 sub('diffuseColor.rgb*=1.-vec3(.255,.207,.145)*shelter;',
    'diffuseColor.rgb*=1.-vec3(.282,.238,.172)*shelter;');
 fast['status-light']=light;
};
