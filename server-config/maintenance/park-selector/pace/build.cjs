// Run in the private park-arrival build workspace. Only manifest files are public.
const fs=require('node:fs'),path=require('node:path');
const {compile,lib,read,src,replace}=require(path.resolve('release/assemble.cjs'));
const approved=path.resolve('../../server-config/maintenance/park-selector/showroom');
const parts=path.resolve('../../server-config/maintenance/park-selector/panorama');
const part=name=>read(path.join(parts,name));
const source=path.resolve('../../server-config/maintenance/park-selector/grove');
const brick=process.argv.includes('--brick');
const lumen=brick||process.argv.includes('--lumen');
const dapple=lumen||process.argv.includes('--dapple');
const amber=dapple||process.argv.includes('--amber');
const sunveil=amber||process.argv.includes('--sunveil');
const orchard=sunveil||process.argv.includes('--orchard');
const glide=orchard||process.argv.includes('--glide');
const beacon=glide||process.argv.includes('--beacon');
const garden=beacon||process.argv.includes('--garden');
const daylight=garden||process.argv.includes('--daylight');
const optics=path.join(__dirname,garden?'garden/lens.js':'lens.js');
const viewport=daylight||process.argv.includes('--viewport');
const courtyard=viewport||process.argv.includes('--courtyard');
const avenue=courtyard||process.argv.includes('--avenue');
const madi=avenue||process.argv.includes('--madi');
const studio=madi||process.argv.includes('--studio');
const atelier=studio||process.argv.includes('--atelier');
const terrace=atelier||process.argv.includes('--terrace');
const lens=terrace||process.argv.includes('--lens');
const fixed=lens||process.argv.includes('--fixed');
const out=path.resolve(brick?'brick-release-build':lumen?'lumen-release-build':dapple?'dapple-release-build':amber?'amber-release-build':sunveil?'sunveil-preview-build':orchard?'orchard-preview-build':glide?'glide-preview-build':beacon?'beacon-preview-build':garden?'garden-preview-build':daylight?'daylight-preview-build':viewport?'viewport-preview-build':courtyard?'courtyard-preview-build':avenue?'avenue-preview-build':
  madi?'madi-preview-build':studio?'studio-preview-build':atelier?'atelier-release-build':terrace?'terrace-release-build':lens?'planroom-release-build':fixed?'fixed-release-build':'pace-release-build');
const prior=path.resolve('../../server-config/maintenance/park-selector/swift');
const option=file=>{
  for(const dir of [__dirname,prior,source,approved]){
   if(fs.existsSync(path.join(dir,file)))return read(path.join(dir,file));
  }
  throw Error('Missing input: '+file);
 };
