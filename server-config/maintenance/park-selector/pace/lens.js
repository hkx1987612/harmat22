// The early image, building hit mask and live camera share one optical model.
export function framing(w,h){
 const aspect=w/Math.max(1,h);
 const t=Math.max(0,Math.min(1,(1.28-aspect)/.82));
 const key=aspect>2.42?11:Math.round(t*10);
 const mix=key===11?0:key/10;
 const vertical=.342+.255*t;
 // Leave the near corner inside the stage while staying within the baked image.
 const cap=key===0?Math.min(1,Math.max(.896,aspect*vertical/.842+.002)):1;
 const zoom=Math.min(cap,aspect*vertical/(.625-.16*t));
 return {key,mix,fov:360*Math.atan(vertical)/Math.PI,zoom,scale:h*zoom/(2*vertical)};
}
export function place(cam,target,mix){
 cam.position.set(-99+26*mix,57+39*mix,-171-9*mix);
 target.set(-54+8*mix,2.4+3.3*mix,-85+7*mix);
 cam.lookAt(target);
}
export function anchor(area,mix){
 if(!mix&&area.key==='B')return [58,-57];
 if(!mix&&area.key==='C')return [-102,40];
 return area.key==='B'&&mix>=.4?[32,-53]:area.center;
}
export function frameBounds(key){
 // Include the vertical and horizontal crops for each responsive breakpoint.
 const mix=key===11?0:key/10,ratio=1.28-.082*mix*10;
 const xs=key===11?1.50:key===0?.842:.65-.16*mix;
 const ys=key===11?.35:key===10?1.46:Math.max(.357+.255*mix,1.03*(.625-.16*mix)/(ratio-.041));
 const w=key===11?3840:key===0?3840:key<4?2048:1120;
 return {mix,xs,w,h:Math.round(w*ys/xs)};
}
