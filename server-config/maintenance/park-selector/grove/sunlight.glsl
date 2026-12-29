// Roll off the lift in linear light to keep white roofs near their original tone.
// Limit fill on saturated status marks and leave the hit-test materials untouched.
{
 vec3 lightIn=max(vec3(0.),gl_FragColor.rgb);
 float peak=max(lightIn.r,max(lightIn.g,lightIn.b));
 float room=1.-smoothstep(.06,.98,peak);
 float chroma=peak-min(lightIn.r,min(lightIn.g,lightIn.b));
 float weight=room*(1.-.38*smoothstep(.22,.74,chroma));
 gl_FragColor.rgb=lightIn*(1.+.355*weight)+vec3(.0033,.0036,.0039)*room;
}
