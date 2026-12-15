<?php
namespace Harmat\Finance;
defined('ABSPATH') || exit;
?>
<style>
nav{white-space:nowrap}
#ask{background:#ffdfaa;color:#243f40;box-shadow:inset 0 0 0 1px #fff3}
#ask:hover{background:#ffebc9}
#refresh{background:#ffffff14;border:1px solid #ffffff47;color:#f6fffe}
#refresh:hover{background:#ffffff26}
@media(max-width:500px){
 #refresh span{display:none}#refresh{background:transparent;min-width:40px;border:none;padding:0}
 #refresh svg{display:block;width:18px;height:18px}#exit{padding:4px 7px}
 #ask{padding:5px 10px;gap:5px;min-height:39px}
 nav{gap:2px}.when{font-size:11.5px}
}
@media(max-width:365px){
 header{padding-inline:7px}.when{font-size:10.7px}#exit{padding:4px}#ask{padding:5px 7px}#refresh{min-width:34px}
}
@media(max-width:329px){#ask svg{display:none}.when{max-width:128px}}
#assistant{
 --paper:#fff;--bg:#f4f8fa;--ink:#163247;--muted:#526a79;--line:#dce7eb;--accent:#086858;--tint:#e7f5f0;
 position:fixed;inset:auto;top:calc(68px + env(safe-area-inset-top,0px));
 right:max(14px,env(safe-area-inset-right,0px),calc((100vw - 1440px)/2));
 width:min(418px,96vw);height:min(640px,calc(100vh - 85px));height:min(640px,calc(100dvh - 85px - env(safe-area-inset-top,0px)));
 margin:0;padding:0;max-height:none;max-width:none;overflow:hidden;
 border:1px solid var(--line);border-radius:22px;color:var(--ink);background:var(--bg);box-shadow:0 12px 64px #05253833;
 font-size:15px;line-height:1.55;font-variant-numeric:tabular-nums;
}
#assistant[open]{display:flex;flex-direction:column}
#assistant::backdrop{background:#0b283c45}
#assistant :focus-visible{outline:3px solid #dd992e;outline-offset:-3px}
#assistant button{line-height:1.3}
.fa-head,.fa-bottom{background:var(--paper);padding:14px 16px;flex:none}
.fa-head{display:flex;align-items:center;gap:9px;border-bottom:1px solid var(--line)}
.fa-head strong{font-size:17px}
.fa-head small,#fa-status,.fa-label{display:block;color:var(--muted);font-size:12px}
#assistant .fa-plain{padding:0 8px;min-width:40px;background:none;color:var(--accent);font-size:13px}
#assistant .fa-plain:hover{background:var(--tint)}
#fa-clear{margin-left:auto}
#assistant #fa-close{color:var(--ink)}
.fa-history{padding:16px;flex:1;overflow-y:auto;overscroll-behavior:contain}
.fa-greeting{margin:2px 0 16px}
.fa-greeting b{font-weight:650;font-size:20px;letter-spacing:.3px}
.fa-greeting p{font-size:13px;margin:5px 0;color:var(--muted)}
.fa-choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
#assistant .fa-choices button{background:var(--paper);border:1px solid var(--line);font-size:14px;color:var(--ink);padding:11px 10px;text-align:left;justify-content:space-between;font-weight:550;min-height:50px;border-radius:13px}
#assistant .fa-choices button:after{content:"↗";color:var(--accent);font-weight:bold;flex:none}
#assistant .fa-choices button:hover{border-color:var(--accent);color:var(--accent)}
.fa-q,.fa-a{overflow-wrap:anywhere;white-space:pre-line;margin:14px 0 0;padding:11px 15px;border-radius:17px;width:fit-content;max-width:96%}
.fa-q{margin-left:auto;background:#09675e;color:white;border-bottom-right-radius:4px;max-width:88%}
.fa-a{background:var(--paper);border:1px solid var(--line);border-bottom-left-radius:4px}
.fa-a b{display:block;color:var(--accent);font-size:17px;line-height:1.55;margin-bottom:4px}
.fa-meta{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:0 2px}
.fa-meta small{color:var(--muted);font-size:12px}
#assistant .fa-meta button{padding:0 5px;flex-shrink:0;gap:4px}
#assistant .fa-meta button[aria-pressed=true]{color:#ac511c;background:#fff0df}
.fa-bottom{border-top:1px solid var(--line);padding:10px 14px 14px}
#fa-status{margin:0 2px 8px;line-height:1.5}
#fa-status[data-live]{color:var(--accent);font-weight:650}
.fa-options{display:flex;gap:8px;align-items:center;margin-bottom:8px}
.fa-options #fa-status{flex:1;margin-bottom:0}
#assistant #fa-smart{flex:none;padding:6px 9px;min-height:36px;border-radius:12px;border:1px solid var(--line);font-size:12px;color:var(--muted);background:var(--paper)}
#assistant #fa-smart[aria-pressed=true]{color:var(--accent);background:var(--tint);border-color:var(--accent)}
#fa-smart::before{content:"";width:7px;height:7px;background:currentColor;border-radius:50%}
#fa-compose{display:flex;gap:7px;align-items:center}
#fa-input{font:inherit;font-size:16px;flex:1;min-width:0;height:46px;color:var(--ink);padding:8px 11px;background:var(--bg);border:1px solid var(--line);border-radius:13px}
#fa-input::placeholder{color:var(--muted);font-size:14px}
#fa-talk,#fa-go{min-width:46px;height:46px;padding:8px;border-radius:14px;gap:2px;font-size:14px}
#fa-go{background:#086858;color:white;padding:8px 13px}
#fa-talk{color:var(--accent);background:var(--tint)}
#fa-talk[aria-pressed=true]{background:#92300e;color:white}
#fa-talk[aria-pressed=true] svg,#fa-talk[aria-pressed=false] span{display:none}
#fa-retry{margin:15px 0}
#fa-error{color:var(--muted);padding:12px 0}
#fa-more{border:1px solid var(--line);color:var(--accent);background:var(--paper);font-size:13px}
@media(max-width:600px),(max-height:520px){
 #assistant{top:auto;bottom:0;right:0;width:100%;height:min(675px,92vh);height:min(675px,92dvh);
 border-radius:20px 20px 0 0;padding-bottom:env(safe-area-inset-bottom,0px);background:var(--paper)}
 .fa-history{background:var(--bg);padding:14px max(14px,env(safe-area-inset-left,0px),env(safe-area-inset-right,0px))}
 #assistant[data-keyboard]{top:var(--keyboard-top);bottom:auto;height:var(--keyboard-height);padding-bottom:0}
 #assistant[data-keyboard] .fa-head,#assistant[data-keyboard] .fa-bottom{padding-block:5px}
 #assistant[data-keyboard] .fa-head small{display:none}
 .fa-head,.fa-bottom{padding:10px max(12px,env(safe-area-inset-left,0px),env(safe-area-inset-right,0px))}
}
@media(max-width:360px){#assistant .fa-choices button{font-size:13px;padding:8px;gap:2px}.fa-head{gap:1px}.fa-head small{font-size:11px}}
@media(max-height:520px){.fa-head,.fa-bottom{padding-block:5px}.fa-head small{display:none}.fa-choices{grid-template-columns:repeat(auto-fit,minmax(135px,1fr))}}
@media(prefers-color-scheme:dark){
 #assistant{--paper:#162a37;--bg:#0e202e;--ink:#f1f8fb;--muted:#aec6ce;--line:#314959;--accent:#8de5ce;--tint:#1d443e}
}
</style>
<dialog id="assistant" aria-labelledby="fa-title">
 <div class="fa-head">
  <div><strong id="fa-title">财务助手</strong><small id="fa-date">股东报表 · 只读</small></div>
  <button type="button" class="fa-plain" id="fa-clear">清空</button>
  <button type="button" class="fa-plain" aria-label="关闭财务助手" id="fa-close" autofocus><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
 </div>
 <div class="fa-history" id="fa-scroll" tabindex="0" aria-label="财务问答记录">
  <div id="fa-error" role="status"></div><button hidden id="fa-retry" type="button">重新读取</button>
  <div id="fa-intro" hidden>
   <div class="fa-greeting"><b>想了解哪笔账？</b><p>点下方问题，或按麦克风说话。语音提问后会朗读回答。</p></div>
   <div class="fa-choices" id="fa-topics"></div>
  </div>
  <div id="fa-chat" role="log" aria-live="polite" aria-relevant="additions"></div>
  <button type="button" id="fa-more" hidden>查看常用问题</button>
 </div>
 <div class="fa-bottom">
  <div class="fa-options">
   <button id="fa-smart" type="button" aria-pressed="false" aria-describedby="fa-status" hidden>智能理解</button>
   <div id="fa-status" role="status">只读查询 · 问题不上传，关闭后清空</div>
  </div>
  <form id="fa-compose" autocomplete="off">
   <button id="fa-talk" type="button" aria-pressed="false" aria-label="语音提问" title="语音提问" disabled>
    <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="8.5" y="2" width="7" height="13" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-3 0h6"/></svg><span>取消</span>
   </button>
   <input id="fa-input" aria-label="财务问题" enterkeyhint="send" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="160" placeholder="输入问题，或点麦克风" disabled>
   <button id="fa-go" type="submit" disabled>发送</button>
  </form>
 </div>
</dialog>
<script nonce="<?= $nonce ?>">
(() => {
 'use strict';
 <?php readfile(__DIR__.'/answers.js'); ?>
 <?php readfile(__DIR__.'/intent.js'); ?>
 <?php readfile(__DIR__.'/dialog.js'); ?>
})();
</script>
