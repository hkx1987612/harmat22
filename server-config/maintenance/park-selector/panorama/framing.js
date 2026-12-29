// The camera position is shared with the lightweight first frame. Keep the
// projection continuous so the same view can be cropped precisely at any size.
export function framing(w,h){
 const aspect=w/Math.max(1,h);
 const t=Math.max(0,Math.min(1,(1.28-aspect)/.82));
 const key=Math.round(t*10);
 const fov=61+20*t;
 const vertical=Math.tan(fov*Math.PI/360);
 const zoom=Math.min(1,aspect*vertical/(1.055-.432*t));
 return {key:aspect>2.42?11:key,mix:key/10,fov,zoom,scale:h*zoom/(2*vertical)};
}
