// Existing soil atlas: red = contact, green = canopy, blue = beds.
// Keep the original courtyard and driveway masks, including both ramps.
float verge=4.*blade*(1.-blade);
float bedEdge=under*(1.-under);
float dry=clamp(.45+.76*sweep+.42*turfPatch,0.,1.);
cutGrass*=mix(vec3(.91,.97,.99),vec3(1.11,1.015,.894),dry);
cutGrass*=1.-.33*bedEdge-.091*under;
stone*=1.-.052*verge;
stone+=vec3(.024,.022,.018)*bevel*lod*smoothstep(.55,.95,slab.x+slab.y);
vec3 finishGarden=mix(stone,cutGrass,blade);
float seamShadow=verge*(.077+.074*clump)+.075*occlusion*(1.-occlusion);
diffuseColor.rgb*=finishGarden*(1.-seamShadow);
