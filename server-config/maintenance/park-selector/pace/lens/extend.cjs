const path=require('node:path');
module.exports=({view,fast,base,save,read,replace,out})=>{
 const add=k=>read(path.join(__dirname,k));
 const ui=(a,b)=>{view.app=replace(view.app,a,b)};
 const sub=(a,b)=>{view.park=replace(view.park,a,b)};
 const index=replace(read(path.join(out,'index.html')),'<div class="choices">','<div id="parkSearch"></div><div class="choices">');
 save('index.html',index.replace('<link rel="stylesheet"', '<link rel="preload" href="app.js" as="script"><link rel="stylesheet"'));
 save('entry.css',read(path.join(out,'entry.css'))+'\n'+add('style.css')+'\n'+add('discovery.css')+'\n'+add('planroom.css'));
 save('wire.js',add('wire.js').replace('MANIFEST',read(path.resolve('lenslab/bundles.json'))));
 // Keep the production origin check, excluding the offline snapshot branch.
 base.sync=replace(base.sync,/ if\(location.hostname[\s\S]*?requireMatch\(location.origin===site\);/," requireMatch(location.origin===site);");
 base.sync=replace(base.sync,"const row={...blank,status:u.status};","const row={...blank,status:u.status,outdoor:Number.isFinite(u.outdoor_area_m2)?u.outdoor_area_m2:null};");
 base.sync=base.sync.replaceAll("status:'unknown',price:null","status:'unknown',outdoor:null,price:null");
 fast.sync=base.sync;
 fast.selection=replace(fast.selection||base.selection,"if(u!==chosen&&!valid(u))return 'ghost';","if(!isClosed(u)&&u!==chosen&&!valid(u))return 'ghost';");
 fast.selection=replace(fast.selection,"if(!u||(!valid(u)&&u!==selected))continue;","if(!u)continue;");
 fast.selection=replace(fast.selection,"action(el,u,select,common.status);","if(isClosed(u)||valid(u)||u===selected)action(el,u,select,common.status);else el.style.pointerEvents='none';");
 ui("area(u.sale)],...(u.original?", "area(u.sale)],[t('户外面积','Kültéri terület'),Number.isFinite(u.outdoor)?area(u.outdoor):t('未标明','Nincs adat')],[t('均价（按销售面积估算）','Számított ár / értékesítési m²'),u.price&&u.sale?money(Math.round(u.price/u.sale))+'/m²':t('未标明','Nincs adat')],...(u.original?");
 ui("dataRows(u).slice(1,5)","dataRows(u).slice(1,7)");
 ui("if($('modal').open||$('visit').open)return;", "if(extra.open||$('modal').open||$('visit').open)return;");
 ui("if(colored)$('legend').append(node('span','open',t('在售','Elérhető')));","if(colored){const n=list(code).filter(valid).length;$('legend').append(node('span','open',isFiltering()?t(n+' 套符合',n+' találat'):t('在售','Elérhető')))}");
 ui("if($('modal').open&&modal==='compare')dialog('compare');","if($('modal').open&&modal==='compare')dialog('compare');if(extra.open&&extra.querySelector('.saved-list'))showHomes(extra.querySelector('.saved-list').dataset.filtered==='true');");
 ui("[50,60,70,80,100,150]","ceilings");
 fast['status-light']=require('./light.cjs')(fast['status-light']||base['status-light'],replace);
 ui("import {park} from './park';",'');
 ui('import {List,','import {Banknote,ChevronDown,DoorOpen,Heart,Bookmark,Filter,MinusCircle,Maximize,ZoomOut,List,');
 ui(/const bootPark=[\s\S]*?const params=new URLSearchParams/,add('startup.js')+'\nconst params=new URLSearchParams');
 ui('photo.draw(code,photos,selected,heat,','photo.draw(code,photos,selected,heat||isFiltering(),');
 ui('const colored=plans||mode===','const colored=isFiltering()||plans||mode===');
 ui("if(renderer&&(mode==='map'", "if(mode==='model'&&activePreview){bar.append(chip)}else if(renderer&&(mode==='map'");
 ui(/const valid=u=>[^;]+;/,"const valid=u=>!isFiltering()||matchesSale(u,rooms,budget);");
 ui("code=last=u.b;resetFilter();","code=last=u.b;if(!valid(u))resetFilter();");
 ui("e.dataset.block=k;", "e.dataset.block=k;if(active.includes(k))tallyMarker(e,k);");
 ui("level=1;resetFilter();drawer=false","level=1;drawer=false");

 ui("t('户型对比','Lakások összehasonlítása')","t('户型对比','Lakások összevetése')");
 // Keep the last real frame instead of inserting a photo with a different camera.
 ui(/let activePreview=[\s\S]*?(?=window.addEventListener\('no-detail')/,add('handover.js')+'\n');
 const model=JSON.stringify(path.join(__dirname,'match.mjs'));
 ui('function quickView(){',`import {ceilings,matchesSale,alternatives} from ${model};\n`+add('ui.js')+'\n'+add('discovery.js')+'\nfunction quickView(){');
 ui("box.append(title,info);","info.textContent=info.textContent.replace(' m²','\\u00a0m²');box.append(title,info);");
 ui("snippet.append(plan,info,action,more,close);","plan.append(node('span','',t('户型图','Alaprajz')));plan.setAttribute('aria-haspopup','dialog');snippet.append(plan,info,isClosed(u)?nearHomes(u):action,saveHome(u),more,close);");
 ui("$('filter').append(unitSummary(u),head);", "const summary=unitSummary(u);if(isClosed(u))summary.querySelector('.purchase').before(nearHomes(u));$('filter').append(summary,head);");
 ui("if(!changed){note();return}","if(!changed){note();if(!stamp)updateSearch();return}");
 ui('header();quickView();stage();',"header();updateSearch();quickView();accessories();if($('modal').open&&modal==='plan'&&selected)sheetHeader(selected);stage();");
 ui('box.append(e,addButton(u));','box.append(e,saveHome(u),addButton(u));');
 ui('if(type===\'plan\')box.append(asset(selected.code));', "if(type==='plan')largePlan(box,selected);");
 ui('if(!pop.open)pop.showModal()', 'if(!pop.open)pop.showModal();');
 ui('compare=on?compare.filter(x=>x!==u):[...compare,u];','setCompare(on?compare.filter(x=>x!==u):[...compare,u]);');
 ui("compare=compare.filter(k=>k!==u);", "setCompare(compare.filter(k=>k!==u));");
 // Bring the UI up without blocking on 3D preparation.
 sub(/ let detailJob;[\s\S]*?(?= function show\(active,)/,add('refine.js')+'\n');
 sub("  if(ready){preparing=true;try{if(changed||aim)focus(aim)}", "  if(!ready)refine();\n  if(ready){preparing=true;try{if(changed||aim)focus(aim)}");
 sub(' if(!economy&&window.h22Park)decodeBlocks();','');
 sub('  if(visible&&(!economy||keys.includes(id)))decodeBlocks();','  await yieldToInput();');
 sub("  const enhanced=visible&&!id&&!whole&&hi.size===4;","  const enhanced=false;");
 sub(/  if\(!id&&!whole&&hi\.size===4\)[\s\S]*?\n  }/,'');
 // A new camera is committed once, after its detail mesh and atlas are ready.
 // The existing framebuffer is preserved even if an input or resize arrives.
 sub("  if(!fine&&keys.includes(id)&&$('stage').dataset.loadingBlock===id&&!$('front').hidden)return;","  if(!fine&&keys.includes(id))return;");
 sub('  rasterize(view.clientWidth,view.clientHeight);',`  if(keys.includes(id)&&!hi.get(id)?.visible)return;
  rasterize(view.clientWidth,view.clientHeight);`);
 sub(/  \/\/ Wait only behind the matching[\s\S]*?\}else\{done\(\);refine\(\)\}/,'  refine();');
 sub('  renderer.render(scene,eye);',`  renderer.render(scene,eye);
  if(!window.sceneShown){
   window.sceneShown=true;
   $('pending').hidden=true;
   window.dispatchEvent(new Event('parkpaint'));
  }`);
 sub(' function draw(){',add('locator.js')+'\n function draw(){');
 sub('  for(const [code,b] of plates){','  if(!id&&!phase&&w<=840)alignLocators();\n  for(const [code,b] of plates){');
 sub(' function apply(){\n  if(!ready)return;', add('match-light.js')+'\n function apply(){\n  if(!ready)return;\n  paintMatches();');
 sub("  const hit=pick(e.clientX,e.clientY,false);","  const hit=touchHit(pick(e.clientX,e.clientY,false),e);");
 sub("  let unit=null,common=false;","  let unit=null,common=false,blocked=false;");
 sub("else if(u&&eligible(u))unit=u;","else if(u&&(isClosed(u)||eligible(u)))unit=u;else if(u)blocked=true;");
 sub("return {code:obj?.name,unit,common};","return {code:obj?.name,unit,common,blocked};");
 sub(" const allowed=code=>",add('rescue.js')+"\n const allowed=code=>");
 sub("  const compact=innerWidth<=840;","  const tablet=innerWidth>=660&&innerWidth<=1220&&innerHeight>=516;\n  const compact=innerWidth<=840;");
 sub("?(compact?190:149):below;", "?(tablet?104:compact?178:149):below;");
 sub("42/Math.max(220,w-(compact?57:102))","(w<620?37:41)/Math.max(220,w-(tablet?125:compact?54:102))");
 sub("(framed?(compact?20:25)","(framed?(tablet?0:w<620?8:compact?20:25)");
 sub("  const above=short?44:compact?52:66","  const above=tablet?74:short?44:compact?56:66");
 sub(" const scene=new T.Scene()", " T.Cache.enabled=true;\n const scene=new T.Scene()");
 sub("const packed=await window.getAsset(key);","const packed=await window.getAsset(key);await yieldToInput();");
};
