<?php
namespace Harmat\Finance;
defined('ABSPATH') || exit;
?>
<!doctype html>
<html lang="<?= $ok||$zh?'zh-CN':'hu' ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow,noarchive">
<title><?= $ok||$zh?'财务管理':'Pénzügyek' ?> · Harmat 22</title>
<style>
*{box-sizing:border-box}
:root{color:#143531;background:#f2f6f5;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;--accent:#116858}
body{margin:0}a,button{color:inherit;text-decoration:none;font:inherit;cursor:pointer}
a:hover{text-decoration:underline}button:focus-visible,a:focus-visible{outline:3px solid #e8ab57;outline-offset:3px}
button,.primary{border:0;border-radius:10px;padding:10px 18px;font-weight:600;display:inline-flex;justify-content:center;align-items:center;gap:8px;color:white;background:var(--accent)}
.primary:hover,button:hover{background:#095345;text-decoration:none}
button:disabled{opacity:.6;cursor:progress}svg{display:block;flex:none}
.gate{min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:22px;background:#e8f0ed}
.card{width:min(420px,100%);background:#fff;border-radius:22px;padding:clamp(22px,6vw,40px);box-shadow:0 12px 50px #173a3510}
.brand,.row,header,nav{display:flex;align-items:center;gap:12px}
.brand{font-size:16px;letter-spacing:1.6px;font-weight:650}.row,header{justify-content:space-between}
.card h1{font-size:30px;font-weight:630;line-height:1.3;letter-spacing:-.7px;margin:42px 0 12px}
.card p{color:#506860;margin:0 0 28px}.primary{width:100%;padding:13px;font-size:16px}
.lang,small,.when{font-size:13px;color:#516c66}small{display:block;margin-top:22px}
body.inside{height:100vh;height:100dvh;display:flex;flex-direction:column;background:#fff}
header{padding:10px max(16px,calc((100vw - 1440px)/2));border-bottom:1px solid #dfe7e5;background:#f6faf8}
nav a{font-size:14px;padding:9px 5px}nav button{font-size:14px}
.when{font-variant-numeric:tabular-nums;line-height:1.5}
.when b{display:block;color:#193e37;font-size:15px}
iframe{width:100%;border:0;flex:1;min-height:0}iframe[hidden]{display:none}
#info{font-size:13px;color:#245948;padding:7px 16px;background:#ecf6f2;text-align:center}
@media(max-width:680px){header{padding:7px 12px;gap:5px}.inside .brand{display:none}nav{gap:7px}nav button{padding:10px 12px}.when{font-size:12px}.when b{font-size:14px}}
@media(max-width:365px){nav button{padding:10px 7px;font-size:13px}.when{font-size:11px}}
</style>
<body class="<?= $ok?'inside':'gate' ?>">
<?php function brand(): void { ?>
<div class="brand"><svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#115849"/><path d="M8 26V13l10-6 10 6v13M14 13v13m8-13v13m-8-7h8" stroke="#fef9eb" stroke-width="1.7" fill="none"/></svg>HARMAT 22</div>
<?php }
if (!$ok): ?>
<main class="card">
<div class="row"><?php brand() ?><a class="lang" href="?lang=<?= $zh?'hu':'zh' ?>"><?= $zh?'Magyar':'中文' ?></a></div>
<h1><?= $zh?'财务管理':'Pénzügyek' ?></h1>
<p><?= is_user_logged_in()?($zh?'当前账号无财务查看权限。':'Ezzel a fiókkal a pénzügyek nem érhetők el.'):($zh?'请使用已获授权的网站管理员账号登录。':'Belépés csak az erre jogosult webhely-adminisztrátoroknak.') ?></p>
<?php if (is_user_logged_in()): ?>
<a class="primary" href="<?= esc_url($logout) ?>"><?= $zh?'退出当前账号':'Kijelentkezés' ?></a>
<?php else: ?>
<a class="primary" href="<?= esc_url($login) ?>"><?= $zh?'管理员登录':'Adminisztrátori belépés' ?> <span aria-hidden="true">→</span></a>
<?php endif; ?>
<small><?= $zh?'内部使用 · 只读':'Belső használatra · Csak olvasás' ?></small>
</main>
<?php else: ?>
<header>
<div class="row"><?php brand() ?><div class="when"><b>财务管理 · 只读</b><span id="stamp">正在读取报表…</span></div></div>
<nav><button id="refresh" type="button">刷新报表</button><a id="exit" href="<?= esc_url($logout) ?>">退出</a></nav>
</header>
<div id="info" role="status" hidden></div>
<form method="post" target="review" action="?view=1&amp;tab=dashboard" hidden>
<input name="action" value="report"><input name="version"><input name="ticket" value="<?= esc_attr($ticket) ?>">
</form>
<iframe hidden name="review" title="雨露花园财务管理" sandbox="allow-scripts allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox"></iframe>
<noscript>请启用 JavaScript 后查看。</noscript>
<script nonce="<?= $nonce ?>">
'use strict';
const form=document.forms[0], frame=document.querySelector('iframe'), statusLine=document.getElementById('info');
const refresh=document.getElementById('refresh'),stamp=document.getElementById('stamp');
function note(s){statusLine.textContent=s;statusLine.hidden=!s}
function clearReport(){frame.hidden=true;frame.src='about:blank';form.elements.version.value='';stamp.textContent='已锁定'}
let busy=false;
async function check(manual=false){
 if(busy)return;
 busy=true;refresh.disabled=true;
 try{
  const body=new URLSearchParams({action:'status',ticket:form.elements.ticket.value});
  const r=await fetch('./',{method:'POST',body,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(18000)});
  if(r.status===403){clearReport();location.replace('./');return}
  if(!r.ok)throw Error();
  const v=await r.json();
  if(!v){clearReport();stamp.textContent='尚无可用版本';note('请在财务电脑上运行「同步伙伴云到网站」。');return}
  const dt=new Date(v.time);
  const moment=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(dt);
  stamp.textContent='同步于 '+moment;
  const old=Date.now()-dt>86400000;
  if(form.elements.version.value!==v.sha){
   form.elements.version.value=v.sha;
   frame.hidden=false;form.submit();
   note(old?'报表已超过 24 小时未同步，请从财务电脑更新。':manual?'已载入新的核对版本。':'');
  } else if(manual)note('网站暂无更新。如需重新读取伙伴云，请在财务电脑上双击「同步伙伴云到网站」。');
 }catch(e){if(frame.hidden)stamp.textContent='读取失败';note('无法核对最新版本，请检查网络后重试。')}
 finally{busy=false;refresh.disabled=false}
}
refresh.onclick=()=>check(true);
document.getElementById('exit').addEventListener('click',clearReport);
window.addEventListener('pagehide',clearReport);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
setInterval(()=>{if(!document.hidden)check()},120000);
check();
</script>
<?php endif ?>
</body></html>
