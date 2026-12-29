// Run in the private park-arrival build workspace. This only builds a local package.
const fs=require('node:fs'),path=require('node:path');
const {compile,lib,read,src,replace}=require('../release/assemble.cjs');
const output='web/panorama/', gallery='../../wp-plugins/harmat22-map-redesign/assets/harmat-3d/';
const sharp=require(require.resolve('sharp',{paths:[lib]}));
const save=(file,data)=>fs.writeFileSync(output+file,data);
async function run(){
 fs.mkdirSync(output+'gallery',{recursive:true});
 for(const name of fs.readdirSync('web/rc')){
   if(['app.js','index.html','tour.html'].includes(name)||fs.existsSync(output+name))continue;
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
 html=replace(html,'</head>','<link rel="stylesheet" href="entry.css"></head>');
 html=replace(html,'<section id="stage">','<div id="land"><section id="stage">');
 html=replace(html,'<aside>',read('panorama/dock.html')+'</div><aside>');
 html=replace(html,'<dialog id="modal">',read('panorama/visit.html')+'<dialog id="modal">');
 save('index.html',html);
 save('entry.css',read('panorama/entry.css')+'\n'+read('panorama/visit.css'));
 const tour=replace(read('web/rc/tour.html'),'</head>','<style>header{display:none}#waiting strong{font-family:Georgia,serif}</style></head>');
 save('tour.html',tour);
 const sync=read('release/catalog.js').replace('export async function catalogue','async function catalogue').replace('const clock=', 'const publicClock=').replace('checked=clock()', 'checked=publicClock()')+
    '\n'+replace(src('sync.js'),/const res=await fetch[\s\S]*?now=clock\(\);/,'const data=await catalogue(units,controller.signal),now=clock();');
 let app=replace(src('app.js'),"failure=true;","failure=true;$('pending').classList.add('failed');");
 app=replace(app,"document.body.dataset.view=mode;", "document.body.dataset.view=mode;syncDock(cn,mode==='map'&&!drawer&&!failure);");
 app=replace(app,"if($('modal').open)return;","if($('modal').open||$('visit').open)return;");
 app=replace(app,"$('brand').onclick=()=>change(null);",
 "const syncDock=mountDock(enterPhase,change,()=>{if(renderer?.spinning)renderer.spin()});$('brand').onclick=()=>change(null);");
 const esbuild=require(require.resolve('esbuild',{paths:[lib]}));
 const dock=(await esbuild.build({stdin:{contents:replace(read('panorama/dock.js'),'export function mountDock','window.mountDock=function mountDock'),resolveDir:lib},minify:true,bundle:true,write:false})).outputFiles[0].text;
 app=replace(app,"row.append(asset(b+'-1'),copy,icon(ChevronRight))","const img=node('img');img.src='thumb-'+b+'.webp';img.alt='';row.append(img,copy,icon(ChevronRight))");
 const positioned=read('panorama/ground-phases.js');
 const park=require('./camera.cjs')(src('park.js'),replace);
 if(process.argv.includes('--qa')){
   const probe=src('check-panes.cjs');
   const hook=probe.slice(probe.indexOf('const probe=()'),probe.indexOf('const source=')).replace("if(selected!==u||","if((visible&&selected!==u)||");
   const testPark=replace(replace(park,'  renderer.render(scene,eye);','  if(window.geometryOnly)eye.updateMatrixWorld();else renderer.render(scene,eye);'),
    ' return {show,refresh:draw',hook+'probe(); return {show,refresh:draw');
   const test=await compile(app,'iife',{sync,park:testPark,phases:positioned});
   fs.writeFileSync('checks/panorama/test-picker.js',dock+'\n'+test);return;
 }
 const picker=await compile(app,'iife',{sync,park,phases:positioned});
 save('app.js',dock+"\nwindow.catalogReady.then(ok=>{if(!ok){const p=document.getElementById('pending');p.classList.add('failed');p.textContent=location.hash==='#hu'?'A modell nem tölthető be.':'选房数据暂时无法加载。';return;}\n"+picker+'\n});');
}
run().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1});
