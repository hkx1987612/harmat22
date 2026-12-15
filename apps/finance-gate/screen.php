<?php
namespace Harmat\Finance;
defined('ABSPATH') || exit;
header('Permissions-Policy: microphone=(self), camera=()');
?>
<!doctype html>
<html lang="zh-CN">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#113957">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>财务管理 · 雨露花园</title>
<style>
*{box-sizing:border-box}
:root{color:#143531;background:#f3f7fa;font:15px/1.5 "PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif}
body.inside{margin:0;height:100vh;height:100dvh;display:flex;flex-direction:column;background:#fff;padding-bottom:env(safe-area-inset-bottom,0px)}
button{cursor:pointer;font:inherit;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:8px 16px;border:0;border-radius:10px;background:#006756;color:white;touch-action:manipulation}
button:focus-visible{outline:3px solid #e8ab57;outline-offset:2px}
button:disabled{opacity:.65;cursor:progress}button:active{transform:translateY(1px)}svg{display:block;flex:none}
.brand,.row,header,nav{display:flex;align-items:center;gap:14px}
header{flex:none;padding:calc(8px + env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px),calc((100vw - 1440px)/2)) 8px max(16px,env(safe-area-inset-left,0px),calc((100vw - 1440px)/2));background:linear-gradient(108deg,#113957,#0a5759);color:white;justify-content:space-between}
.brand{font-size:17px;letter-spacing:1.6px;font-weight:650;border-right:1px solid #ffffff36;padding-right:18px}
.when{font-size:13px;font-variant-numeric:tabular-nums;line-height:1.45}
.when b{display:block;color:white;font-size:15px}
.when span{color:#d2edee}
#refresh{background:#e8f7f5;color:#075547}
#refresh:hover{background:white}
#refresh:disabled svg{animation:spin 1s linear infinite}
#exit{background:none;color:#fff;padding-inline:9px}
#exit:hover{background:#ffffff1a}
nav{gap:9px;font-size:14px}form{margin:0}
iframe{width:calc(100% - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px));margin-inline:auto;border:0;flex:1;min-height:0;display:block}
[hidden]{display:none!important}
#info{font-size:13px;color:#245948;padding:7px max(16px,env(safe-area-inset-left,0px),env(safe-area-inset-right,0px));background:#ecf6f2;text-align:center;flex:none;border-bottom:1px solid #d5e8e4}
#info span{vertical-align:middle}
#info button{font-size:13px;padding:6px 12px;min-height:38px;margin-left:10px;vertical-align:middle}
#later{background:none;color:#205846;text-decoration:underline;text-underline-offset:3px}
#info button:focus-visible{outline-color:#194f88}
#info[data-kind=offer]{color:#724414;background:#fff4da;border-color:#efdfbf}
@media(max-width:720px),(max-height:520px){
 header{padding:calc(3px + env(safe-area-inset-top,0px)) max(8px,env(safe-area-inset-right,0px)) 3px max(14px,env(safe-area-inset-left,0px));gap:5px}
 .brand{display:none}
 nav{gap:4px}nav button{padding:6px 12px}
 .when{font-size:12px}.when b{font-size:13px;font-weight:600}
 #info span{display:block}
 #info button:not([hidden]){margin-top:5px}
}
@media(max-width:355px){
 nav{gap:1px}nav button{padding-inline:7px;gap:4px;font-size:13px}
 .when{font-size:11px}#refresh svg{display:none}
}
@keyframes spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){
 #refresh:disabled svg{animation:none}
 button:active{transform:none}
}
@media(prefers-color-scheme:dark){
 body.inside{background:#101820}
 header{background:linear-gradient(112deg,#12314a,#0a454a)}
 #info{color:#d7f0e9;background:#123d3b;border-color:#1d5650}
 #info[data-kind=offer]{color:#ffe7bd;background:#493318;border-color:#6b4a1f}
 #later{color:inherit}
 #info button:focus-visible{outline-color:#99d5ff}
}
</style>
<body class="inside">
<?php function brand(): void { ?>
<div class="brand"><svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#115849"/><path d="M8 26V13l10-6 10 6v13M14 13v13m8-13v13m-8-7h8" stroke="#fef9eb" stroke-width="1.7" fill="none"/></svg>雨露花园</div>
<?php } ?>
<header>
<div class="row"><?php brand() ?><div class="when"><b>财务管理 · 只读</b><span id="stamp">正在读取报表…</span></div></div>
<nav><button aria-label="刷新报表" title="刷新报表" id="refresh" type="button"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 5v6h-6M4 19v-6h6M20 11a8 8 0 0 0-14-4M4 13a8 8 0 0 0 14 4"/></svg><span>刷新报表</span></button><form method="post" action="./"><input type="hidden" name="action" value="signout"><input type="hidden" name="ticket" value="<?= esc_attr($ticket) ?>"><button id="exit" type="submit">退出</button></form>
<button type="button" id="ask" aria-haspopup="dialog" aria-controls="assistant" aria-label="财务助手">
 <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 19 3 22V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8Z"/><path d="M8 10v2m4-5v8m4-6v4"/></svg>
 <span>财务助手</span>
</button></nav>
</header>
<div id="info" hidden><span id="message" role="status"></span><button type="button" id="apply" hidden>切换新版</button><button type="button" id="later" hidden>稍后</button></div>
<form method="post" target="review" action="?view=1&amp;tab=dashboard" hidden>
<input name="action" value="report"><input name="version"><input name="ticket" value="<?= esc_attr($ticket) ?>">
</form>
<iframe hidden name="review" title="雨露花园财务管理" sandbox="allow-scripts allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox"></iframe>
<noscript>请启用 JavaScript 后查看。</noscript>
<?php require __DIR__.'/assistant.php' ?>
<script nonce="<?= $nonce ?>">
'use strict';
const form=document.querySelector('form[target="review"]'), frame=document.querySelector('iframe'), statusLine=document.getElementById('info');
const refresh=document.getElementById('refresh'),stamp=document.getElementById('stamp');
const text=document.getElementById('message'),apply=document.getElementById('apply'),later=document.getElementById('later');
let busy=false,postponed='',offer='',closed=false;
function note(message,version=''){
 delete statusLine.dataset.error;
 text.textContent=message;
 statusLine.hidden=!message;
 statusLine.dataset.kind=version?'offer':'notice';
 apply.hidden=!version;
 later.hidden=!message;
 later.textContent=version?'稍后':'知道了';
 offer=version;
}
function clearReport(){
 window.financeHelper?.reset();
 closed=true;note('');postponed='';
 frame.hidden=true;frame.src='about:blank';form.elements.version.value='';stamp.textContent='已锁定';
}
function load(v,moment,reason){
 window.financeHelper?.reset();
 form.elements.version.value=v.sha;
 frame.hidden=false;
 form.submit();
 stamp.textContent='同步于 '+moment;
 postponed='';
 note(reason);
}
async function check(manual=false,expected=''){
 if(busy||closed)return;
 busy=true;refresh.disabled=true;apply.disabled=true;
 try{
  const body=new URLSearchParams({action:'status',ticket:form.elements.ticket.value});
  const r=await fetch('./',{method:'POST',body,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(18000)});
  if(closed)return;
  if(r.status===401||r.status===403){clearReport();location.replace('./');return}
  if(!r.ok)throw Error();
  const v=await r.json();
  if(closed)return;
  if(!v){
   window.financeHelper?.reset();
   frame.hidden=true;frame.src='about:blank';form.elements.version.value='';
   stamp.textContent='尚无可用版本';note('请在财务电脑上运行「同步伙伴云到网站」。');return;
  }
  if(!/^[a-f0-9]{64}$/.test(v.sha))throw Error();
  const dt=new Date(v.time);
  const moment=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(dt);
  const aged=Date.now()-dt>86400000?'报表已超过 24 小时未同步，请从财务电脑更新。':'';
  const showing=form.elements.version.value;
  if(!showing||expected===v.sha){
   load(v,moment,aged||(expected?'已切换到最新版本。':''));return;
  }
  if(showing!==v.sha){
   if(manual||v.sha!==postponed)note('有新版报表。切换会清空本页填写项，请先备份。',v.sha);
   return;
  }
  if(manual)note('网站暂无更新。读取伙伴云新账目，请在财务电脑上运行「同步伙伴云到网站」。');
  else if(offer||statusLine.dataset.error)note(aged);
 }catch(e){
  if(closed)return;
  if(frame.hidden)stamp.textContent='读取失败';
  note('无法核对最新版本，请检查网络后重试。');
  statusLine.dataset.error='1';
 }finally{busy=false;refresh.disabled=false;apply.disabled=false}
}
later.onclick=()=>{if(offer)postponed=offer;note('')};
apply.onclick=()=>{if(offer)check(true,offer)};
refresh.onclick=()=>check(true);
document.getElementById('exit').addEventListener('click',clearReport);
window.addEventListener('pagehide',clearReport);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
setInterval(()=>{if(!document.hidden)check()},120000);
check();
</script>
</body></html>