const save=(name,data)=>fs.writeFileSync(path.join(out,name),data);
async function run(){
 fs.mkdirSync(out,{recursive:true});
 save('entry.css',read('web/minute/entry.css')+'\n'+option('salon.css')+'\n'+option('landscape.css')+'\n'+option('swift.css')+'\n'+option('rim.css')+(fixed?'\n'+option('fixed/bottom.css'):''));
 const esbuild=require(require.resolve('esbuild',{paths:[lib]}));
 const {rim,frames,labels}=require(fixed?'./fixed/bounds.cjs':'./bounds.cjs')({lib,approved,parts});
 const annotated=replace(option('arrival.js'),"a=>pos(shot.phases[a.i])","a=>pos(("+JSON.stringify(labels)+"[profile]||shot.phases)[a.i])");
 const firstTap=lens?replace(annotated,/    const img=\$\('sceneImage'\);[\s\S]*?layer\.classList\.add\('h22-jump'\);/,
    '    window.stageSheets?.(key);window.h22Fine?.(key);'):annotated;
 const boot=replace(firstTap,"   data.paths.forEach",option(fixed?'fixed/yard.js':'yard.js').replace('PREVIEW_RINGS',JSON.stringify(frames))+"\n   data.paths.forEach").replace("'./framing.js'",JSON.stringify(optics));
 const first=(await esbuild.build({stdin:{contents:boot,resolveDir:parts},nodePaths:require('node:module').createRequire(path.join(lib,'app.js')).resolve.paths('lucide'),minify:true,bundle:true,write:false})).outputFiles[0].text;
 let html=read('web/minute/index.html');
 const wire=html.indexOf('<script src="wire.js">');
 const start=html.lastIndexOf('<script>',wire);
 if(start<0||!html.slice(start,wire).includes('h22-instant'))throw Error('arrival script');
 save('index.html',html.slice(0,start)+'<script>'+first+'</script>'+html.slice(wire));
 const sync=read('release/catalog.js').replace('export async function catalogue','async function catalogue').replace('const clock=', 'const publicClock=').replace('checked=clock()', 'checked=publicClock()')+
    '\n'+replace(src('sync.js'),/const res=await fetch[\s\S]*?now=clock\(\);/,'const data=await catalogue(units,controller.signal),now=clock();');
 let app=replace(src('app.js'),"failure=true;","failure=true;$('pending').classList.add('failed');");
 app=replace(app,"document.body.dataset.view=mode;", "document.body.dataset.view=mode;syncDock(cn,mode==='map'&&!drawer&&!failure);");
 app=replace(app,"if($('modal').open)return;","if($('modal').open||$('visit').open)return;");
 app=replace(app,"$('brand').onclick=()=>change(null);",
 "const syncDock=(window.arrival?.bind||window.mountDock)(enterPhase,change,()=>{if(renderer?.spinning)renderer.spin()});$('brand').onclick=()=>change(null);");
 app=replace(app,"let cn=location.hash!=='#hu'", "let cn=window.arrival?document.documentElement.lang!=='hu':location.hash!=='#hu'");
 app=replace(app,"row.append(asset(b+'-1'),copy,icon(ChevronRight))","const img=node('img');img.src='thumb-'+b+'.webp';img.alt='';row.append(img,copy,icon(ChevronRight))");
 const positioned='import {anchor,framing} from '+JSON.stringify(optics)+';\n'+
   replace(part('ground-phases.js').replace('"./phase-labels.js"',JSON.stringify(path.join(parts,'phase-labels.js'))),
   'pt.set(a.center[0],elevation,a.center[1])','const center=anchor(a,framing(w,h).mix);pt.set(center[0],elevation,center[1])');
 const originalPark=`import {attachBuildingHover} from ${JSON.stringify(path.join(parts,'building-hover.js'))};\n`+
   require(path.join(parts,'camera.cjs'))(src('park.js'),replace);
 const status=require(path.join(parts,'availability.cjs'))({app,park:originalPark,replace,read,part,src,parts});

 status.app=replace(status.app,'function tools(){',option('touch-restore.js')+'\nfunction tools(){');
 status.app=replace(status.app,'const btn=button(text,ico,action);btn.id=id;',`const btn=button(text,ico,action);btn.id=id;
  if(id==='restore'&&mode==='map')touchRestore(btn);`);
 const {modules}=status;
 const extend=require(path.join(source,'precision.cjs'));
 let framed=extend({approved,park:status.park,modules,part,replace,parts,option});
 framed=require(path.join(prior,'light.cjs'))({park:framed,modules,option,replace});
 const scope=fixed?require('./fixed/perimeter.cjs')(positioned,replace,rim):require('./rim.cjs')(positioned,replace,rim,option('outline.mjs'));
 const base={sync,phases:scope+'\nexport {areas};',...modules};

 const fast={...modules};
 const view=require(path.join(prior,'fast.cjs'))({app:status.app,park:framed,modules:fast,option,replace});
 view.park=replace(view.park,JSON.stringify(path.join(approved,'lens.js')),JSON.stringify(optics));
 view.park=require('./motion.cjs')({park:view.park,option,replace});
 if(fixed)require('./fixed/layout.cjs')({view,replace,option});
 require('./fast.cjs')({view,replace,option});
 let picker;
 if(lens){
  require('./lens/extend.cjs')({view,fast,base,save,read,replace,out});
  if(terrace){
   fast['status-light']=require('./lens/terrace.cjs')(fast['status-light'],replace,option('lens/terrace.glsl'));
   view.park=replace(view.park,'    facade(o,court);','    o.material.userData.roofCode=code;\n    facade(o,court);');
  }
  if(atelier)require('./atelier/finish.cjs')({view,fast,option,replace});
  if(studio){
   const spec=await require('./studio/split.cjs')(out);
   require('./studio/extend.cjs')({view,fast,option,replace,read,out,save,spec});
   if(madi)require('./madi/extend.cjs')({view,fast,option,replace,read,out,save});
   if(courtyard)await require('./courtyard/extend.cjs')({view,fast,option,replace,read,out,save,spec,daylight});
   if(garden)require('./garden/extend.cjs')({view,fast,option,replace});
   if(viewport){
    require('./viewport/extend.cjs')({view,replace});
    save('entry.css',read(path.join(out,'entry.css'))+'\n'+option('viewport/landscape.css'));
   }
   if(beacon){
    require('./beacon/extend.cjs')({view,replace});
    save('entry.css',read(path.join(out,'entry.css'))+'\n'+option('beacon/marker.css'));
   }
   if(glide){
    require('./glide/extend.cjs')({view,replace,option});
    save('entry.css',read(path.join(out,'entry.css'))+'\n'+option('glide/orbit.css'));
   }
   if(orchard)await require('./orchard/extend.cjs')({view,fast,option,replace});
   if(sunveil)require('./sunveil/extend.cjs')({view,fast,replace});
   if(amber)require('./amber/extend.cjs')({view,fast,replace});
   if(dapple)require('./dapple/extend.cjs')({view,fast,replace});
   if(lumen){
    require('./lumen/motion.cjs')({view,fast,replace});
    require('./lumen/extend.cjs')({view,fast,replace});
    if(brick)require('./brick/extend.cjs')({view,fast,replace});
   }
  }
  const built={...base,...fast,park:view.park};
  save('engine.js',await compile("import {park} from './park';window.makePark=park;",'iife',built));
  if(process.argv.includes('--posters')){
   // The poster and its hit mask must be rendered from the current overview, not the detail LOD.
   const bake=read(path.join(approved,'capture.js'))
    .replace('phaseData.map','parcels.map').replace('phaseData[0]','parcels[0]')
    .replace('phases.beforeRender(cam,true','phases.beforeRender(cam,false');
   const park=replace(view.park,' function apply(){',bake+'\n function apply(){');
   save('baker.js',await compile("import {park} from './park';window.makePark=park;",'iife',{...built,park}));
  }
  picker=(await esbuild.build({stdin:{contents:view.app,resolveDir:lib},minify:true,target:'chrome100',bundle:true,format:'iife',write:false,plugins:[{name:'lite',setup(api){
    for(const file of ['sync','selection'])api.onLoad({filter:new RegExp('[\\\\/]'+file+'\\.js$')},()=>({contents:built[file],resolveDir:lib,loader:'js'}));
  }}]})).outputFiles[0].text;
 }else picker=await compile(view.app,'iife',{...base,...fast,park:view.park});
 save('app.js',"\nwindow.catalogReady.then(ok=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(ok))))).then(ok=>{if(!ok){const p=document.getElementById('pending');p.classList.add('failed');p.textContent=location.hash==='#hu'?'A modell nem tölthető be.':'选房数据暂时无法加载。';return;}\n"+picker+'\n});');
}
run().catch(e=>{console.error(e.stack.slice(0,800));process.exitCode=1});
