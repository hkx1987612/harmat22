const by=id=>document.getElementById(id);
const panel=by('assistant'), launch=by('ask'), chat=by('fa-chat'), historyBox=by('fa-scroll');
const field=by('fa-input'),formBar=by('fa-compose'),mic=by('fa-talk'),send=by('fa-go');
const notice=by('fa-status'),topics=by('fa-topics'),intro=by('fa-intro'),more=by('fa-more');
const fail=by('fa-error'),retry=by('fa-retry'),date=by('fa-date'),clear=by('fa-clear');
const readyHint='只读查询 · 问题不上传，关闭后清空';
const smart=by('fa-smart');
const typeToggle=by('fa-type'),fmtBar=by('fa-format'),family=by('fa-family'),size=by('fa-size'),color=by('fa-color');
const styles=[by('fa-bold'),by('fa-italic'),by('fa-underline')];
function toggleFormat(open){
 fmtBar.hidden=!open;typeToggle.setAttribute('aria-expanded',String(open));
}
function fitInput(){
 field.style.height='46px';
 if(field.value||size.value)field.style.height=Math.max(46,field.scrollHeight+2)+'px';
}
function setFormat(element){
 const fonts={serif:'"Songti SC",SimSun,"Noto Serif SC",serif',kai:'KaiTi,STKaiti,"Kaiti SC",cursive',mono:'ui-monospace,Consolas,monospace'};
 const sizes={small:'14px',large:'19px',xl:'22px'};
 element.style.fontFamily=fonts[family.value]||'';
 element.style.fontSize=sizes[size.value]||'';
 const [bold,italic,underline]=styles.map(b=>b.getAttribute('aria-pressed')==='true');
 element.style.fontWeight=bold?'700':'';
 element.style.fontStyle=italic?'italic':'';
 element.style.textDecoration=underline?'underline':'';
 if(color.value)element.dataset.ink=color.value;
 else delete element.dataset.ink;
 if(element===field)fitInput();
}
function resetFormat(){
 for(const x of [family,size,color])x.selectedIndex=0;
 for(const x of styles)x.setAttribute('aria-pressed','false');
 setFormat(field);
}
typeToggle.onclick=()=>toggleFormat(fmtBar.hidden);
by('fa-plain').onclick=resetFormat;
for(const x of [family,size,color])x.onchange=()=>setFormat(field);
for(const x of styles)x.onclick=()=>{
 x.setAttribute('aria-pressed',String(x.getAttribute('aria-pressed')!=='true'));
 setFormat(field);
};
field.addEventListener('keydown',e=>{
 if(e.isComposing||e.keyCode===229)return;
 if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send.click();return}
 if(e.ctrlKey||e.metaKey){
  const i=['b','i','u'].indexOf(e.key.toLowerCase());
  if(i>=0){e.preventDefault();styles[i].click()}
 }
});
field.addEventListener('input',fitInput);
let inference=null;
function optIn(){return !smart.hidden&&smart.getAttribute('aria-pressed')==='true'}
function cancelIntent(){
 if(!inference)return;
 inference.abort();inference=null;
 field.readOnly=false;online.disabled=send.disabled=mic.disabled=!data;chat.removeAttribute('aria-busy');
}
const typing='本机中文识别不可用，可打字或用键盘听写。';
const samples=['银行还有多少钱','本月卖了几套','房款逾期多少','月底资金够吗','欧元融资还差多少','福林融资还差多少','总包付了多少','本月收支'];
let data=null, context={}, request=null, voiceTurn=0, capture=null, timer=0, utter=null, playing=null;
const el=(tag,cls,label='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=label;return e};
function hint(value,live=false){
 if(value===undefined)value=smart.hidden?readyHint:optIn()?'智能理解仅向 OpenAI 发送预设关键词。':'默认本机查询。开启智能理解后仅向 OpenAI 发送预设关键词。';
 notice.textContent=value;notice.toggleAttribute('data-live',live);
}
function stopReading(){
 const old=playing;
 if(!old)return;
 playing=null;utter=null;
 old.setAttribute('aria-pressed','false');old.textContent='朗读';
 try{window.speechSynthesis.cancel()}catch{}
}
function stopVoice(){
 stopOnline();
 voiceTurn++;clearTimeout(timer);
 const rec=capture;capture=null;
 if(rec)try{rec.abort()}catch{}
 mic.setAttribute('aria-pressed','false');mic.setAttribute('aria-label','语音提问');
 stopReading();hint();
}
function speak(button,words){
 const toggle=button===playing;
 stopVoice();
 if(toggle||!data||!panel.open||document.hidden)return;
 try{
  const service=window.speechSynthesis;
  const voices=service?.getVoices()?.filter(v=>v.localService===true&&/^zh([_-]|$)/i.test(v.lang))||[];
  const v=voices.find(v=>/^zh[-_]CN/i.test(v.lang))||voices[0];
  if(!v){hint('未找到本机中文朗读语音，请查看文字回答。');return}
  const text=words.replaceAll(',','').replace(/(\d{4})-(\d\d)-(\d\d)/g,'$1年$2月$3日');
  const msg=new SpeechSynthesisUtterance(text);
  msg.voice=v;msg.lang=v.lang;msg.rate=0.96;
  utter=msg;playing=button;
  button.textContent='停止';button.setAttribute('aria-pressed','true');
  msg.onend=()=>{if(utter===msg){stopReading();hint()}};
  msg.onerror=()=>{if(utter===msg){stopReading();hint('朗读未启动，请点「朗读」重试。')}};
  hint('正在本机朗读，点「停止」可中断。',true);
  service.speak(msg);
 }catch{stopReading();hint('当前设备无法本机朗读，请查看文字回答。')}
}
async function ask(raw,spoken=false,shortcut=false){
 const question=raw.trim().slice(0,160);
 if(!question||!data||!panel.open||inference)return;
 stopVoice();
 let answer,mode='';
 try{answer=reply(data,question,context)}
 catch{answer={title:'无法核对这个问题',body:'请查看报表明细或换个问法。',context:{}}}
 const terms=optIn()&&!shortcut?intentTerms(data.smart,question,answer,context):[];
 if(terms.length){
  const form=document.querySelector('form[target="review"]');
  const version=data.sha,task=new AbortController();
  inference=task;field.readOnly=true;online.disabled=mic.disabled=send.disabled=true;
  chat.setAttribute('aria-busy','true');hint('正在识别查询内容…',true);
  const timeout=setTimeout(()=>task.abort(),11000);
  mode='本机查询 · ';
  try{
   const body=new URLSearchParams({action:'interpret',version,ticket:form.elements.ticket.value,terms:JSON.stringify(terms)});
   const r=await fetch('./',{method:'POST',body,signal:task.signal,cache:'no-store',redirect:'error'});
   if(task!==inference)return;
   if(r.status===401||r.status===403){clearReport();location.replace('./');return}
   if(r.status===409){reset();check(true);return}
   if(r.ok){
    const intent=await r.json();
    if(task!==inference)return;
    const interpreted=answerIntent(data,question,answer,intent);
    if(interpreted){answer=interpreted;mode='智能理解 · '}
   }
  }catch{ /* Keep the original local result. */ }
  finally{clearTimeout(timeout)}
  if(task!==inference)return;
  cancelIntent();
  if(!panel.open||document.hidden||data?.sha!==version||form.elements.version.value!==version)return;
  hint(mode==='本机查询 · '?'智能理解未返回可用结果，已切回本机查询。':undefined);
  if(mode==='本机查询 · ')smart.setAttribute('aria-pressed','false');
 }
 context=answer.context;
 field.value='';fitInput();toggleFormat(false);intro.hidden=true;more.hidden=false;
 const pair=el('div','fa-pair'), bubble=el('div','fa-a'),meta=el('div','fa-meta');
 bubble.append(el('b','',answer.title),document.createTextNode(answer.body));
 const read=el('button','fa-plain','朗读');
 read.type='button';read.setAttribute('aria-pressed','false');
 const words=answer.title+'。'+answer.body;
 read.onclick=()=>speak(read,words);
 meta.append(el('small','',mode+(answer.source?answer.source+' · '+data.day:'财务助手 · 只读')),read);
 const questionBox=el('div','fa-q',question);
 if(!shortcut&&!spoken)setFormat(questionBox);
 pair.append(questionBox,bubble,meta);
 chat.append(pair);
 while(chat.childElementCount>15)chat.firstElementChild.remove();
 if('ontouchstart' in window)field.blur();
 historyBox.scrollTop=historyBox.scrollHeight;
 if(spoken)speak(read,words);
}
async function listen(){
 const busy=mic.getAttribute('aria-pressed')==='true';
 stopVoice();
 if(busy||!data||!panel.open)return;
 const turn=voiceTurn;
 const active=()=>turn===voiceTurn&&panel.open&&!!data&&!document.hidden;
 const alternative=()=>online.hidden?typing:'本机中文识别不可用，可点「在线语音」或用键盘听写。';
 const unavailable=(s=alternative())=>{
  if(!active())return;
  stopVoice();hint(s);
  if(online.hidden)field.focus({preventScroll:true});
 };
 try{
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!window.isSecureContext||!Speech||typeof Speech.available!=='function'||!('processLocally' in Speech.prototype)){
   unavailable();return;
  }
  mic.setAttribute('aria-pressed','true');mic.setAttribute('aria-label','取消语音提问');
  hint('正在检查本机中文识别…',true);
  timer=setTimeout(()=>unavailable(),1800);
  const supported=await Speech.available({langs:['zh-CN'],processLocally:true});
  if(!active())return;
  if(supported!=='available'){unavailable();return}
  const rec=new Speech();
  rec.lang='zh-CN';rec.continuous=false;rec.interimResults=false;
  rec.processLocally=true;
  if(rec.processLocally!==true){unavailable();return}
  capture=rec;
  clearTimeout(timer);
  timer=setTimeout(()=>unavailable('麦克风未启动，请检查浏览器权限或用键盘听写。'),25000);
  rec.onstart=()=>{
   if(!active())return;
   clearTimeout(timer);
   timer=setTimeout(()=>unavailable('没有听到完整问题，请重试或用键盘听写。'),25000);
   hint('正在听，请说一个问题。说完会自动朗读回答。',true);
  };
  rec.onerror=e=>unavailable(e.error==='not-allowed'?'未获麦克风权限，可打字或用键盘听写。':
    e.error==='no-speech'?'没有听到声音，请靠近麦克风重试。':alternative());
  rec.onresult=e=>{
   if(!active())return;
   const result=e.results[e.resultIndex||0];
   if(result?.isFinal&&result[0]?.transcript?.trim())ask(result[0].transcript,true);
  };
  rec.onend=()=>unavailable('没有听到问题，请重新提问。');
  hint('请允许麦克风，语音提问后会朗读回答。',true);
  rec.start();
 }catch{unavailable()}
}
function available(enabled){
 for(const control of [field,mic,send,clear,online,typeToggle])control.disabled=!enabled;
}
function clearChat(){
 cancelIntent();
 stopVoice();field.value='';context={};chat.replaceChildren();more.hidden=true;
 toggleFormat(false);resetFormat();
 intro.hidden=!data;historyBox.scrollTop=0;
}
function forget(){
 request?.abort();request=null;data=null;
 smart.hidden=true;smart.setAttribute('aria-pressed','false');
 online.hidden=true;
 clearChat();available(false);fail.textContent='';retry.hidden=true;date.textContent='股东报表 · 只读';
}
function reset(){
 forget();if(panel.open)panel.close();
}
async function loadAnswers(){
 forget();
 const form=document.querySelector('form[target="review"]');
 const version=form.elements.version.value;
 const task=new AbortController();request=task;
 const timeout=setTimeout(()=>task.abort(),12500);
 const failed=msg=>{fail.textContent=msg;retry.hidden=false};
 fail.textContent='正在核对报表版本…';
 try{
  if(!version){failed('报表尚未加载，请稍后重试。');return}
  const body=new URLSearchParams({action:'assistant',version,ticket:form.elements.ticket.value});
  const r=await fetch('./',{method:'POST',body,signal:task.signal,cache:'no-store',redirect:'error'});
  if(task!==request||!panel.open)return;
  if(r.status===401||r.status===403){clearReport();location.replace('./');return}
  if(r.status===409){failed('报表已更新，请先关闭助手并切换到新版报表。');check(true);return}
  if(!r.ok)throw Error();
  const next=await r.json();
  if(task!==request||!panel.open||form.elements.version.value!==version)return;
  if(next?.schema!==1||next.sha!==version||!next.day||!next.period||!next.fund)throw Error();
  data=next;fail.textContent='';date.textContent='截至 '+data.day+' · 只读';
  smart.hidden=!Array.isArray(data.smart)||!data.smart.length;
  online.hidden=data.onlineVoice!==true;
  available(true);clearChat();
  try{window.speechSynthesis?.getVoices()}catch{}
 }catch{if(request===task)failed('当前报表的问答数据未就绪，请重试或直接查看报表。')}
 finally{clearTimeout(timeout);if(task===request)request=null}
}
for(const label of samples){
 const button=el('button','',label);button.type='button';
 button.onclick=()=>ask(label,false,true);topics.append(button);
}
function fitKeyboard(){
 const view=window.visualViewport;
 if(!panel.open||!view)return;
 const raised=view.scale===1&&innerHeight-view.height>115;
 panel.toggleAttribute('data-keyboard',raised);
 if(raised){
  panel.style.setProperty('--keyboard-top',view.offsetTop+'px');
  panel.style.setProperty('--keyboard-height',view.height+'px');
 }
}
window.visualViewport?.addEventListener('resize',fitKeyboard);
window.visualViewport?.addEventListener('scroll',fitKeyboard);
launch.onclick=()=>{if(!panel.open){panel.showModal();fitKeyboard();loadAnswers()}};
by('fa-close').onclick=reset;
panel.addEventListener('cancel',e=>{e.preventDefault();reset()});
panel.addEventListener('close',()=>{if(!panel.open)forget()});
panel.addEventListener('click',e=>{
 if(e.target!==panel)return;
 const r=panel.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)reset();
});
retry.onclick=loadAnswers;clear.onclick=clearChat;
smart.onclick=()=>{
 cancelIntent();smart.setAttribute('aria-pressed',String(!optIn()));stopVoice();
};
more.onclick=()=>{intro.hidden=false;more.hidden=true;historyBox.scrollTop=0;topics.firstElementChild.focus({preventScroll:true})};
formBar.onsubmit=e=>{e.preventDefault();ask(field.value)};
field.addEventListener('input',()=>{if(capture||playing||mic.getAttribute('aria-pressed')==='true')stopVoice()});
mic.onclick=listen;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&panel.open){cancelIntent();stopVoice()}});
window.addEventListener('pagehide',()=>{if(panel.open)reset()});
window.financeHelper={reset};

