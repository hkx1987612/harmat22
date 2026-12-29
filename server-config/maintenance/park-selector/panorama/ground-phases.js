import * as T from 'three';
import {Line2} from 'three/examples/jsm/lines/Line2.js';
import {LineGeometry} from 'three/examples/jsm/lines/LineGeometry.js';
import {LineMaterial} from 'three/examples/jsm/lines/LineMaterial.js';

export const siteCodes={C1:'B5',C2:'B6',C3:'C1',C4:'C2',C5:'C3',C6:'C4'};

// Local X/Z from Site_Perimeter (street-side rail z=-116.28). The inner
// dividers follow gaps between building groups, not cadastral boundaries.
import {areas,placePhases} from "./phase-labels.js";
const elevation=.16;
function perimeter(area){
 const g=new T.Group();
 const contour=area.pts.map(([x,z])=>new T.Vector2(x,-z));
 const fill=new T.Mesh(new T.ShapeGeometry(new T.Shape(contour)),new T.MeshBasicMaterial({
   color:area.key==='A'?0x0b8054:0x344442,side:T.DoubleSide,transparent:true,
   opacity:area.key==='A'?.075:.035,depthWrite:false,depthTest:true,toneMapped:false
 }));
 fill.rotation.x=-Math.PI/2;
 fill.position.y=elevation;
 fill.renderOrder=4;
 g.add(fill);
 const geometry=new LineGeometry();
 geometry.setPositions([...area.pts,area.pts[0]].flatMap(([x,z])=>[x,elevation,z]));
 for(const inner of [false,true]){
   const active=area.key==='A';
   const mat=new LineMaterial({color:inner?(active?0x006246:0x43504c):0xffffff,
     linewidth:inner?(active?3.5:2):(active?6:4),transparent:true,
     opacity:active?1:.92,depthWrite:false,depthTest:true,toneMapped:false});
   const line=new Line2(geometry,mat);
   line.renderOrder=inner?6:5;
   g.add(line);
 }
 return {g,fill};
}
export function createPhases(parent,enter,scene){
 const layer=document.createElement('div');
 layer.id='phaseLayer';parent.prepend(layer);
 const outline=new T.Group();
 outline.name='Harmat phase guide';outline.visible=false;scene.add(outline);
 const regions=areas.map(a=>{
   const label=document.createElement(a.key==='A'?'button':'span');
   if(a.key==='A'){label.type='button';label.onclick=enter}
   label.className='phaseTag area-'+a.key;
   layer.append(label);
   const {g,fill}=perimeter(a);outline.add(g);
   return {...a,label,fill,g};
 });
 const pt=new T.Vector3(),ray=new T.Raycaster(),mouse=new T.Vector2();
 let camera;
 function beforeRender(eye,show,w){
    camera=eye;
    outline.visible=show;
    layer.hidden=!show;
    if(!show)return;
    const small=w<680;
    const hover=parent.previousElementSibling.classList.contains('in-phase');
    regions[0].fill.material.opacity=hover?.18:.06;
    for(const a of regions){
      const active=a.key==='A';
      a.g.children[1].material.linewidth=active?(small?5.4:7.6):(small?3.5:5.2);
      a.g.children[2].material.linewidth=active?(small?3.2:4.8):(small?1.9:2.9);
    }
 }
 function update(eye,w,h,on,taken){
   if(!on)return;
   placePhases(parent,regions,w,h,taken,a=>{
     pt.set(a.center[0],elevation,a.center[1]).project(eye);
     return [(pt.x+1)*w/2,(1-pt.y)*h/2,pt.z];
   });
 }
 function contains(x,y){
   if(!outline.visible||!camera)return false;
   const rect=parent.getBoundingClientRect();
   if(!rect.width||!rect.height)return false;
   mouse.set((x-rect.left)*2/rect.width-1,1-2*(y-rect.top)/rect.height);
   ray.setFromCamera(mouse,camera);
   return ray.intersectObject(regions[0].fill,false).length>0;
 }
 return {beforeRender,update,contains};
}
