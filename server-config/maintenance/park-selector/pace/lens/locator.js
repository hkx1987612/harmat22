 // Project the courtyard's two axes onto the camera right vector. Only the
 // small diagram rotates; the tap areas and their building numbers stay put.
 let axes,lastAngle;
 function alignLocators(){
  const rack=$('directBlocks');
  if(!rack)return;
  if(!axes){
   const axis=k=>{const v=coords.get('A1').clone().sub(coords.get(k));v.y=0;return v.normalize()};
   axes=[axis('A2'),axis('A3')];
  }
  const m=eye.matrixWorld.elements;
  const [across,down]=axes;
  const angle=Math.round(Math.atan2(-down.x*m[0]-down.z*m[2],across.x*m[0]+across.z*m[2])*180/Math.PI);
  if(angle===lastAngle)return;
  lastAngle=angle;
  rack.style.setProperty('--bearing',angle+'deg');
 }
