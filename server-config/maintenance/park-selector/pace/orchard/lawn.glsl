// Work in site metres so a rotation cannot slide the grain across the paths.
vec2 plot=lawn+vec2(47.109,72.513);
vec2 courtEdge=abs(plot+vec2(2.92,4.27));
float field=(1.-smoothstep(17.6,20.5,courtEdge.x))*(1.-smoothstep(18.9,22.4,courtEdge.y));
if(field>0. && orchardReady>.5){
 vec2 wind=mat2(.83,.56,-.56,.83)*plot;
 float comb=texture2D(orchardMap,wind*vec2(.17,.143)).g-.50;
 float fineGrass=texture2D(orchardMap,vec2(wind.y,-wind.x)*.31).g-.50;
 float mown=sin(1.29*plot.x+.215*plot.y+.16*sweep+.38*sin(.16*plot.y));
 float hue=clamp(.49+.52*turfPatch+.17*sweep+.24*clump,0.,1.);
 vec3 shoots=mix(vec3(.72,.79,.78),vec3(1.07,1.014,.66),hue);
 float lay=.968+.107*mown+.104*tuft+.086*tuft2+1.16*comb+.76*fineGrass+.095*grain*lod;
 float backfill=texture2D(orchardMap,plot/48.+.5).b;
 float rim=1.-smoothstep(.0,.48,abs(max(abs(plot.x),abs(plot.y))-6.));
 float mulch=smoothstep(.15,.83,backfill);
 vec3 living=mix(shoots,cutGrass,.28)*lay;
 living*=mix(vec3(1.),vec3(.52,.38,.28),mulch);
 living*=1.-.32*under-.34*rim-.16*verge;
 cutGrass=mix(cutGrass,living,field);
 stone*=1.-.17*field*backfill;
}
