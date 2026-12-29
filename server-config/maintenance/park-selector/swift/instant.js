// While WebGL prepares the scene the existing elevation hotspots and the
// floor selector work from exactly the same home records as the 3D picker.
let activePreview='',pressed=null,paintFrame;
const chip=node('span','transfer','');
chip.setAttribute('role','status');
$('stage').append(chip);
function pendingView(common){
 const canvas=$('space').querySelector('canvas');
 const ready=canvas?.dataset.code===code&&canvas?.dataset.model==='detail';
 if(activeBlock())window.stageSheets?.(code);
 const waiting=mode==='model'&&activeBlock()&&(!ready||activePreview===code&&canvas?.dataset.painted!==code)&&!failure;
 if(!waiting){endPreview();return}
 const first=activePreview!==code;
 activePreview=code;
 const front=$('front'),img=$('sceneImage');
 front.hidden=false;img.fetchPriority='high';
 front.style.backgroundImage='url("thumb-'+code+'.webp")';
 if(first){
  front.classList.remove('sharp');
  $('stage').dataset.loadingBlock=code;
  performance.mark('block-visible-'+code);
 }
 $('pending').hidden=true;
 chip.textContent=t('正在加载 3D','3D betöltése');
 const k=selected?photo.best(selected):0;
 photo.draw(code,k,selected,false,valid,byCode,u=>choose(u,false),common);
 if(img.complete&&img.naturalWidth)front.classList.add('sharp');
 if(img.complete&&!img.naturalWidth)img.onerror();
}
$('sceneImage').onload=()=>{if(activePreview)$('front').classList.add('sharp')};
$('sceneImage').onerror=()=>{if(activePreview)$('front').classList.remove('sharp')};
function endPreview(){
 if(!activePreview)return;
 activePreview='';
 delete $('stage').dataset.loadingBlock;
 $('front').style.removeProperty('background-image');$('front').classList.remove('sharp');
 if(mode!=='photo')$('front').hidden=true;
 chip.textContent='';
}
function handover(){
 cancelAnimationFrame(paintFrame);
 if(!activePreview||pressed!==null)return;
 paintFrame=requestAnimationFrame(()=>{
  const canvas=$('space').querySelector('canvas');
  if(mode==='model'&&activePreview&&pressed===null&&canvas?.dataset.code===activePreview&&canvas.dataset.model==='detail'&&canvas.dataset.painted===activePreview){
   performance.mark('block-detailed-'+activePreview);
   endPreview();
  }
 });
}
$('front').addEventListener('pointerdown',e=>{if(e.isPrimary&&activePreview)pressed=e.pointerId});
for(const event of ['pointerup','pointercancel'])document.addEventListener(event,e=>{
 if(e.pointerId===pressed){pressed=null;requestAnimationFrame(handover)}
},true);
window.addEventListener('blur',()=>{pressed=null;handover()});
window.addEventListener('blockready',handover);
window.addEventListener('no-detail',()=>{
 if(activePreview&&mode==='model')setMode('photo');
});
window.addEventListener('planlines',e=>{
 if(e.detail===code&&(mode==='plan'||mode==='stack'))stage();
});
