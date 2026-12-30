import {framing as base} from '../lens.js';
export {place,anchor,frameBounds} from '../lens.js';

// Crop the margins, not the camera path: poster and ID mask keep their
// existing optical centre when the interactive scene takes over.
export function framing(w,h){
 const shot=base(w,h);
 const portrait=Math.min(1,Math.max(0,(1.04-w/Math.max(1,h))/.37));
 const grow=1+.088*portrait;
 return {...shot,zoom:shot.zoom*grow,scale:shot.scale*grow};
}
