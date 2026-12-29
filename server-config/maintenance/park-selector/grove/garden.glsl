// Keep paving, soil and grass on the existing ground mask.
{
 float footprint=length(fwidth(lawn));
 float closeGrass=1.-smoothstep(.028,.155,footprint);
 vec2 blades=mat2(.91,.42,-.42,.91)*lawn;
 float turfPatch=meadow(blades*vec2(1.26,.61))-.5;
 float tuft2=meadow(blades*vec2(8.7,4.6))-.5;
 float sweep=meadow(blades*vec2(.102,.33))-.5;
 float relief=1.+.16*turfPatch+.19*sweep+closeGrass*(.30*tuft2+.16*grain);
 vec3 cutGrass=green*mix(vec3(.94,1.01,1.09),vec3(1.14,1.06,.89),.5+turfPatch+sweep*.40)*relief;
 vec2 slab=fract(paving);
 vec2 spacing=max(fwidth(paving),vec2(.0001));
 vec2 margin=min(slab,1.-slab)/spacing;
 float bevel=1.-smoothstep(.05,.81,min(margin.x,margin.y));
 float sheen=smoothstep(.10,.51,slab.x-slab.y)*.055;
 float mottledStone=flagstone*(1.+.035*turfPatch-.145*bevel*lod+(.062*grain+sheen)*closeGrass);
 vec3 stone=vec3(mottledStone)*mix(vec3(.97,.991,1.),vec3(1.03,1.009,.963),noiseAt(floor(paving))*lod);
 // Transition from clipped lawn to shaded soil under the real plant beds.
 float under=smoothstep(.07,.55,soil.b+.048*turfPatch);
 cutGrass=mix(cutGrass,cutGrass*vec3(1.19,.74,.71),under*.63);
 diffuseColor.rgb*=mix(stone,cutGrass,blade);
}
