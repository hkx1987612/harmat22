// The site passes ?building into the frame, but the address belongs to the
// top-level selector. Read only the unit field of our same-origin host.
const route='/virtualis-lakasvalaszto/';
function incomingUnit(params){
 let key=params.get('unit');
 try{
  if(parent!==window&&parent.location.origin===location.origin&&parent.location.pathname===route){
   const q=new URLSearchParams(parent.location.search);
   if(q.getAll('unit').length!==1)return null;
   key=q.get('unit');
  }
 }catch{return null}
 const u=byCode(key);
 return u&&(!params.has('building')||params.get('building')===u.b)?u:null;
}
function shareUrl(u){
 const url=new URL(route,location.origin);
 url.searchParams.set('building',u.b);
 url.searchParams.set('unit',u.code);
 url.hash=cn?'zh':'hu';
 return url.href;
}
const shareDialog=node('dialog','home-share');
document.body.append(shareDialog);
shareDialog.onclick=e=>{if(e.target===shareDialog)shareDialog.close()};
shareDialog.addEventListener('close',()=>shareDialog.replaceChildren());
function shareButton(u){
 const label=t('分享房源','Lakás megosztása')+' · '+u.code;
 const b=button(label,Share2,()=>openShare(u),false,'home-send');
 b.setAttribute('aria-haspopup','dialog');
 return b;
}
function openShare(u){
 const url=shareUrl(u),name='Harmat Lakópark · '+u.code;
 const heading=t('分享房源','Lakás megosztása');
 const body=node('section','share-body'),head=node('div','share-heading'),info=node('div','share-home');
 head.append(node('h2','',heading),button(t('关闭','Bezárás'),X,()=>shareDialog.close(),false,'share-close'));
 const desc=node('div'),image=asset(u.code);
 desc.append(node('b','',name),node('div','',floor(u.level)+' · '+count(u.room)+' · '+area(u.area)));
 info.append(image,desc);
 const field=node('input','share-url');
 field.type='url';field.readOnly=true;field.value=url;
 field.setAttribute('aria-label',t('房源链接','A lakás hivatkozása'));
 field.onclick=()=>field.select();
 const actions=node('div','share-actions');
 const note=node('div','share-note');note.setAttribute('role','status');
 const manual=()=>{
  field.focus();field.select();
  note.textContent=t('请选择并复制上方链接','Jelölje ki és másolja a fenti hivatkozást.');
 };
 const copy=button(t('复制链接','Link másolása'),Copy,async()=>{
  try{
   await navigator.clipboard.writeText(url);
   if(!body.isConnected)return;
   copy.replaceChildren(icon(Check),t('已复制','Másolva'));
   note.textContent=t('链接已复制','A linket a vágólapra másoltuk.');
  }catch{if(body.isConnected)manual()}
 },true,'cta share-copy');
 actions.append(copy);
 if(typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare({url}))){
  actions.append(button(t('分享','Megosztás'),Share2,async()=>{
   try{await navigator.share({title:name,url})}
   catch(e){if(e.name!=='AbortError'&&body.isConnected)manual()}
  },true,'share-system'));
 }
 body.append(head,info,field,actions,note);
 shareDialog.lang=document.documentElement.lang;
 shareDialog.setAttribute('aria-label',heading+' · '+u.code);
 shareDialog.replaceChildren(body);
 if(!shareDialog.open)shareDialog.showModal();
}
