// Per-building outlines are optional detail: all homes keep their own true
// clickable polygons even if the fine linework is late or unavailable.
const floorJobs=new Map();
window.stageSheets=key=>{
 if(!/^A[1-4]$/.test(key)||floorJobs.has(key))return;
 const job=window.getAsset(key).then(buf=>{
  const parts=JSON.parse(new TextDecoder().decode(buf));
  for(const [k,lines] of Object.entries(parts)){
   if(!k.startsWith(key+'-')||!Array.isArray(lines))throw Error('Stale plan');
  }
  return window.catalogReady.then(ok=>{
   if(!ok)return;
   Object.assign(window.tour.sheets,parts);
   window.dispatchEvent(new CustomEvent('planlines',{detail:key}));
  });
 }).catch(()=>{floorJobs.delete(key)});
 floorJobs.set(key,job);
};
