// Short landscape screens retain the existing side panel instead of covering the facade.
const shortScreen=matchMedia('(max-width:840px) and (max-height:515px)');
shortScreen.addEventListener('change',()=>{if(mode==='model')render()});
let railOpen=false;
const toolsForBlock=node('div','quick-rail'),snippet=node('section','quick-unit');
snippet.setAttribute('aria-live','polite');
$('stage').append(toolsForBlock,snippet);
function quickView(){
 const activeView=!shortScreen.matches&&activeBlock()&&mode==='model';
 if(!activeView)railOpen=false;
 document.body.classList.toggle('quick-model',activeView);
 document.body.classList.toggle('with-rail',activeView&&railOpen);
 toolsForBlock.replaceChildren();snippet.replaceChildren();
 if(!activeView)return;
 function openRail(seeList=false){
   if(expanded)expand();
   railOpen=!railOpen;
   if(seeList)selected=null;
   render();
 }
 if(!railOpen){
  const blocks=node('div','blockSelect');
  for(const b of active)blocks.append(item(button(b,null,()=>change(b),true),code===b));
  toolsForBlock.append(blocks);
 }
 const toggle=button(railOpen?t('收起面板','Panel bezárása'):t('房源列表','Lakáslista'),railOpen?X:List,()=>openRail(!railOpen),!railOpen,'quick-toggle');
 toggle.setAttribute('aria-expanded',String(railOpen));
 toolsForBlock.append(toggle);
 if(!selected||railOpen)return;
 const u=selected,plan=button(t('放大户型图','Alaprajz nagyítása'),ZoomIn,()=>dialog('plan'),false,'quick-thumb');
 plan.prepend(asset(u.code));
 const info=button(t('房源详情','Lakás részletei'),null,()=>openRail(),false,'quick-info');
 const summary=unitSummary(u);
 const [title,spec,action,...extra]=Array.from(summary.children);
 title.append(icon(ChevronRight));
 info.append(title,spec);
 const more=addButton(u),close=button(t('取消选中','Kijelölés törlése'),X,()=>{selected=null;render()},false,'quick-close');
 snippet.append(plan,info,action,more,close);
 if(extra.length){
   const terms=node('div','quick-terms');terms.append(...extra);snippet.append(terms);
 }
}
