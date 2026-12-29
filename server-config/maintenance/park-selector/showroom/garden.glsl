// Fine blades and paving joints fade with the pixel footprint.
{
 float footprint=length(fwidth(lawn));
 float closeGrass=1.-smoothstep(.027,.131,footprint);
 vec2 blades=mat2(.91,.42,-.42,.91)*lawn;
 float turfPatch=meadow(blades*vec2(1.26,.61))-.5;
 float tuft2=meadow(blades*vec2(8.7,4.6))-.5;
 float relief=1.+.19*turfPatch+closeGrass*(.27*tuft2+.13*grain);
 vec3 cutGrass=green*mix(vec3(.94,1.01,1.11),vec3(1.16,1.06,.92),.5+turfPatch)*relief;
 vec2 slab=fract(paving);
 vec2 margin=min(slab,1.-slab)/max(fwidth(paving),vec2(.0001));
 float bevel=1.-smoothstep(.1,1.05,min(margin.x,margin.y));
 float mottledStone=flagstone*(1.+.035*turfPatch-.135*bevel*lod+.044*grain*closeGrass);
 diffuseColor.rgb*=mix(vec3(mottledStone),cutGrass,blade);
}
