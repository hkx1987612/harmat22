// Shade the existing crossed planes as one crown. The four faces of a tree
// share a base and height, so the lit side stays fixed while orbiting.
{
 float heightMask=mix(smoothstep(.03,1.17,sitePoint.y),smoothstep(.20,.93,crownPosition.z),crownPosition.w);
 float facingLeaf=clamp(.53-dot(crownPosition.xy,vec2(1.43,.72)),0.,1.);
 float sunPatch=mix(.43,facingLeaf,crownPosition.w)*heightMask;
 float detailFalloff=1.-smoothstep(.038,.19,length(fwidth(sitePoint)));
 vec2 branch=sitePoint.xz+sitePoint.y*vec2(.31,.67);
 float dapple=meadow(branch*2.35);
 float rustle=(meadow(branch*8.2)-.5)*detailFalloff;
 float flecks=smoothstep(.48,.84,dapple+rustle*.56);
 vec3 greenLeaf=diffuseColor.rgb;
 float clarity=dot(greenLeaf,vec3(.24,.65,.11));
 vec3 cooler=mix(greenLeaf,vec3(clarity),.16)*vec3(.80,.96,1.15);
 vec3 warmer=greenLeaf*vec3(1.26,1.13,.91);
 diffuseColor.rgb=mix(cooler,warmer,sunPatch)*(.84+.16*heightMask+.30*(dapple-.5)+.22*rustle);
 totalEmissiveRadiance+=diffuseColor.rgb*(.079+.39*flecks*sunPatch);
 diffuseColor.a*=1.+.085*(1.-detailFalloff);
}
