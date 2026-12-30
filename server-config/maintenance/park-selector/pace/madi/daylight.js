// Match the direction already baked into the garden. One unshadowed key
// makes the material respond to the orbit without a second geometry pass.
const keyLight=new T.DirectionalLight(0xffefd7,1.22);
keyLight.position.set(-88,84,-46);
scene.add(keyLight);

// The sheet still handles pinch, pointer zoom and the off-centre HUD crop.
// Use the same frustum for the visible frame, labels and apartment rays.
const portrait=new T.PerspectiveCamera(20,1,.28,820);
let shownCamera=sheet;
function frameCamera(){
 if(!inElevation())return eye;
 const distance=138;
 portrait.position.copy(sheet.position).sub(orbit.target).setLength(distance).add(orbit.target);
 portrait.quaternion.copy(sheet.quaternion);
 const w=sheet.right-sheet.left,h=sheet.top-sheet.bottom;
 portrait.fov=360*Math.atan(.5*h/distance)/Math.PI;
 portrait.zoom=sheet.zoom;
 portrait.setViewOffset(w,h,(sheet.left+sheet.right)*.5*sheet.zoom,
    -(sheet.top+sheet.bottom)*.5*sheet.zoom,w,h);
 portrait.updateMatrixWorld();
 return portrait;
}
