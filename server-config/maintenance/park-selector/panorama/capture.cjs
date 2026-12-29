const path=require('node:path'),fs=require('node:fs');
const {compile,lib,read,src,replace}=require(path.resolve('release/assemble.cjs'));
const files=path.resolve('../../server-config/maintenance/park-selector/panorama');
const custom=replace(src('park.js'),' return {show,refresh:draw',read(path.join(__dirname,'capture.js'))+'\n return {show,refresh:draw');
const park='import {attachBuildingHover} from '+JSON.stringify(path.join(files,'building-hover.js'))+';\nimport {areas as phaseData} from "./phases";\n'+require('./camera.cjs')(custom,replace);
const phases=replace(read(path.join(__dirname,'ground-phases.js')),'"./phase-labels.js"',JSON.stringify(path.join(__dirname,'phase-labels.js')))+'\nexport {areas};';
compile(src('app.js'),'iife',{park,phases,sync:'export function watch(){}'}).then(js=>{
 fs.writeFileSync('checks/panorama/instant/baker.js','window.catalogReady.then(()=>{'+js+'\n});');
}).catch(e=>{console.error(e.message.slice(0,320));process.exitCode=1});
