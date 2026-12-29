export const areas=[
 {key:'A',zh:'一期在建',hu:'I. ütem · Építés alatt',center:[-50,-116.8],
  pts:[[-96.5,-116.8],[-3.6,-116.8],[-3.6,-36.1],[-103.1,-36.1],[-101.8,-53.5]]},
 {key:'B',zh:'二期',hu:'II. ütem',center:[47,-70],
  pts:[[2,-116.8],[92.94,-116.8],[115.7,19.5],[2,0.8]]},
 {key:'C',zh:'三期',hu:'III. ütem',center:[-88,17],
  pts:[[-139,-33.6],[-3.6,-33.6],[-.65,.45],[-12.95,60.78],[-143,52.42]]}
];

export function placePhases(parent,regions,w,h,taken,position){
   const hu=document.documentElement.lang==='hu',origin=parent.getBoundingClientRect();
   for(const a of regions){
     const label=a.label;
     const name=hu?a.hu:a.zh;
     if(label.textContent!==name){
       label.textContent=name;
       if(a.key==='A')label.title=hu?'Az A1–A4 épületek megtekintése':'查看一期 A1–A4 栋';
     }
     const [x0,y0,z]=position(a);
     if(z<-1||z>1||x0<0||x0>w||y0<0||y0>h){label.hidden=true;continue}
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
