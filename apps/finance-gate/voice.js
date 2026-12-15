// Online transcription is a one-recording action, independent of the intent toggle.
const online=by('fa-online'), recorderBox=by('fa-recorder'),recordState=by('fa-rec-info');
const offerSend=by('fa-rec-send'),discard=by('fa-rec-cancel'),disclosure=by('fa-rec-disclosure');
let recording=null;
function stopTracks(stream){stream?.getTracks().forEach(track=>track.stop())}
function stopOnline(){
 const rec=recording;
 if(!rec)return;
 recording=null;
 clearInterval(rec.clock);clearTimeout(rec.timer);
 rec.request?.abort();
 if(rec.device?.state==='recording')try{rec.device.stop()}catch{}
 stopTracks(rec.stream);rec.parts.length=0;
 online.setAttribute('aria-expanded','false');
 online.parentElement.hidden=formBar.hidden=false;
 recorderBox.hidden=true;recordState.textContent='';
}
function voiceActive(rec){
 return recording===rec&&panel.open&&!document.hidden&&data?.sha===rec.version;
}
function endRecording(rec,message){
 if(recording!==rec)return;
 stopOnline();hint(message);
 if(panel.open&&!document.hidden)online.focus({preventScroll:true});
}
function finishAudio(rec){
 if(!voiceActive(rec)||rec.phase!=='recording')return;
 rec.phase='stopping';clearInterval(rec.clock);offerSend.disabled=true;
 try{
  rec.device.stop();
  stopTracks(rec.stream);
  rec.timer=setTimeout(()=>endRecording(rec,'录音未完成，请重试。'),4000);
 }catch{endRecording(rec,'录音中断，请重试。')}
}
async function startOnline(){
 if(!data||online.hidden||inference||recording||!panel.open||document.hidden)return;
 stopVoice();
 if(field.value.trim()){hint('请先发送或清空输入框里的问题。');return}
 if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
  hint('请用手机系统浏览器打开，或用键盘听写。');return;
 }
 toggleFormat(false);field.blur();
 const rec={phase:'opening',parts:[],version:data.sha,confirmed:false};
 recording=rec;
 online.setAttribute('aria-expanded','true');
 online.parentElement.hidden=formBar.hidden=true;
 recorderBox.hidden=false;offerSend.disabled=true;disclosure.hidden=false;offerSend.hidden=false;
 discard.textContent='取消';recordState.textContent='请允许使用麦克风…';
 discard.focus({preventScroll:true});
 rec.timer=setTimeout(()=>endRecording(rec,'麦克风未启动，请检查权限或用键盘听写。'),25000);
 try{
  const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:true});
  if(!voiceActive(rec)){stopTracks(stream);return}
  rec.stream=stream;clearTimeout(rec.timer);
  const choices=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'];
  const mimeType=choices.find(t=>MediaRecorder.isTypeSupported?.(t));
  const device=rec.device=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),audioBitsPerSecond:64000});
  device.onerror=()=>endRecording(rec,'录音中断，请重试或用键盘听写。');
  device.ondataavailable=event=>{
   if(voiceActive(rec)&&event.data?.size)rec.parts.push(event.data);
  };
  device.onstop=()=>{
   if(!voiceActive(rec))return;
   stopTracks(stream);clearInterval(rec.clock);clearTimeout(rec.timer);
   const type=(rec.parts[0]?.type||device.mimeType||'').split(';')[0];
   if(!['audio/webm','audio/mp4','audio/ogg'].includes(type)){
    endRecording(rec,'手机录音格式不可用，请用系统浏览器或键盘听写。');return;
   }
   rec.audio=new Blob(rec.parts,{type});rec.parts.length=0;
   if(rec.audio.size<256||rec.audio.size>524288){endRecording(rec,'录音过短或过大，请重试。');return}
   rec.phase='ready';offerSend.disabled=false;
   recordState.textContent='已停止录音 · 等你确认发送';
   if(rec.confirmed)sendRecording(rec);
  };
  device.start();rec.phase='recording';rec.started=performance.now();
  const tick=()=>{
   if(!voiceActive(rec))return;
   const elapsed=performance.now()-rec.started;
   offerSend.disabled=elapsed<500;
   recordState.textContent='正在录音 · '+Math.floor(elapsed/1000)+' / 20 秒';
   if(elapsed>=20000)finishAudio(rec);
  };
  tick();rec.clock=setInterval(tick,250);
 }catch(e){
  endRecording(rec,e.name==='NotAllowedError'?'未获麦克风权限，可打开系统浏览器或用键盘听写。':
   '麦克风不可用，请检查是否被占用，或用键盘听写。');
 }
}
async function sendRecording(rec){
 if(!voiceActive(rec)||!rec.confirmed||rec.phase!=='ready')return;
 const form=document.querySelector('form[target="review"]');
 if(form.elements.version.value!==rec.version){reset();check(true);return}
 rec.phase='sending';offerSend.disabled=offerSend.hidden=disclosure.hidden=true;
 recordState.textContent='已发送，正在转文字…';
 discard.textContent='停止等待';
 const body=new FormData();
 body.set('action','transcribe');body.set('ticket',form.elements.ticket.value);
 body.set('version',rec.version);body.set('online_once','yes');
 body.set('voice',rec.audio,'question.'+rec.audio.type.split('/')[1]);rec.audio=null;
 rec.request=new AbortController();
 rec.timer=setTimeout(()=>rec.request.abort(),28000);
 try{
  const res=await fetch('./',{method:'POST',body,signal:rec.request.signal,cache:'no-store',redirect:'error'});
  if(!voiceActive(rec))return;
  if(res.status===401||res.status===403){clearReport();location.replace('./');return}
  if(res.status===409){reset();check(true);return}
  if(!res.ok){
   const messages={413:'录音过短或过大，请重试。',415:'不支持该录音格式，请用系统浏览器或键盘听写。',
    422:'未听到清晰的问题，请简短重说。',429:'今天或本分钟的在线额度已用完，仍可使用本机查询。'};
   endRecording(rec,messages[res.status]||'在线转写暂不可用，请用本机麦克风或键盘听写。');return;
  }
  const result=await res.json();
  if(!voiceActive(rec))return;
  if(form.elements.version.value!==rec.version){reset();check(true);return}
  if(typeof result?.text!=='string'||!result.text.trim())throw Error();
  stopOnline();
  ask(result.text,true);
 }catch(e){endRecording(rec,e.name==='AbortError'?'转文字等待过久，未重复发送。':'网络中断，未重复发送。')}
}
online.onclick=startOnline;
discard.onclick=()=>{
 const pending=recording?.phase==='sending';
 stopVoice();hint(pending?'已停止等待，不会再次发送。':'已取消，本次录音未发送。');
 online.focus({preventScroll:true});
};
offerSend.onclick=()=>{
 const rec=recording;
 if(!rec||offerSend.disabled||!voiceActive(rec))return;
 rec.confirmed=true;
 if(rec.phase==='recording')finishAudio(rec);
 else if(rec.phase==='ready')sendRecording(rec);
};
