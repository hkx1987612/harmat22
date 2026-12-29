import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {createElement,Sun,Moon,Play,Pause,RotateCcw,Languages,Maximize2,Minimize2,Columns2,ArrowUpRight} from 'lucide';
import {parkMaterial,paving,windowViews,facade,courtyard,setView} from './daylight.js';
const $=id=>document.getElementById(id);
const V=T.Vector3,lerp=T.MathUtils.lerp;
const bar=$('progress'),end=Number(bar.max),host=$('world');
const offline=window.harmatOffline;
const params=new URLSearchParams(offline?.query??location.search);
const modes=[
 ['park','园区全景','Madártávlat',0],
 ['gate','一期入口','I. ütem · Bejárat',5.75],
 ['garden','一期乐园','I. játszótér',14.75],
 ['bview','二期乐园','II. játszótér',34],
 ['cview','三期乐园','III. játszótér',47],
 ['face','A1 外立面','A1 homlokzata',22],
 ['house','沿街房屋','Utcai ház',null],
 ['bird','高空俯瞰','Légi nézet',end],['walk','庭院环视','Udvar · 360°',null]
];
let hu=offline?offline.hu:location.hash==='#hu',time=0,mode=0,ready=false,playing=false,manual=false;
let renderer,orbit,scene,eye,queued=0,last=0,light,night=true;
const t=(a,b)=>hu?b:a;
const widthMix=()=>T.MathUtils.clamp((1.28-host.clientWidth/host.clientHeight)/.82,0,1);
const title=(el,text,icon,visible=false,tail=false)=>{
 el.title=text;el.setAttribute('aria-label',text);
 el.replaceChildren(createElement(icon));
 if(visible){const label=document.createElement('span');label.textContent=text;tail?el.prepend(label):el.append(label)}
};
function playLabel(){
 const replay=time>=end||manual;
 title($('play'),playing?t('暂停','Szünet'):replay?t('重新播放','Újrajátszás'):t('播放','Lejátszás'),playing?Pause:replay?RotateCcw:Play);
}
function label(){
 document.querySelectorAll('nav button').forEach((b,k)=>b.setAttribute('aria-pressed',String(mode===k)));
 $('caption').textContent=mode===8?t('庭院 360° · 建筑与照明为效果示意。','Udvar · 360° · Az épületek és a világítás illusztrációk.'):mode===6?t('沿街房屋按原沙盘定位。屋面、门窗和绿化为示意。','Az utcai ház helye az eredeti makettet követi. A tető, a nyílászárók és a növényzet szemléltető jellegűek.'):mode===7?
 t('园区俯瞰 · 建筑与园林为效果示意。','A lakópark madártávlatból. Az épületek és a kert látványtervek.'):mode===3||mode===4?
 t('二、三期游具参照一期布置，仅为规划示意。','A II. és a III. ütem játszóeszközei az I. ütem mintáját követik, elhelyezésük tájékoztató jellegű.'):
 t('入口标识、花境与饰面为设计示意。','A felirat, a növényzet és a burkolatok látványtervek.');
 $('homes').href='./index.html'+(mode===5?'?building=A1':mode===1||mode===2?'?phase=1':'')+(hu?'#hu':'#zh');
 $('comparison').href='./index.html'+(hu?'#hu':'#zh');
 if(offline)for(const button of [$('homes'),$('comparison')]){
   button.onclick=e=>{e.preventDefault();stop();offline.open('picker',hu,button.search)};
 }
 playLabel();
}
function lighting(){
   if(light)light(night?1:0);
   title($('lighting'),night?t('日景','Nappal'):t('夜景','Este'),night?Sun:Moon,true);
   $('lighting').hidden=!ready;
 }
 $('lighting').onclick=()=>{night=!night;lighting();label();draw()};
 function renderUI(){
   lighting();
 document.documentElement.lang=hu?'hu':'zh-Hans';
 document.title='Harmat Lakópark | '+t('漫游园区','Séta a lakóparkban');
 title($('homes'),t('逐户选房','Lakásválasztó'),ArrowUpRight,true,true);
 title($('comparison'),t('总平面','Helyszínrajz'),Columns2,true);
 title($('lang'),t('Magyar','中文'),Languages,true);
 if(!$('begin').hidden)$('begin').textContent=t('进入三维导览','3D séta indítása');
 title($('expand'),document.fullscreenElement?t('退出全屏','Kilépés a teljes képernyőből'):t('全屏','Teljes képernyő'),document.fullscreenElement?Minimize2:Maximize2);
 $('expand').hidden=!document.fullscreenEnabled;
 bar.setAttribute('aria-label',t('漫游进度','A séta idővonala'));
 document.querySelector('nav').replaceChildren(...modes.map(([,cn,mag],k)=>{
   const b=document.createElement('button');b.textContent=t(cn,mag);b.onclick=()=>stopAt(k);b.disabled=!ready;return b
 }));
 $('play').disabled=bar.disabled=!ready;
 label();
}
$('lang').onclick=()=>{hu=!hu;if(!offline)history.replaceState(null,'',hu?'#hu':'#zh');renderUI()};
$('expand').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()};
document.addEventListener('fullscreenchange',renderUI);
renderUI();
// [seconds, camera xyz, focus xyz, vertical field of view, portrait height offset,
// portrait setback, portrait field of view]. Tangents are monotonic: never cut through the gate.
const keys=[
 [0,4,426,-388, -28,2,-43,21, 64,-65,46],
 [1.4,-12,235,-268, -32,2,-57,29, 47,-50,60],
 [3.2,-43,64,-157, -45,3,-87,42, 15,-6,69],
 [4.5,-53.3,17,-129.3, -48,3,-110,47, 4,-.8,66],
 [5.75,-53.3,5.25,-128.85, -47.36,2.05,-116.1,49, 1,-3.45,78],
 [6.8,-51.8,4.35,-127.6, -47.62,2.4,-115.7,49, 1,-3.1,77],
 [8.2,-50.18,4.9,-121.4, -50.2,3.2,-104,46, 1,-1.7,66],
 [9.5,-50.28,5.25,-113.1, -50.22,2.7,-94,50, 1,0,66],
 [10.6,-50.25,5.26,-104, -49.87,2.3,-86,51, 1,0,66],
 [12,-49.1,7.1,-92.6, -48.7,1.8,-78.5,50, 2.8,0,66],
 [13.6,-46.1,11.65,-82, -47.5,.9,-73.6,51, 8.6,0,70],
 [14.75,-40.3,13.2,-76.3, -47.11,.38,-72.55,53, 10.1,0,73],
 [16.4,-44.95,14,-73.9, -47.11,.62,-72.85,53, 9.5,0,72],
 [18.1,-46.8,14.4,-65, -48.7,1.65,-74,50, 7,0,69],
 [20.1,-47.6,19.4,-61.3, -60,3.9,-87.8,49, 7.8,0,66],
 [22,-49,24.3,-61, -73.3,7.2,-96.8,47, 11,10,81],
 // Climb clear of the roofs before crossing to the two planned courtyards.
 [24.7,-72,43,-50, -67,5,-91,49, 18,9,74],
 [27.4,-59,68,-45, -19,2,-84,53, 24,8,74],
 [30,4,50,-55, 39,1,-76,49, 18,5,72],
 [32.6,39,19.5,-62, 50.645,.65,-72.513,48, 12,1,72],
 [34,44.645,13.3,-63.413, 50.645,.65,-72.513,48, 10,0,72],
 [36.2,54.2,15,-62.2, 50.645,.65,-72.513,49, 10,0,72],
 [39,68,57,-38, 40,2,-67,51, 24,6,74],
 [41.6,14,81,12, -38,2,-7,54, 31,13,75],
 [44.3,-60,46,36, -86,1,18,51, 18,5,73],
 [47,-82.683,13.3,27.273, -87.683,.65,18.173,48, 10,0,72],
 [49,-91,15,28, -87.683,.65,18.173,48, 10,0,72],
 [51.8,-116,52,15, -79,1,1,51, 19,5,73],
 [55,-125,93,-65, -44,2,-46,55, 39,-7,77],
 [58,-100,97,-139, -48,2,-68,58, 59,-30,80],
 [end,-91.8,91.06,-154.87, -50.77,2,-76.05,61, 66,-42,81]
];
function travel(t){
 const b=keys.findIndex(k=>k[0]>t);
 if(b<0)return keys.at(-1);
 const first=keys[b-1],next=keys[b],dt=next[0]-first[0],p=(t-first[0])/dt;
 return first.map((a,j)=>{
   const slope=(l,r)=>(keys[r][j]-keys[l][j])/(keys[r][0]-keys[l][0]);
   const tangent=i=>{
     if(!i||i===keys.length-1)return 0;
     const l=slope(i-1,i),r=slope(i,i+1);
     return l*r>0?2*l*r/(l+r):0;
   };
   return lerp(a,next[j],p*p*(3-2*p))+dt*p*(1-p)*((1-p)*tangent(b-1)-p*tangent(b));
 });
}
function alt(k){
 if(k===8)return [0,-50.05,2.4,-92.7,-50.05,2.42,-92.40,72,0,0,90];
 return [0,-41,24,16,-56,2,49,39,13,-6,69];
}
function draw(){if(ready)renderer.render(scene,eye)}
function orient(){
 if(!ready)return;
 const [,x,y,z,tx,ty,tz,fov,up,back,phone]=modes[mode][3]===null?alt(mode):travel(time);
 const m=widthMix();
 eye.position.set(x,y+up*m,z+back*m);
 scene.fog.density=.00098*T.MathUtils.clamp(169/eye.position.y,.37,1);
 eye.fov=lerp(fov,phone,m);eye.updateProjectionMatrix();
 const sign=mode===1?Math.max(0,1-Math.abs(time-6)/1.9):0;
 orbit.target.set(tx+m*sign*1.12,ty,tz);
 const wide=mode===8?0:mode===6?1:Math.max(1-T.MathUtils.smoothstep(time,0,2.4),T.MathUtils.smoothstep(time,19.5,22));
 if(eye.aspect<.48&&wide>0)eye.position.sub(orbit.target).multiplyScalar(lerp(1,Math.min(1.34,.48/eye.aspect),wide)).add(orbit.target);
 eye.lookAt(orbit.target);
 setView(orbit.target,false);
 const dist=eye.position.distanceTo(orbit.target);
 orbit.minDistance=dist*.50;orbit.maxDistance=dist*1.25;
 orbit.maxPolarAngle=mode===0?1.06:mode===1?1.54:mode===5?1.10:1.04;
 if(mode===8){
  orbit.minDistance=orbit.maxDistance=dist;
  orbit.minPolarAngle=.22;orbit.maxPolarAngle=Math.PI-.32;
  orbit.rotateSpeed=.48;
 }else{orbit.minPolarAngle=.001;orbit.rotateSpeed=1}
 orbit.enabled=!playing;
 draw();
}
function timeline(){
 bar.value=time;
 bar.style.setProperty('--fill',100*time/end+'%');
 document.querySelector('time').textContent=Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0');
}
function seek(at){
 manual=false;time=T.MathUtils.clamp(at,0,end);
 const next=time<3.7?0:time<11.95?1:time<18.6?2:time<27?5:time<41?3:time<52?4:7;
 if(next!==mode){mode=next;label()}
 timeline();orient();
}
function stop(){
 playing=false;last=0;cancelAnimationFrame(queued);
 if(orbit)orbit.enabled=true;
 playLabel();
}
function run(now){
 if(!playing)return;
 const step=last?(now-last)/1000:0;
 last=now;seek(time+step);
 if(time>=end){stop();return}
 queued=requestAnimationFrame(run);
}
function start(){
 if(!ready)return;
 if(manual||modes[mode][3]===null||time>=end)seek(0);
 playing=true;last=0;orbit.enabled=false;
 playLabel();queued=requestAnimationFrame(run);
}
function stopAt(k){
 if(!ready)return;
 stop();manual=false;mode=k;
 time=modes[k][3]??0;
 timeline();label();orient();
 const tab=document.querySelector('nav [aria-pressed=true]');
 if(tab)tab.parentElement.scrollLeft=tab.offsetLeft-(tab.parentElement.clientWidth-tab.offsetWidth)/2;
}
bar.oninput=()=>{stop();seek(+bar.value);playLabel()};
$('play').onclick=()=>playing?stop():start();
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
function fit(){
 if(!ready||!host.clientWidth||!host.clientHeight)return;
 eye.aspect=host.clientWidth/host.clientHeight;
 const d=Math.min(devicePixelRatio,1.55,Math.sqrt(2350000/(host.clientWidth*host.clientHeight)));
 renderer.setPixelRatio(d);renderer.setSize(host.clientWidth,host.clientHeight,false);
 if(manual){eye.updateProjectionMatrix();draw()}else orient();
}
async function boot(){
 if(!offline)window.tour={paving:'paving.webp',reflections:Object.fromEntries(['A1','A2','A3','A4'].map(id=>[id,id+'.webp']))};
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
 host.append(renderer.domElement);
 scene=new T.Scene();scene.background=new T.Color('#d7e9f4');
 scene.fog=new T.FogExp2(0xe4ebe7,.00108);
 eye=new T.PerspectiveCamera(42,1,.21,1600);
 const sun=new T.DirectionalLight('#ffefd6',2.45);
 sun.target.position.set(-49,0,-94);
 sun.position.copy(sun.target.position).add(new V(-52,50,21));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 sun.castShadow=true;sun.shadow.mapSize.setScalar(innerWidth<=760?1024:2048);
 Object.assign(sun.shadow.camera,{left:-43,right:43,top:43,bottom:-43,near:.5,far:170});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.021;sun.shadow.bias=-.00015;sun.shadow.radius=2;
 scene.add(sun,sun.target,new T.HemisphereLight('#e2efff','#e3d4ba',1.81));
 const meter=$('waiting').querySelector('progress'),received=[0,0];
 const mesh=async(key,i)=>{
   if(offline)return loader.parseAsync(await offline.asset(key),'');
   const fetchAsset=window.parent!==window&&window.parent.location.origin===location.origin&&window.parent.h22Model||window.getAsset;
   const bytes=await fetchAsset(key,k=>{received[i]=k;meter.value=.57*received[0]+.34*received[1]});
   // GLTFLoader checks instanceof against this frame, not the parent holding the shared model.
   return loader.parseAsync(bytes instanceof ArrayBuffer?bytes:new Uint8Array(bytes).slice().buffer,'');
 };
 const [{scene:park},{scene:detail}]=await Promise.all([mesh('park',0),mesh('detailed',1),paving(),windowViews()]);
 meter.value=.94;
 const env=courtyard();
 for(const child of park.children)if(/^A[1-4]$/.test(child.name))child.visible=false;
 park.traverse(o=>{
   if(!o.isMesh)return;
   parkMaterial(o);
   const name=o.material.name;
   o.receiveShadow=!['Canopy','Root_Shade'].includes(name);
   o.castShadow=['Iron_and_stone','Entry_Mark','Borders','Courtyard_Play'].includes(name);
   if(name==='Root_Shade')o.renderOrder=-2;
 });
 for(const b of detail.children){
   if(!/^A[1-4]$/.test(b.name))continue;
   b.traverse(o=>{
     if(!o.isMesh)return;
     o.material=o.material.clone();
     o.material.userData.courtCode=b.name;
     o.material.userData.courtOrigin=[b.position.x,b.position.z];
     facade(o,env);
   });
 }
 scene.add(park,detail);light=evening(scene,sun);light(night?1:0);
 renderer.shadowMap.needsUpdate=true;
 orbit=new OrbitControls(eye,renderer.domElement);
 orbit.enablePan=false;orbit.zoomSpeed=.62;
 orbit.addEventListener('change',()=>{if(!playing){manual=true;playLabel();draw()}});
 renderer.domElement.addEventListener('pointerdown',()=>{if(playing)stop()},true);
 new ResizeObserver(fit).observe(host);
 ready=true;
 const selected=modes.findIndex(v=>v[0]===params.get('view'));
 stopAt(Math.max(0,selected));fit();renderUI();
 $('waiting').hidden=true;
 if(selected<0&&!params.has('pause')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)start();
}
function begin(){
 $('begin').hidden=true;
 $('waiting').querySelector('progress').hidden=false;
 boot().catch(e=>{
 console.error(e);
 $('waiting').querySelector('strong').textContent=t('三维导览暂不可用','A 3D séta nem érhető el.');
 $('begin').textContent=t('继续选房','Lakásválasztó');
 $('begin').hidden=false;
 $('begin').onclick=()=>$('homes').click();
 $('waiting').querySelector('progress').hidden=true;
});
}
const slow=!offline&&(navigator.connection?.saveData||['slow-2g','2g'].includes(navigator.connection?.effectiveType));
if(slow||matchMedia('(prefers-reduced-motion: reduce)').matches&&!params.has('view')&&!params.has('pause')){
 $('waiting').querySelector('progress').hidden=true;
 $('begin').hidden=false;
 $('begin').textContent=t('进入三维导览','3D séta indítása');
 $('begin').onclick=begin;
}else begin();
