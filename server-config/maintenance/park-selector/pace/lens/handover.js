// Keep the plan and list actionable while the next 3D frame is prepared.
let activePreview='';
const chip=node('span','transfer','');
chip.setAttribute('role','status');
function endPreview(){
 activePreview='';
 delete $('stage').dataset.loadingBlock;
 chip.textContent='';
}
function pendingView(){
 if(activeBlock())window.stageSheets?.(code);
 const canvas=$('space').querySelector('canvas');
 const ready=canvas?.dataset.code===code&&canvas.dataset.model==='detail';
 if(mode!=='model'||!activeBlock()||failure||ready){
  if(activePreview)endPreview();
  return;
 }
 if(activePreview!==code){
  activePreview=code;
  $('stage').dataset.loadingBlock=code;
  window.h22Fine?.(code);
  performance.mark('block-visible-'+code);
 }
 $('pending').hidden=true;
 chip.textContent=code+' · '+t('正在加载 3D','3D betöltése');
}
window.addEventListener('blockready',()=>{
 if(!activePreview||mode!=='model')return;
 const view=$('space').querySelector('canvas')?.dataset;
 if(view?.painted!==activePreview||view.code!==code||view.model!=='detail')return;
 performance.mark('block-detailed-'+activePreview);
 endPreview();
 tools();
});
