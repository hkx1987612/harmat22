// Apply after the terrace pass; the old release stays reproducible.
module.exports=({view,fast,option,replace})=>{
 let light=fast['status-light'];
 const sub=(a,b)=>{light=replace(light,a,b)};
 const park=(a,b)=>{view.park=replace(view.park,a,b)};
 const read=name=>option('atelier/'+name+'.glsl');

 // The detail promise is already keyed by block. Don't make its first paint
 // wait for three unrelated panoramas or convolve a second synthetic sky.
 park(' let glass,court;',require('./materials.cjs').toString()+'\n loader.register(atelierMaterials);');
 park(/   if\(!glass\)glass=windowViews\(\)[^\n]*\n   const \[g\]=await Promise.all\(\[load\('fine'\+code\),glass\]\);/,
   "   const [g,reflection]=await Promise.all([load('fine'+code),windowViews(code)]);");
 park('   if(!court)court=courtyard();','   if(reflection)renderer.initTexture(reflection);');
 park('    facade(o,court);','    facade(o,null);');
 // Keep the full-size WebKit drawing buffer and the still profile. Reduce
 // only the active viewport; gesture end already restores it in one render.
 park('touchKit?1.5:1.22','touchKit?1.32:1.22');
 park('touchKit?535000:390000','touchKit?425000:390000');
 park('function givePriority(){\n quietUntil=performance.now()+145;',`function givePriority(event){
 const choosing=event.target?.closest?.('[data-block]');
 quietUntil=performance.now()+(choosing&&!activeGesture&&!dragging?36:145);`);
 sub(/export async function windowViews\(\)[\s\S]*?\n\}/,`export async function windowViews(code){
 if(views.has(code))return views.get(code);
 const url=window.tour.reflections[code];
 if(!url)return null;
 try{
  const image=await new T.TextureLoader().loadAsync(url);
  image.colorSpace=T.SRGBColorSpace;image.wrapS=T.RepeatWrapping;
  views.set(code,image);
  return image;
 }catch{
  // Glazing can use sky and reveal shading without a reflection photograph.
  return null;
 }
}`);

 sub('export function parkMaterial(o){',require('./orient-deck.cjs').toString()+'\nexport function parkMaterial(o){\n orientDeck(o);');
 const deck=option('lens/terrace.glsl');
 const material=replace(deck,' // Match only the two roof housings',read('roof')+'\n // Match only the two roof housings');
 // Match the direction baked by grove/bake-garden.js for both roof heights.
 sub(JSON.stringify(deck),JSON.stringify(material.replaceAll('vec2(1.05,-.66)','vec2(1.05,.55)')));
 sub('float amount=.06+.48*smoothstep(.35,.91,variation);','float amount=.09+.55*smoothstep(.28,.92,variation);');
 sub('float skyOcclusion=1.-.35*smoothstep(.67,.99,pane.y);',`
 float skyOcclusion=(1.-.43*smoothstep(.59,.99,pane.y))*(.72+.28*revealShade);
 skyOcclusion*=.89+.10*variation+.10*elevation;
 `);
 sub('vec3 viewGlass=room*(1.-fresnel)*1.06+(1.07*reflection+reflectedSky)*skyOcclusion;',
     'vec3 viewGlass=room*(1.-fresnel)*1.19+((.94+.23*fresnel)*reflection+reflectedSky)*skyOcclusion;');
 sub('stone*=1.-.119*underside-.19*toeShade;','stone*=1.-.21*underside-.25*toeShade;');
 sub('float reveal=1.-smoothstep(.0,.09,abs(seam-.09));',`
     float reveal=1.-smoothstep(.0,.09,abs(seam-.09));
     float soffit=smoothstep(2.44,3.10,seam)*(1.-smoothstep(14.98,15.77,sitePoint.y));
     diffuseColor.rgb*=vec3(1.)-soffit*vec3(.23,.20,.16);
 `);
 sub('outgoingLight+=vec3(.03,.032,.034)*rail;',`
     outgoingLight+=vec3(.034,.042,.05)*(.44+.92*rail+.48*upward);
 `);

 // Recover the existing ground atlas's sun pass without another texture fetch.
 sub('diffuseColor.rgb*=1.-vec3(.46,.395,.32)*occlusion;',`
     float shelter=smoothstep(.15,.83,soil.g)*(1.-access);
     diffuseColor.rgb*=1.-vec3(.45,.39,.32)*occlusion;
     diffuseColor.rgb*=1.-vec3(.255,.207,.145)*shelter;
 `);
 sub('float relief=1.025+.19*turfPatch+.22*sweep+closeGrass*(.30*tuft2+.16*grain);',`
 float relief=1.04+.23*turfPatch+.215*sweep+closeGrass*(.32*tuft2+.21*grain);
 relief*=1.-.18*smoothstep(.09,.46,soil.b)*(1.-smoothstep(.39,.89,soil.b));
 `);
 sub('float transmission=.37;',`
 float transmission=.25+.23*sunEdge;
 float shadePocket=(1.-outer)*(.58-.39*rough-.41*grouped);
 diffuseColor.rgb*=mix(vec3(.91,.967,1.02),vec3(1.12,1.07,.973),sunEdge);
 diffuseColor.rgb*=1.04-.27*shadePocket+micro*(.19*glints+.073*gapLight);
 `);
 sub('normalize(vec3(-.72,.88,.36))','normalize(vec3(-.72,.88,-.37))');
 sub('float tip=smoothstep(.02,.58,sitePoint.y);','float tip=smoothstep(.04,.65,sitePoint.y);');
 sub('const source=streets?', "const source=key==='play'?'transformed':streets?");
 sub("  case 'Iron_and_stone':", "  case 'Courtyard_Play':\n   m.roughness=.91;layer(m,'play',"+JSON.stringify(read('play'))+");break;\n  case 'Iron_and_stone':");
 sub("layer(m,'walk','');",`layer(m,'walk',\`
    float footprint=length(fwidth(sitePoint.xz));
    float aggregate=(noiseAt(floor(sitePoint.xz*28.))-.5)*(1.-smoothstep(.023,.107,footprint));
    float road=1.-smoothstep(.21,.32,vColor.r);
    diffuseColor.rgb*=1.+(.085+.12*road)*aggregate+.043*(meadow(sitePoint.xz*.97)-.5);
   \`);`);
 sub('diffuseColor.rgb*=mix(.69,1.05,toe)*(.963+.07*grain);',`
     float pixel=max(.001,length(fwidth(sitePoint)));
     float metal=1.-smoothstep(.057,.12,vColor.r);
     float close=1.-smoothstep(.06,.18,pixel);
     float seam=abs(fract(sitePoint.y*5.5+.5)-.5);
     float mortar=1.-smoothstep(.016,.039+pixel*2.,seam);
     float sill=smoothstep(1.28,1.85,sitePoint.y);
     diffuseColor.rgb*=mix(.56,1.045,toe)*(.955+.086*grain-.163*close*mortar*(1.-metal));
     diffuseColor.rgb+=vec3(.008,.010,.013)*metal*(sill+.18);
 `);
 sub('diffuseColor.rgb*=1.08+inlay*.52;',`
    float exposure=.82+.29*smoothstep(.03,1.39,sitePoint.y);
    diffuseColor.rgb*=exposure*(1.09+inlay*.54);
    diffuseColor.rgb+=vec3(.06,.042,.016)*smoothstep(.24,.54,vColor.r)*smoothstep(1.1,2.64,sitePoint.y);
 `);
 park('   vec3 local=pLocal;','   vec3 local=pLocal;\n'+read('gate'));

 fast['status-light']=light;
};
