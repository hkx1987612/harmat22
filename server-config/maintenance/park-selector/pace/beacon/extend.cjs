const path=require('node:path');

module.exports=({view,replace})=>{
 const park=(from,to)=>{view.park=replace(view.park,from,to)};
 const modulePath=JSON.stringify(path.join(__dirname,'marker.mjs'));
 view.park=`import {createMarker} from ${modulePath};
import {register} from './alignment.mjs';
import {floorEdges} from './apartments.js';
`+view.park;
 park(' view.append(canvas);',` view.append(canvas);
 const marker=createMarker(view,register,floorEdges,(x,y)=>pick(x,y,false).unit);`);
 park('  renderer.render(scene,shownCamera);',`  renderer.render(scene,shownCamera);
  if(selected&&inElevation()&&!spin&&!dragging){
   marker.place(selected,hi.get(id),shownCamera);
  }else marker.hide();`);
 park('  if(changed){painted=null;',`  if(changed||!active||unit!==selected)marker.hide();
  if(changed){painted=null;`);
 // Preserve the actual point of a facade tap; floor plan and shared links
 // have no such point and use the registered plan geometry instead.
 park('return {code:obj?.name,unit,common,blocked,surface,floor,covered:',
      'return {code:obj?.name,unit,point:hit?.point,common,blocked,surface,floor,covered:');
 park('else if(hit.unit)onUnit(hit.unit);',
      'else if(hit.unit){marker.remember(hit.unit,hit.point);onUnit(hit.unit)}');
 park('reset:()=>{top=false;whole=false;focus()}',
      'reset:()=>{top=false;whole=false;focus(selected)}');
 // The penthouse L2 terrace wraps the long side; facing its gable
 // shows mostly roof. View the end garden from outside the short wing.
 park("'SWW','ESWWE'","'SWW','EWWWE'");
 park("'ESWWWNN',","'ESWWWNG',");
 park("N:[.32,1],E:","N:[.32,1],G:[-.5,1],E:");
 view.app="import {LocateFixed} from 'lucide';\n"+view.app;
 view.app=replace(view.app,"tool('restore',t('复位','Visszaállítás'),RotateCcw,",`const locating=mode==='model'&&selected;
  tool('restore',locating?t('定位所选房源','Kijelölt lakás megmutatása'):t('复位','Visszaállítás'),locating?LocateFixed:RotateCcw,`);
};
