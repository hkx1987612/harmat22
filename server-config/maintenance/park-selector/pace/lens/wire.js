// Static, versioned bundles. A full-size GLB still exists outside the deployment package.
(()=>{
 const spec=MANIFEST;
 const decode=async(stream)=>{
   if(typeof DecompressionStream==='function')return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
   const {gunzipSync}=await import('./inflate.js');
   return gunzipSync(bytes).buffer;
 };
 const fetchAsset=async(name,progress)=>{
   const [key,total,raw]=spec[name];
   const r=await fetch(key,{credentials:'omit',priority:name==='park'?'low':'high'});
   if(!r.ok||!r.body)throw Error('Missing model: '+name);
   let count=0;
   const source=progress&&typeof TransformStream!=='undefined'?r.body.pipeThrough(new TransformStream({
     transform(chunk,ctrl){count+=chunk.byteLength;progress(Math.min(1,count/total));ctrl.enqueue(chunk)}
   })):r.body;
   const result=await decode(source);
   if(result.byteLength!==raw)throw Error('Model byte length mismatch');
   return result;
 };
 const jobs=new Map(),assets=new Map();
 function request(key){
   if(!assets.has(key)){
    const job=fetchAsset(key);
    assets.set(key,job);
    job.catch(()=>assets.delete(key));
   }
   return assets.get(key);
 }
 window.getAsset=request;
 window.h22Fine=key=>{if(/^A[1-4]$/.test(key))request('fine'+key)};
 window.stageSheets=key=>{
  if(!/^A[1-4]$/.test(key)||jobs.has(key))return;
  jobs.set(key,Promise.all([request(key),window.catalogReady]).then(([buf,ok])=>{
   if(!ok)return;
   const {sheets,shapes}=JSON.parse(new TextDecoder().decode(buf));
   const homes=window.tour.units.filter(u=>u.b===key);
   if(!homes.every(u=>Array.isArray(shapes[u.code]))||Object.keys(sheets).some(n=>!n.startsWith(key+'-')))throw Error('Stale plan');
   for(const u of homes)u.shapes=shapes[u.code];
   Object.assign(window.tour.sheets,sheets);
   window.dispatchEvent(new CustomEvent('planlines',{detail:key}));
  }).catch(()=>{jobs.delete(key)}));
 };
 window.catalogReady=request('plans').then(raw=>{window.tour=JSON.parse(new TextDecoder().decode(raw));return true}).catch(()=>false);
 window.h22Park=new Promise((yes,no)=>{
  const launch=()=>request('park').then(yes,no);
  window.catalogReady.then(()=>{setTimeout(launch,140)});
 });
 window.h22Park.catch(()=>{});
})();
