// Apply in linear light before the apartment status overlay. The same
// direction as the park's key light keeps mirrored facades consistent.
{
 vec3 face=normal*mat3(viewMatrix);
 float sun=smoothstep(.02,.72,dot(face,normalize(vec3(-88.,84.,-46.))));
 float value=dot(outgoingLight,vec3(.23,.68,.09));
 float stone=smoothstep(.03,.21,value);
 float greens=smoothstep(.012,.065,outgoingLight.g-outgoingLight.r);
 float roof=smoothstep(.93,.99,face.y)*smoothstep(14.8,15.65,sitePoint.y);
 float band=mod(sitePoint.y+.21-.15*step(9.27,sitePoint.y),3.15);
 float aa=max(.012,.62*fwidth(sitePoint.y));
 float fascia=1.-smoothstep(.032,.077+aa,abs(band-.125));
 float upright=1.-abs(face.y);
 float edge=fascia*(1.-smoothstep(.09,.31,aa))*upright;
 // Recesses under the continuous canopies at the setback and roofline.
 float below=(sitePoint.y>9.52?15.46:9.20)-sitePoint.y;
 float recess=smoothstep(-aa,aa,below)*(1.-smoothstep(.07,.53+aa,below));
 vec3 surface=outgoingLight*mix(vec3(.977,.976,1.029),vec3(1.168,1.088,1.013),sun);
 surface*=1.-upright*recess*(.14+.26*sun);
 surface+=vec3(.021,.017,.014)*stone;
 surface+=vec3(.133,.086,.041)*edge*(.36+.64*sun)*stone;
 // Pale limestone roof tiles, retaining texture, skylights and planted roofs.
 surface+=vec3(.277,.275,.267)*roof*smoothstep(.048,.22,value)*(1.-smoothstep(.45,.79,value));
 outgoingLight=mix(surface,outgoingLight,greens);
}
