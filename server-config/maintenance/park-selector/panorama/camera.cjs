// The perspective lens is only used on the opening site map. Keep exactly
// the original orthographic camera and hit testing for the individual homes.
module.exports=function previewPark(src,replace){
 let p=replace(src,'const scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.3,2000);',
  `const scene=new T.Scene(),sheet=new T.OrthographicCamera(-1,1,1,-1,.3,2000);
 const bird=new T.PerspectiveCamera(61,1,.21,1600);
 let eye=sheet;`);
 p=replace(p,'const narrow=w<630;',`if(eye===bird){
    eye.aspect=w/h;
    const portrait=T.MathUtils.clamp((1.28-eye.aspect)/.82,0,1);
    eye.fov=T.MathUtils.lerp(61,81,portrait);
    const vertical=Math.tan(eye.fov*Math.PI/360);
    const span=T.MathUtils.lerp(1.055,.623,portrait);
    eye.zoom=Math.min(1,eye.aspect*vertical/span);
    eye.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));renderer.setSize(w,h,false);draw();
    return;
  }
  const narrow=w<630;`);
 p=replace(p,'  const target=whole?',`  eye=!id&&!whole&&!top&&!phase?bird:sheet;
  orbit.object=eye;
  orbit.minDistance=eye===bird?60:0;orbit.maxDistance=eye===bird?330:Infinity;
  if(eye===bird){
    const mix=T.MathUtils.clamp((1.28-view.clientWidth/Math.max(1,view.clientHeight))/.82,0,1);
    orbit.target.set(-50.77+mix*15,2,-76.05+mix*5);
    eye.position.set(-91.8,91.06+72*mix,-154.87-18*mix);
    eye.lookAt(orbit.target);setView(orbit.target,false);
    orbit.update();fit();return;
  }
  const target=whole?`);
 p=replace(p,'phase?new V(-.2,.92,1)','phase?new V(-.52,1.18,-1)');
 p=replace(p,'phase?[105,86]','phase?[122,102]');
 p=replace(p,'if(phase){block.visible=keys.includes(code);continue}', 'if(phase){block.visible=true;continue}');
 p=replace(p,"view.classList.remove('in-phase');","preview.clear();");
 p=replace(p,' let down;',` const allowed=code=>!phase||keys.includes(code);
 const preview=attachBuildingHover({canvas,buildings,plates,pick,draw,allowed,live:keys,
  active:()=>ready&&visible&&!id&&!whole&&!spin,
  phaseHit:(x,y)=>!phase&&phases.contains(x,y)});
 let down;`);
 p=replace(p,/  if\(ready&&visible&&!id&&!phase&&!whole&&e.pointerType==='mouse'\)\{[^}]+\}/,
   '  if(!id){preview.move(e);return}');
 p=replace(p,'if(hit.code&&hit.code!==id)onBlock(hit.code);','if(hit.code&&hit.code!==id&&allowed(hit.code))onBlock(hit.code);');
 p=replace(p,'createPhases(group,onPhase)','createPhases(group,onPhase,scene)');
 p=replace(p,'  sightline();','  sightline();\n  phases.beforeRender(eye,numbered&&!id&&!whole&&!phase,view.clientWidth);');
 return p;
};
