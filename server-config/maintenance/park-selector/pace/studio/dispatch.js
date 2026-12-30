// The early labels, the real model and shared links all use the same request cache.
function primeBlock(key){
 if(!/^A[1-4]$/.test(key))return;
 window.stageSheets(key);
 window.h22Fine(key);
}
document.addEventListener('pointerdown',event=>{
 if(!event.isPrimary||event.button!==0)return;
 const target=event.target.closest?.('[data-block],[data-building],[data-direct]');
 if(target)primeBlock(target.dataset.block||target.dataset.building||target.dataset.direct);
},{capture:true,passive:true});
const deep=new URLSearchParams(location.search);
primeBlock(deep.get('building')||deep.get('unit')?.split('-')[0]);
window.h22Park.then(()=>window.getAsset('outer')).catch(()=>{});
