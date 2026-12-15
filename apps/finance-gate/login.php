<?php
declare(strict_types=1);
namespace Harmat\Finance;
defined('ABSPATH') || exit;
?>
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#113957">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>财务管理登录 · 雨露花园</title>
<style>
*{box-sizing:border-box}
:root{color:#152f2b;background:#fbfbf8;font:16px/1.5 "PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif;--accent:#0b5b4b}
body,h1,p,figure{margin:0}button,input{font:inherit;color:inherit}button{cursor:pointer}svg{display:block;flex-shrink:0}
main{min-height:100vh;min-height:100svh;display:grid;grid-template-columns:55fr 45fr}
.cover{position:relative;overflow:hidden;background:#143d33;isolation:isolate;color:#fff;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(34px,4.5vw,88px)}
.cover img,.cover:after{width:100%;height:100%;inset:0;position:absolute;z-index:-1}
.cover img{object-fit:cover;object-position:55% 52%}
.cover:after{content:"";background:linear-gradient(162deg,#082e50a6,transparent 36%,#dda5571a 56%,#022f39e8),linear-gradient(0deg,#032c36bb,transparent 34%)}
.brand,.address,.internal,.submit,.eyebrow{display:flex;align-items:center}
.brand{gap:14px;font-size:23px;font-weight:600;letter-spacing:.14em}
.brand svg{height:46px;width:46px}
.place{margin-top:130px}
.place strong{font-size:clamp(24px,2.1vw,36px);letter-spacing:.08em;font-weight:500;line-height:1.35}
.address{gap:9px;font-size:15px;letter-spacing:.12em;margin-top:12px;color:#f5f5ec}
.address:before,.eyebrow:before{content:"";width:30px;height:2px;background:#d1b078}
.panel{display:grid;place-items:center;padding:56px clamp(36px,6.2vw,132px);background:radial-gradient(ellipse at 98% 0%,#dcebf7,transparent 50%),radial-gradient(ellipse at 0% 95%,#faedd4,transparent 40%),linear-gradient(135deg,#f3faf6,#fff 52%,#eff9f6);position:relative;isolation:isolate;overflow:hidden}
.panel:before{content:"";position:absolute;inset:auto -12% -4% auto;width:85%;height:28%;z-index:-1;background:repeating-radial-gradient(ellipse at 100% 100%,transparent 0 11px,#47888424 12px,transparent 13px);mask-image:linear-gradient(320deg,#000,transparent 67%);pointer-events:none}
.wrap{width:min(100%,388px);min-width:0}
.eyebrow{gap:10px;font-size:14px;letter-spacing:.18em;color:#855626;font-weight:600}
.eyebrow:before{width:26px;background:#c58539}
h1{font-size:clamp(32px,3vw,42px);line-height:1.28;margin:14px 0 42px;font-weight:630;letter-spacing:.045em;color:#113e56}
label{display:block;color:#203e37;font-size:15px;line-height:1.5;font-weight:540;letter-spacing:.03em;margin:23px 0 9px}
.field{display:flex;align-items:center;border:1px solid #d5dfda;border-radius:12px;background:white;color:#6d827b;gap:12px;padding-left:17px;transition:border-color .15s,box-shadow .15s}
.field:focus-within{color:var(--accent);border-color:#23735e;box-shadow:0 0 0 4px #0e614b12}
.field>svg{color:#2e6697}.field:has(#pass)>svg{color:#08796f}
input:not([type=hidden]){min-width:0;max-width:100%}
.field input{border:none;outline:0;background:transparent;flex:1;height:54px;padding:0 14px 0 0;color:#122f29;font-size:16px}
.field input::placeholder{color:#7a8984;font-size:15px}
.field input::-ms-reveal{display:none}
button{border:0;background:none}
button:focus-visible{outline:3px solid #be9048;outline-offset:3px}
#toggle{width:48px;height:48px;display:grid;place-items:center;flex:none;border-radius:10px;color:#59736a;margin-right:3px}
#toggle:hover{color:#0d5845;background:#f1f7f4}
#toggle[aria-pressed=false] .slash{display:none}
#toggle[aria-pressed=true] circle{display:none}
.submit{justify-content:center;position:relative;width:100%;margin-top:32px;min-height:54px;border-radius:12px;background:#105d4d;color:white;font-size:17px;letter-spacing:.12em;font-weight:580;box-shadow:0 6px 16px #103d3014}
.submit{background:linear-gradient(112deg,#10536a,#077460);box-shadow:0 7px 18px #0d5f5624}
.submit:hover{background:#084c3d}.submit:active{transform:translateY(1px)}
.submit svg{position:absolute;right:20px}.submit:disabled{opacity:.75;cursor:progress}
.internal{margin-top:24px;justify-content:center;gap:7px;color:#506960;font-size:13px;letter-spacing:.03em}
.msg{margin:14px 0 -7px;color:#a23a25;font-size:14px}
.aio_special_field,p:has(.aio_special_field){display:none}
@media(max-width:820px){
 main{display:flex;flex-direction:column}
 .cover{height:clamp(155px,28svh,260px);padding:26px max(24px,calc((100vw - 396px)/2));justify-content:flex-start}
 .cover img{object-position:center 48%}.cover:after{background:linear-gradient(145deg,#032f2ab5,#0b352c10 70%)}
 .brand{gap:10px;font-size:20px}.brand svg{height:36px;width:36px}
 .place,.eyebrow{display:none}
 .panel{display:block;flex:1;position:relative;border-radius:26px 26px 0 0;margin-top:-22px;padding:clamp(28px,5svh,52px) clamp(22px,7vw,50px) max(24px,env(safe-area-inset-bottom))}
 .wrap{margin:auto;max-width:396px}
 h1{font-size:30px;margin:0 0 28px}
 label{margin:19px 0 8px}
 .submit{margin-top:27px}
 .internal{margin-top:20px}
}
@media(max-height:695px) and (max-width:820px){
 .cover{height:145px;padding-top:21px}
 .panel{padding-top:23px}
 h1{font-size:26px;margin-bottom:18px}
 .field input{height:48px}
 label{margin:14px 0 6px}.submit{min-height:50px;margin-top:22px}.internal{margin-top:14px}
}
.cover .brand{text-shadow:0 2px 12px #0f263c70}
.brand svg{filter:drop-shadow(0 1px 5px #0e254b40)}
.field{border-color:#cddadf;box-shadow:0 2px 4px #0e335005}
.field input::placeholder{color:#5d7180}
.field input{width:0}
.field:focus-within{border-color:#12756b;box-shadow:0 0 0 4px #137e701b}
button{touch-action:manipulation}
.internal{color:#476360}
.msg:not([hidden]){padding:10px 12px;background:#fff2e9;border-radius:10px;line-height:1.55;border-left:3px solid #c75c36}
.panel:before{opacity:.83}
@media(max-width:820px){
 .cover{padding-top:calc(22px + env(safe-area-inset-top,0px));padding-inline:max(24px,env(safe-area-inset-left,0px),calc((100vw - 396px)/2))}
 .cover:after{background:linear-gradient(150deg,#082d49ba,transparent 58%),linear-gradient(0deg,#0834436e,transparent 32%)}
 .panel{border-radius:24px 24px 0 0;padding-inline:max(22px,6.6vw,env(safe-area-inset-left,0px),env(safe-area-inset-right,0px));box-shadow:0 -8px 32px #0d395622}
 .field input{font-size:16px}
}
@media(max-width:820px) and (min-height:730px){
 .cover{height:clamp(196px,31svh,332px)}
 .eyebrow{display:flex;font-size:13px;margin:2px 0 11px;gap:8px;letter-spacing:.15em}
 .panel{padding-top:clamp(29px,4.6svh,58px)}
 h1{font-size:clamp(29px,6.9vw,34px);margin-bottom:26px}
}
@media(min-width:650px) and (max-height:520px) and (orientation:landscape){
 main{display:grid;grid-template-columns:42fr 58fr}
 .cover{height:auto;min-height:100svh;padding:calc(21px + env(safe-area-inset-top,0px)) 18px 26px max(22px,env(safe-area-inset-left,0px))}
 .cover img{object-position:center}
 .brand{font-size:17px}
 .brand svg{width:32px;height:32px}
 .place,.eyebrow,.internal{display:none}
 .panel{margin:0;padding:16px max(28px,env(safe-area-inset-right,0px)) max(16px,env(safe-area-inset-bottom,0px));border-radius:0;display:grid;place-items:center}
 h1{font-size:24px;margin:0 0 12px}
 .field input{height:44px}
 label{font-size:14px;margin:9px 0 5px}
 .submit{margin-top:16px;min-height:46px}
 #toggle{height:44px}
}
@media(max-width:600px) and (max-height:540px){
 .cover{height:82px;padding-top:12px}
 .brand{font-size:16px}
 .brand svg{height:29px;width:29px}
 .panel{padding-top:18px}
 h1{margin-bottom:12px;font-size:24px}
}
@media(max-width:820px) and (max-height:730px){
 input{scroll-margin-block:14px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
</head>
<body>
<main>
<figure class="cover">
<img src="/wp-content/uploads/2026/02/Harmat22_latvany-8-harmat-1280.webp" alt="" fetchpriority="high">
<div class="brand">
<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" aria-hidden="true">
<path d="M5 41V16l19-11 19 11v25M12 41V20l12-7 12 7v21M19 41V24l5-3 5 3v17M1 41h46"/></svg>雨露花园
</div>
<figcaption class="place"><strong>布达佩斯 · 第十区</strong><span class="address">哈马特街 22 号</span></figcaption>
</figure>
<section class="panel" aria-labelledby="heading"><div class="wrap">
<p class="eyebrow">账号登录</p>
<h1 id="heading">财务管理</h1>
<form action="/finance/" method="post" id="login">
<input name="action" value="signin" type="hidden">
<input name="ticket" value="<?= esc_attr($ticket) ?>" type="hidden">
<label for="user">账号</label>
<div class="field">
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4.5 21v-1a7.5 6 0 0 1 15 0v1"/></svg>
<input type="text" name="log" id="user" autocomplete="username" enterkeyhint="next" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="100" placeholder="请输入账号" required value="<?= esc_attr($name) ?>">
</div>
<label for="pass">密码</label>
<div class="field">
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 15v2"/></svg>
<input type="password" name="pwd" id="pass" autocomplete="current-password" enterkeyhint="go" maxlength="1024" placeholder="请输入密码" required>
<button type="button" id="toggle" aria-label="显示密码" aria-pressed="false" aria-controls="pass">
<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M2 12S5.4 5 12 5s10 7 10 7-3.4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 3l16 18"/></svg>
</button>
</div>
<?php do_action('login_form'); ?>
<?php if($error!==''): ?><p class="msg" id="notice" role="alert"><?= esc_html($error) ?></p><?php endif ?>
<p id="caps" class="msg" hidden>大写锁定已开启</p>
<button type="submit" class="submit"><span>登录</span>
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
</form>
<p class="internal"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z"/><path d="m8 12 3 3 5-6"/></svg>仅限内部授权人员使用</p>
</div></section>
</main>
<script nonce="<?= $nonce ?>">
const pass=document.getElementById('pass'),toggle=document.getElementById('toggle'),caps=document.getElementById('caps');
function reveal(show){
 pass.type=show?'text':'password';
 toggle.setAttribute('aria-pressed',String(show));
 toggle.setAttribute('aria-label',show?'隐藏密码':'显示密码');
}
document.getElementById('user').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing&&!pass.value){e.preventDefault();pass.focus()}
});
toggle.onclick=()=>reveal(pass.type==='password');
pass.onkeyup=e=>{caps.hidden=!e.getModifierState('CapsLock')};
pass.onblur=()=>caps.hidden=true;
window.addEventListener('pagehide',()=>{pass.value='';reveal(false)});
<?php if($wait>0): ?>
const nameField=document.getElementById('user'),lockedName=nameField.defaultValue.toLowerCase().trim();
const until=Date.now()+<?= (int)$wait ?>*1000,notice=document.getElementById('notice');
const submit=document.querySelector('.submit'),caption=submit.querySelector('span');
notice.setAttribute('aria-live','off');
function count(){
 const secs=Math.max(0,Math.ceil((until-Date.now())/1000));
 const locked=secs>0 && nameField.value.toLowerCase().trim()===lockedName;
 notice.hidden=!locked;
 submit.disabled=locked;caption.textContent=locked?'账号已锁定':'登录';
 if(locked)notice.textContent='连续输错 5 次，账号已锁定。'+String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0')+' 后可重新登录。';
}
nameField.addEventListener('input',count);count();setInterval(count,1000);
<?php endif ?>
</script>
</body></html>
