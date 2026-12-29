// Keep the same native selects mounted across stock refreshes and view changes.
const picker=$('parkSearch');
function field(id,symbol,handle){
 const wrap=node('label','park-field'),text=node('span'),sel=node('select');
 sel.id=id;text.id=id+'Title';sel.setAttribute('aria-labelledby',text.id);
 sel.onchange=()=>{handle(Number(sel.value));available=false;render()};
 wrap.append(icon(symbol),text,sel,icon(ChevronDown));picker.append(wrap);
 return {text,sel};
}
const capField=field('parkBudget',Banknote,v=>budget=v);
const roomsField=field('parkRooms',DoorOpen,v=>rooms=v);
const clearPark=button('',RotateCcw,()=>{resetFilter();render();capField.sel.focus()});
picker.append(clearPark);
const viewMatches=button('',null,()=>showHomes(true),true,'park-results');
viewMatches.setAttribute('aria-live','polite');
$('pick').after(viewMatches);
let parkCounts=null;
function setParkField({text,sel},title,options,value){
 if(sel.lang!==document.documentElement.lang){
  sel.lang=document.documentElement.lang;
  text.textContent=title;
  sel.replaceChildren(...options.map(([price,name])=>new Option(name,price)));
 }
 sel.value=String(value);
 sel.parentNode.classList.toggle('restricted',!!value);
}
// A small plan of the courtyard replaces the four nearly identical photos.
function locateBlock(el,k){
 if(el.querySelector('.block-locator'))return;
 const map=node('i','block-locator');
 map.setAttribute('aria-hidden','true');
 for(const id of ['A4','A3','A2','A1'])map.append(node('i',k===id?'here':''));
 el.prepend(map);
 el.classList.add('located');
}
function tallyMarker(el,k){
 if(el.dataset.direct)locateBlock(el,k);
 const n=parkCounts?.[k];
 let title=apartment(k);
 if(n==null){
  delete el.dataset.matches;
 }else{
  el.dataset.matches=String(n);
  title+=' · '+(n==='?'?t('待核实','Ellenőrzés alatt'):t(n+' 套符合条件',n+' találat'));
 }
 el.setAttribute('aria-label',title);
 el.title=title;
}
function updateSearch(){
 const shown=extra.open&&extra.querySelector('.saved-list');
 if(shown&&shown.lang!==document.documentElement.lang)showHomes(shown.dataset.filtered==='true');
 document.body.classList.toggle('has-near',isClosed(selected));
 document.body.classList.toggle('focus-home',!!selected);
 const overview=mode==='map'&&!drawer&&!failure,activeSearch=!!(rooms||budget);
 parkCounts=null;
 if(!code&&activeSearch){
  parkCounts={};
  for(const key of active){
   const rows=list(key),n=rows.filter(valid).length;
   parkCounts[key]=n||(!checkedAt||rows.some(u=>u.status==='unknown')?'?':0);
  }
 }
 if(overview){
  setParkField(capField,t('含税总价上限','Bruttó árhatár'),
   [[0,t('不限预算','Bármennyi')],...ceilings.map(m=>[m*1e6,t(m*100+' 万福林',m+' millió Ft')])],budget);
  setParkField(roomsField,t('房间数（含客厅）','Szobák nappalival'),
   [[0,t('不限房间数','Mindegy')],...[1,2,3,4,5].map(n=>[n,count(n)])],rooms);
  clearPark.title=t('重置筛选','Szűrők törlése');
  clearPark.setAttribute('aria-label',clearPark.title);
  clearPark.disabled=!isFiltering();
  const total=activeSearch?units.filter(valid).length:0;
  const uncertain=!checkedAt||units.some(u=>u.status==='unknown');
  const message=total?t('查看 '+total+' 套',total+' találat'):uncertain?
    t(checkedAt===null?'正在核实':'待核实',checkedAt===null?'Betöltés…':'Ellenőrzés alatt'):
    t('暂无匹配','Nincs találat');
  viewMatches.replaceChildren(message);
  if(total)viewMatches.append(icon(ChevronRight));
  viewMatches.setAttribute('aria-label',message);viewMatches.title=message;
  viewMatches.disabled=!total;
  $('dock').classList.toggle('matched',activeSearch);
 }
 for(const el of document.querySelectorAll('#marks .live,#earlyMarks .live,#directBlocks [data-direct]')){
  tallyMarker(el,el.dataset.block||el.dataset.building||el.dataset.direct);
 }
 for(const path of document.querySelectorAll('.h22-image path[data-building^="A"]')){
  path.classList.toggle('park-hit',Number(parkCounts?.[path.dataset.building])>0);
 }
}
function nearHomes(u){
 const matches=alternatives(u,units,rooms,budget);
 const group=node('section','near-homes');
 const title=rooms||budget?t('符合条件的在售房源','Szűrt találatok'):t('相似在售房源','Hasonló elérhető lakások');
 group.setAttribute('aria-label',title);
 group.append(node('h3','',title));
 for(const home of matches){
  const price=home.price?money(home.price):onRequest();
  const spec=count(home.room)+' · '+area(home.area);
  const title=home.code+' · '+spec+' · '+price;
  const pick=button(title,null,()=>{
   if(!matchesSale(home,rooms,budget))return render();
   if(home.b!==code||mode==='stack'||mode==='plan')mode=failure?'photo':'model';
   choose(home);
  },false,'near-home');
  pick.dataset.suggest=home.code;
  const first=node('span');
  first.append(node('b','',home.code),icon(ChevronRight));
  pick.append(first,node('small','',spec),node('strong','',price));
  group.append(pick);
 }
 if(matches.length<2){
  const blocked=units.some(k=>k.status==='unknown');
  const rest=node('div','near-rest');
  if(blocked)rest.append(node('span','',t('部分房源待核实','Ellenőrzés alatt')));
  else if(!matches.length)rest.append(node('span','',t('暂无匹配房源','Nincs találat')));
  if(rooms||budget)rest.append(button(t('清除筛选','Szűrők törlése'),RotateCcw,()=>{resetFilter();render()},true));
  if(rest.childElementCount)group.append(rest);
 }
 return group;
}
