module.exports=({view,replace,option})=>{
  view.app=replace(view.app,'import {createElement,Map','import {List,createElement,Map');
  view.app=replace(view.app,'function render(){',option('fixed/bottom.js')+'\nfunction render(){');
  view.app=replace(view.app,"header();stage();for(const id", "header();quickView();stage();for(const id");
  view.app=replace(view.app,'selected=u;level=u.level;', 'railOpen=false;selected=u;level=u.level;');
  view.app=replace(view.app,"if(!code&&!drawer)overview();","if(document.body.classList.contains('quick-model')&&!railOpen)return;\n if(!code&&!drawer)overview();");
  view.park=replace(view.park,'const unit=framed?Math.max','const fitBottom=framed&&document.body.classList.contains("quick-model")&&!document.body.classList.contains("with-rail")?(compact?190:149):below;\n  const unit=framed?Math.max');
  view.park=replace(view.park,'h-above-below','h-above-fitBottom');
  view.park=replace(view.park,'(below-above)/2','(fitBottom-above)/2');
};
