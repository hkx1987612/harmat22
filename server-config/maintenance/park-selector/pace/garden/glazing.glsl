// The window identifiers, panorama and curtain phase are fixed per pane.
// Vary daylight and reveal depth, not the colour of the sales highlight.
float linen=smoothstep(.27,.75,variation);
float topLip=1.-smoothstep(.0,.13+pixel.y,1.-pane.y);
float rimShade=(1.-smoothstep(.01,.17+pixel.x,edge.x))*depth;
vec3 filterGlass=mix(vec3(.942,.994,1.023),vec3(1.025,1.012,.979),linen);
vec3 inside=room*(1.04+.34*linen)*(1.-fresnel);
inside+=vec3(.073,.063,.046)*fabric*folds*revealShade*depth*ceiling*(1.-fresnel);
vec3 outside=reflection*(.95+.19*fresnel+.13*elevation)+reflectedSky;
vec3 viewGlass=(inside+outside*skyOcclusion*filterGlass)*(1.-.16*topLip-.093*rimShade);
