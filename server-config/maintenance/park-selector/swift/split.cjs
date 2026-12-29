// Keep status and price out of all packed geometry and hit-test files.
const fs=require('node:fs'),path=require('node:path'),zip=require('node:zlib');
module.exports=function split({out,read,save,replace}){
 const ref=read('web/minute/wire.js');
 const spec=JSON.parse(ref.match(/const spec=([^;]+);/)[1]);
 const plans=JSON.parse(zip.gunzipSync(fs.readFileSync('web/minute/'+spec.plans[0])));
 const atlasPath=path.join(out,'atlas.json');
 if(!fs.existsSync(atlasPath)){
  if(!process.argv.includes('--bake'))throw Error('Generate the apartment atlas before packaging');
  return;
 }
 const bakes=JSON.parse(fs.readFileSync(atlasPath));
 const groups=['A1','A2','A3','A4'];
 const pack=(name,data)=>{
  const raw=Buffer.from(JSON.stringify(data)),z=zip.gzipSync(raw,{level:9});
  spec[name]=['core-'+name+'.bin',z.length,raw.length];
  save(spec[name][0],z);
 };
 if(plans.units.length!==124||plans.units.some(u=>u.status!=='unknown'||u.price!==null))throw Error('catalogue must be blank before sync');
 for(const code of groups){
  const sections=Object.fromEntries(Object.entries(plans.sheets).filter(([k])=>k.startsWith(code+'-')));
  if(Object.keys(sections).length!==5||bakes[code].codes.join()!==plans.units.filter(u=>u.b===code).map(u=>u.code).join())throw Error('building identity');
  if(bakes[code].runs.reduce((sum,n)=>sum+Math.floor(n/256),0)!==1440*816)throw Error('atlas size');
  pack(code,sections);
 }
 plans.sheets={};plans.atlas=bakes;
 pack('plans',plans);
 let wire=replace(ref,/const spec=[^;]+;/,'const spec='+JSON.stringify(spec)+';');
 wire=replace(wire,"const r=await fetch(key,{credentials:'omit'});",
  `const r=await fetch(key,{credentials:'omit',priority:name==='park'?'low':'high'});`);
 wire=replace(wire,"   if(window.WebGL2RenderingContext","   const plans=window.getAsset('plans');\n   if(window.WebGL2RenderingContext");
 wire=replace(wire,"window.catalogReady=window.getAsset('plans')","window.catalogReady=plans");
 wire+='\n'+read(path.join(__dirname,'sections.js'));save('wire.js',wire);
 console.log('Geometry and maps',spec.plans[1],'bytes; selected floors',groups.map(k=>spec[k][1]));
}
