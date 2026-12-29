import * as T from 'three';
import {commonCore,register} from './alignment.mjs';

// Each storey occupies one tile. Ray tests and the shader read the same nearest
// texel; no screen-space rectangles or camera-specific picking coordinates.
const width=480,height=408,scale=12,columns=3,rows=2;
const W=width*columns,H=height*rows;
export const COMMON=254;
export const floorEdges=[-.04,2.95,6.10,9.40,12.55,15.10];
export function levelAt(y){
 const n=floorEdges.findIndex(s=>s>y);
 return n>0?n-1:null;
}
export function createAtlas(building,units){
 const homes=units.filter(u=>u.b===building);
 const pixels=new Uint8Array(W*H);
 const baked=window.tour.atlas?.[building];
 if(baked&&baked.codes.length===homes.length&&homes.every((u,i)=>u.code===baked.codes[i])){
  let offset=0;
  for(const run of baked.runs){
   const end=offset+Math.floor(run/256);
   pixels.fill(run&255,offset,end);offset=end;
  }
  if(offset!==pixels.length)throw Error("Atlas row count");
 }else{
 const surface=document.createElement('canvas');
 surface.width=width;surface.height=height;
 const ctx=surface.getContext('2d',{willReadFrequently:true});
 for(let level=0;level<5;level++){
  const [s,cx,cy]=register(building,level);
  const paths=homes.filter(u=>u.level===level).map(u=>{
   const path=new Path2D();
   for(const poly of u.shapes){
    poly.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](width/2+(x-cx)*scale/s,height/2+(y-cy)*scale/s));
    path.closePath();
   }
   return {path,id:homes.indexOf(u)+1};
  });
  // Cover wall reveals but not common spaces. A one-texel seam at a shared
  // wall is unassigned rather than letting draw order decide ownership.
  const owner=new Uint8Array(width*height);
  const offset=(level%columns)*width+Math.floor(level/columns)*height*W;
  for(const distance of [.46,.29,.12,0]){
   owner.fill(0);
   for(const {path,id} of paths){
    ctx.clearRect(0,0,width,height);
    ctx.lineJoin='round';ctx.fill(path);
    if(distance){ctx.lineWidth=2*distance*scale;ctx.stroke(path)}
    const alpha=ctx.getImageData(0,0,width,height).data;
    for(let i=0;i<owner.length;i++)if(alpha[i*4+3]>127)owner[i]=owner[i]?255:id;
   }
   for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const current=owner[j*width+i];
    if(current)pixels[offset+j*W+i]=current===255?0:current;
   }
  }
  // Override wall padding only, never a private polygon or a disputed seam.
  const core=new Path2D();
  commonCore(building,level).forEach(([x,z],i)=>core[i?'lineTo':'moveTo'](width/2+x*scale,height/2+z*scale));
  core.closePath();
  ctx.clearRect(0,0,width,height);ctx.fill(core);
  const mask=ctx.getImageData(0,0,width,height).data;
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const k=j*width+i;
   if(!owner[k]&&mask[k*4+3]>127)pixels[offset+j*W+i]=COMMON;
  }
 }
 }
 const texture=new T.DataTexture(pixels,W,H,T.RedFormat);
 texture.needsUpdate=true;
 function at(x,y,z){
  const level=levelAt(y);
  if(level===null)return null;
  const col=Math.floor(width/2+x*scale),row=Math.floor(height/2+z*scale);
  if(col<0||col>=width||row<0||row>=height)return null;
  const idx=col+(level%columns)*width+(row+Math.floor(level/columns)*height)*W;
  return pixels[idx]===COMMON?COMMON:homes[pixels[idx]-1]||null;
 }
 return {texture,at,index:u=>homes.indexOf(u)+1};
}

export const addressShader=`
 uniform sampler2D homes;
 uniform vec2 activeHome;
 uniform vec2 homeOrigin;
 float homeAt(vec3 p){
  if(p.y<${floorEdges[0].toFixed(2)}||p.y>=${floorEdges[5].toFixed(2)})return 0.;
  float storey=${floorEdges.slice(1,5).map(y=>'step('+y.toFixed(2)+',p.y)').join('+')};
  vec2 size=vec2(${width}.,${height}.);
  vec2 px=floor((p.xz-homeOrigin)*${scale}.+size*.5);
  vec2 base=vec2(mod(storey,3.),floor(storey/3.))*size;
  return floor(texture2D(homes,(base+px+.5)/vec2(${W}.,${H}.)).r*255.+.5);
 }
`;
