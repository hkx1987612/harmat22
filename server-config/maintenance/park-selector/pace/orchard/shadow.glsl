// A fixed footprint from the same species in the photographic atlas. The
// sun's plan direction sets the warp; camera rotation never moves this decal.
if(vShadow.z<0.){
 float id=-1.-vShadow.z;
 vec2 d=vShadow.xy;
 vec2 uv=vec2(dot(d,vec2(.462,-.887))*.65,dot(d,vec2(.887,.462))*.55);
 vec2 leaf=vec2(.5,.608)+uv;
 vec2 tile=vec2(mod(id,2.),1.-floor(id*.5));
 float feather=1.-smoothstep(.405,.486,max(abs(uv.x),abs(uv.y+.105)));
 float density=texture2D(foliage,.5*(tile+clamp(leaf,.012,.988)),1.28).a;
 gl_FragColor=vec4(.051,.086,.099,.38*density*feather);
 return;
}
