// Run in the private park-arrival build workspace. This only builds a local package.
const fs=require('node:fs'),path=require('node:path');
const {compile,lib,read,src,replace}=require(path.resolve('release/assemble.cjs'));
const parts=path.resolve('../../server-config/maintenance/park-selector/panorama');
const part=name=>read(path.join(fs.existsSync(path.join(__dirname,name))?__dirname:parts,name));
const output='web/minute/', gallery='../../wp-plugins/harmat22-map-redesign/assets/harmat-3d/';
const sharp=require(require.resolve('sharp',{paths:[lib]}));
const save=(file,data)=>fs.writeFileSync(output+file,data);
async function run(){
 fs.mkdirSync(output+'gallery',{recursive:true});
 for(const name of fs.readdirSync('web/rc')){
   if(['app.js','index.html','tour.html','wire.js'].includes(name)||fs.existsSync(output+name))continue;
   fs.cpSync('web/rc/'+name,output+name,{recursive:true});
 }
 for(const id of ['A1','A2','A3','A4']){
   const file=output+'thumb-'+id+'.webp';
   if(!fs.existsSync(file))await sharp(output+'images/ring-'+id+'-1.webp').resize(360).webp({quality:86}).toFile(file);
 }
 for(let i=0;i<19;++i){
   const file=gallery+'xgt_'+i+'.jpg',target=output+'gallery/'+i;
   if(!fs.existsSync(target+'.jpg'))fs.copyFileSync(file,target+'.jpg');
   if(!fs.existsSync(target+'.webp'))await sharp(file).resize(224).webp({quality:82}).toFile(target+'.webp');
 }
 let html=read('web/rc/index.html');
 html=replace(html,'</head>','<link rel="stylesheet" href="entry.css"><script>if(self!==top)document.documentElement.classList.add("embedded")</script></head>');
 html=replace(html,'background:linear-gradient(#0b281c27,#142d2966),center/cover url(cover.jpg);','background:#dfecec;');
 html=replace(html,'<section id="stage">','<div id="land"><section id="stage">');
 html=replace(html,'<aside>',part('dock.html')+'</div><aside>');
 html=replace(html,'<dialog id="modal">',part('visit.html')+'<dialog id="modal">');
 const esbuild=require(require.resolve('esbuild',{paths:[lib]}));
 const boot=part('arrival.js');
 const first=(await esbuild.build({stdin:{contents:boot,resolveDir:__dirname},nodePaths:require('node:module').createRequire(path.join(lib,'app.js')).resolve.paths('lucide'),minify:true,bundle:true,write:false})).outputFiles[0].text;
 const selectors=s=>s.replaceAll('#marks',':is(#marks,#earlyMarks)').replaceAll('#phaseLayer',':is(#phaseLayer,#earlyPhases)');
 html=replace(html,'<script src="wire.js">','<script>'+first+'</script><script src="wire.js">');
 save('index.html',selectors(html));
 save('global.css',part('global.css'));
 save('global.js',part('global.js'));
 save('entry.css',selectors(part('entry.css'))+'\n'+part('visit.css')+'\n'+part('arrival.css')+'\n'+part('compact.css')+'\n#explore::before,#explore::after{display:none!important}\n'+part('availability.css'));
 for(let i=0;i<12;i++)for(const type of ['webp','json']){
  const name='view-'+i+'.'+type;
  fs.copyFileSync('checks/panorama/instant/frames/park-'+name,output+name);
 }
 // Start the same anonymous model request alongside the plans, not after parsing the catalogue.
 const wire=replace(read('web/rc/wire.js'),"if(document.querySelector('#space')){",`if(document.querySelector('#space')){
   if(window.WebGL2RenderingContext && !navigator.connection?.saveData){
     const request=window.getAsset;
     const first=request('park',value=>document.getElementById('h22-instant')?.style.setProperty('--received',String(value*.94)));
     first.catch(()=>{}); // The renderer handles rejection when it consumes the promise.
     window.getAsset=(name,progress)=>{
       if(name!=='park')return request(name,progress);
       window.getAsset=request;
       return first;
     };
   }`);
 save('wire.js',wire.replace('const first=request(', 'const first=window.h22Park=request(')+
    ';if(document.getElementById("space")){const raw=window.getAsset;let detail;window.h22Model=(name,progress)=>{if(name==="park"&&window.h22Park)return window.h22Park;if(name!=="detailed")return raw(name,progress);if(!detail){detail=raw(name,progress);detail.catch(()=>{detail=null})}return detail};window.getAsset=window.h22Model;}');
 const clock=replace(replace(read('web/rc/tour.html'),'max="22" value="0"','max="60" value="0"'),'<time>0:22</time>','<time>1:00</time>');
 const tour=replace(clock,'</head>','<style>header{display:none}#waiting strong{font-family:Georgia,serif}</style></head>');
 save('tour.html',tour.replace('<footer>','<button type="button" id="lighting" hidden></button><footer>').replace('</head>',"<style>#lighting{position:absolute;z-index:2;right:16px;top:14px;background:#0a2727dc;border:1px solid #fff9;border-radius:5px;font-size:15px}#waiting{background:#152e33}nav{max-width:100%;justify-content:safe center;overflow-x:auto;scrollbar-width:none}nav button{flex-shrink:0}@media(max-width:680px){#lighting{right:10px;top:10px;font-size:14px}}</style></head>"));
 const walk=part('walk.js')+'\n'+part('evening.js').replace("import * as T from 'three';",'').replace('export function evening','function evening');
 save('tour.js',await compile(walk,'esm'));
 if(process.argv.includes('--film'))fs.writeFileSync('checks/panorama/instant/film.js',await compile(walk+'\n'+part('film.js'),'esm'));
 const sync=read('release/catalog.js').replace('export async function catalogue','async function catalogue').replace('const clock=', 'const publicClock=').replace('checked=clock()', 'checked=publicClock()')+
    '\n'+replace(src('sync.js'),/const res=await fetch[\s\S]*?now=clock\(\);/,'const data=await catalogue(units,controller.signal),now=clock();');
 let app=replace(src('app.js'),"failure=true;","failure=true;$('pending').classList.add('failed');");
 app=replace(app,"document.body.dataset.view=mode;", "document.body.dataset.view=mode;syncDock(cn,mode==='map'&&!drawer&&!failure);");
 app=replace(app,"if($('modal').open)return;","if($('modal').open||$('visit').open)return;");
 app=replace(app,"$('brand').onclick=()=>change(null);",
 "const syncDock=(window.arrival?.bind||window.mountDock)(enterPhase,change,()=>{if(renderer?.spinning)renderer.spin()});$('brand').onclick=()=>change(null);");
 app=replace(app,"let cn=location.hash!=='#hu'", "let cn=window.arrival?document.documentElement.lang!=='hu':location.hash!=='#hu'");
 app=replace(app,"row.append(asset(b+'-1'),copy,icon(ChevronRight))","const img=node('img');img.src='thumb-'+b+'.webp';img.alt='';row.append(img,copy,icon(ChevronRight))");
 const positioned=part('ground-phases.js').replace('"./phase-labels.js"',JSON.stringify(path.join(__dirname,'phase-labels.js')));
 const originalPark=`import {attachBuildingHover} from ${JSON.stringify(path.join(parts,'building-hover.js'))};\n`+
   require('./camera.cjs')(src('park.js'),replace);
 const status=require('./availability.cjs')({app,park:originalPark,replace,read,part,src,parts});
 const {park,modules}=status;
 app=status.app;
 if(process.argv.includes('--qa')){
   const probe=src('check-panes.cjs');
   const hook=probe.slice(probe.indexOf('const probe=()'),probe.indexOf('const source=')).replace("if(selected!==u||","if((visible&&selected!==u)||");
   const testPark=replace(replace(park,'  renderer.render(scene,eye);','  if(window.geometryOnly)eye.updateMatrixWorld();else renderer.render(scene,eye);'),
    ' return {show,refresh:draw',hook+'probe(); return {show,refresh:draw');
   const test=await compile(app,'iife',{sync,park:testPark,phases:positioned,...modules});
   fs.writeFileSync('checks/panorama/test-picker.js',test);return;
 }
 const picker=await compile(app,'iife',{sync,park,phases:positioned,...modules});
 save('app.js',"\nwindow.catalogReady.then(ok=>{if(!ok){const p=document.getElementById('pending');p.classList.add('failed');p.textContent=location.hash==='#hu'?'A modell nem tölthető be.':'选房数据暂时无法加载。';return;}\n"+picker+'\n});');
}
run().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1});
