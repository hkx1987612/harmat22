import * as T from 'three';
import {Line2} from 'three/examples/jsm/lines/Line2.js';
import {LineGeometry} from 'three/examples/jsm/lines/LineGeometry.js';
import {LineMaterial} from 'three/examples/jsm/lines/LineMaterial.js';

export const siteCodes={C1:'B5',C2:'B6',C3:'C1',C4:'C2',C5:'C3',C6:'C4'};

// Local X/Z from Site_Perimeter (street-side rail z=-116.28). The inner
// dividers follow gaps between building groups, not cadastral boundaries.
const areas=[
 {key:'A',zh:'一期在建',hu:'I. ütem · Építés alatt',center:[-50,-116.8],
  pts:[[-96.5,-116.8],[-3.6,-116.8],[-3.6,-36.1],[-103.1,-36.1],[-101.8,-53.5]]},
 {key:'B',zh:'二期',hu:'II. ütem',center:[47,-70],
  pts:[[2,-116.8],[92.94,-116.8],[115.7,19.5],[2,0.8]]},
 {key:'C',zh:'三期',hu:'III. ütem',center:[-88,17],
  pts:[[-139,-33.6],[-3.6,-33.6],[-.65,.45],[-12.95,60.78],[-143,52.42]]}
];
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
   const hu=document.documentElement.lang==='hu',origin=parent.getBoundingClientRect();
   for(const a of regions){
     const label=a.label;
     const name=hu?a.hu:a.zh;
     if(label.textContent!==name){
       label.textContent=name;
       if(a.key==='A')label.title=hu?'Az A1–A4 épületek megtekintése':'查看一期 A1–A4 栋';
     }
     pt.set(a.center[0],elevation,a.center[1]).project(eye);
     const x0=(pt.x+1)*w/2,y0=(1-pt.y)*h/2;
     if(pt.z<-1||pt.z>1||x0<0||x0>w||y0<0||y0>h){label.hidden=true;continue}
     label.hidden=false;
     const width=label.offsetWidth,height=label.offsetHeight;
     const x=Math.max(width/2+4,Math.min(w-width/2-4,x0));
     let placed=false;
     for(const dy of [0,4,-4,9,-9,16,-16,24,-24,33,-33,41,-41]){
       const y=y0+dy,ax=x+origin.left,ay=y+origin.top;
       const r={left:ax-width/2,top:ay-height/2,right:ax+width/2,bottom:ay+height/2};
       if(y<height/2+2||y>h-height/2-2)continue;
       if(taken.some(b=>r.left<b.right+2&&r.right+2>b.left&&r.top<b.bottom+2&&r.bottom+2>b.top))continue;
       label.style.left=x+'px';label.style.top=y+'px';placed=true;taken.push(r);break;
     }
     label.hidden=!placed;
   }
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
