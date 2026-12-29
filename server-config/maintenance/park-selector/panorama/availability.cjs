// Keep the immutable showroom inputs, stock feed and picking geometry unchanged.
module.exports = function availability({app, park, replace, read, part, src, parts}) {
 const closed = "const isClosed=u=>u?.status==='reserved'||u?.status==='sold';\n";
 const lighting = require('node:path').join(parts, 'status-light.js');
 let light = replace(read('daylight.js'), 'homes.value=atlas?.texture||null;',
     'homes.value=atlas?.texture||null;refreshClosed(atlas,building);');
 light = replace(light,'{homes,homeOrigin,activeHome,outlook}', '{homes,homeOrigin,activeHome,outlook,closedHomes,showClosed}');
 light = replace(light, 'uniform sampler2D outlook;', 'uniform sampler2D outlook;uniform float closedHomes[32];uniform float showClosed;');
 light = replace(light,'if(activeHome.x+activeHome.y>0.0){','if(activeHome.x+activeHome.y+showClosed>0.0){');
 light = replace(light,'if(chosen||(id>0. && id==activeHome.y)){',
    `if(id>0. && id<32. && closedHomes[int(clamp(id,0.,31.))]>.5){
           bool hovered=id==activeHome.y;
           vec3 red=vec3(.76,.024,.027)*(.45+outgoingLight*1.14);
           outgoingLight=mix(outgoingLight,red,chosen?.92:hovered?.83:.63);
         }else if(chosen||(id>0. && id==activeHome.y)){`);
 park = replace(park,"from './daylight.js'",'from '+JSON.stringify(lighting));
 park = replace(park,"if($('identity'))$('identity').textContent=hot?.code||selected?.code||'';",
    `if($('identity')){
      const unit=hot||selected;
      $('identity').textContent=unit?.code||'';
      $('identity').classList.toggle('closed',isClosed(unit));
    }`);

 // Retain a selected apartment's red fill; distinguish it with an outline.
 let selection = replace(src('selection.js'),"return u===chosen?'picked':!valid(u)?'ghost':u.status==='current'?'open':u.status==='unknown'?'pending':'closed';",
    `if(u!==chosen&&!valid(u))return 'ghost';
    if(isClosed(u))return u===chosen?'closed picked':'closed';
    return u.status!=='current'?'pending':u===chosen?'picked':'open';`);
 selection = replace(selection, "u===selected?'picked':heat?color(u,selected,valid):'invisible'",
    "u===selected||heat||isClosed(u)?color(u,selected,valid):'invisible'");
 selection = replace(selection,'action(el,u,fn){','action(el,u,fn,status){');
 selection = replace(selection, 'el.dataset.unit=u.code;bind(el,u.code,()=>fn(u))',
    "el.dataset.unit=u.code;bind(el,u.code+' · '+status(u),()=>fn(u))");
 selection = replace(selection,'action(el,u,select);','action(el,u,select,common.status);');
 selection = replace(selection,'action(g,u,choose);','action(g,u,choose,common.status);');
 app = replace(app,'const common={label:commonLabel(),show:showCommon};','const common={label:commonLabel(),show:showCommon,status};');
 app = replace(app,"const box=node('article','unit'),","const box=node('article',isClosed(u)?'unit closed':'unit'),");
 app = replace(app, "else if(plans||mode==='photo'&&heat){", "else if(plans||mode==='photo'||mode==='model'&&activeBlock()){");
 app = replace(app,"$('legend').append(node('span','open',t('在售','Elérhető')),node('span','closed',t('非在售','Nem elérhető')));",
    `const colored=plans||mode==='photo'&&heat;
     if(colored)$('legend').append(node('span','open',t('在售','Elérhető')));
     $('legend').append(node('span','closed',t('已预订 / 已售','Foglalt / Eladva')));`);
 app = replace(app,"if(units.some(u=>u.status==='unknown'))$('legend')","if(colored&&list(code).some(u=>u.status==='unknown'))$('legend')");
 app = replace(app,"if(selected)$('legend').append(node('span','picked'", "if(selected&&selling(selected)&&mode!=='model')$('legend').append(node('span','picked'");
 return {app:closed+app, park:closed+park, modules:{selection:closed+selection, 'status-light':closed+part('status-light.js')+'\n'+light}};
};
