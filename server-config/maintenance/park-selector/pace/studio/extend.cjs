const path=require('node:path');
module.exports=({view,fast,read,save,out,option,replace,spec})=>{
 const add=f=>option('studio/'+f),built=f=>read(path.join(out,f));
 const ui=(a,b)=>{view.app=replace(view.app,a,b)};
 const park=(a,b)=>{view.park=replace(view.park,a,b)};
 save('index.html',replace(built('index.html'),'<script src="wire.js">','<link rel="preload" href="engine.js" as="script"><script src="wire.js">'));
 let wire=option('lens/wire.js').replace('MANIFEST',JSON.stringify(spec));
 wire=replace(wire,"name==='park'?'low':'high'","name==='outer'?'low':name==='park'?'auto':'high'");
 wire=replace(wire,"  window.catalogReady.then(()=>{setTimeout(launch,140)});","  window.catalogReady.then(launch);");
 save('wire.js',wire+'\n'+add('dispatch.js'));
 save('entry.css',built('entry.css')+'\n'+add('share.css'));

 ui('import {Banknote,','import {Share2,Copy,Banknote,');
 ui('function quickView(){',add('share.js')+'\nfunction quickView(){');
 ui('if(extra.open||','if(shareDialog.open||extra.open||');
 ui('unit=byCode(params.get(\'unit\'))','unit=incomingUnit(params)');
 ui('snippet.append(plan,info,isClosed(u)?nearHomes(u):action,saveHome(u),','snippet.append(plan,info,isClosed(u)?nearHomes(u):action,shareButton(u),saveHome(u),');
 ui('head.append(back,addButton(u,true))','head.append(back,shareButton(u),addButton(u,true))');
 ui('head.replaceChildren(group,saved,compareButton,close)','head.replaceChildren(group,shareButton(u),saved,compareButton,close)');
 ui('header();updateSearch();quickView();','header();updateSearch();quickView();if(shareDialog.open&&selected&&shareDialog.lang!==document.documentElement.lang)openShare(selected);');

 park('import {createAtlas,COMMON}', 'import {createAtlas,COMMON,levelAt}');
 park('  if(face&&obj&&obj===hi.get(id)&&!whole){','  let floor=null,surface=null;\n  if(obj&&obj===hi.get(id)&&!whole){');
 park('   if(u===COMMON)common=true;',`   floor=levelAt(local.y);
   if(u===COMMON)common=true;
   else if(!face){surface=u;if(u&&!isClosed(u)&&!eligible(u))blocked=true}`);
 park('return {code:obj?.name,unit,common,blocked};','return {code:obj?.name,unit,common,blocked,surface,floor,covered:obj===hi.get(id)&&!!obj&&!whole};');
 park(/ function touchHit\(hit,e\)\{[\s\S]*?\n \}\n/,require('./touch.cjs').toString()+'\n');
 park('const hit=touchHit(pick(e.clientX,e.clientY,false),e);',
   'const hit=resolveFacade(pick(e.clientX,e.clientY,false),e,(x,y)=>pick(x,y,true));');
 park('  const start=down;down=null;',`  const start=down;down=null;
  if(keys.includes(id)&&(!hi.get(id)?.visible||painted!==id))return;`);
 park('  down=e.isPrimary&&e.button===0?[e.clientX,e.clientY,e.pointerId]:null;',
  '  down=e.isPrimary&&e.button===0?[e.clientX,e.clientY,e.pointerId,id]:null;');
 park('!start||start[2]!==e.pointerId','!start||start[3]!==id||start[2]!==e.pointerId');

 park(' function draw(){',add('prepare.js')+'\n function draw(){');
 park('  if(keys.includes(id)&&!hi.get(id)?.visible)return;',`  if(!estateReady&&!keys.includes(id))return;
  if(keys.includes(id)&&!hi.get(id)?.visible)return;`);
 park('  if(!window.sceneShown){','  if(estateReady&&!window.sceneShown){');
 park('  if(!ready)refine();',`  if(!ready){refine();startWhenReady();return}
  if(!estateReady&&!keys.includes(id)){
   if(!window.arrival)$('pending').hidden=false;
   streamOuter();
   return;
  }`);
 park('  model.traverse(o=>{\n   if(o.isMesh){',`  model.traverse(o=>{
   if(o.isMesh&&keys.includes(o.name)){readBuilding(o);linkBuilding(o);return}
   if(o.isMesh){`);
 park(/   if\(!o.isMesh\|\|!\/\^\[ABC\][^\n]*[\s\S]*?coords.set\(o.name,p\);/,'');
 park(/  if\(buildings.size!==14\)throw Error\('Missing buildings'\);[\s\S]*?\n  refine\(\);/,`  if(buildings.size!==4)throw Error('Missing buildings');
  addMarkers();
  await yieldToInput();
  await warm(scene);
  await yieldToInput();
  gardenReady=true;
  startWhenReady();
  streamOuter();`);
 require('./finish.cjs')({fast,replace});
};
