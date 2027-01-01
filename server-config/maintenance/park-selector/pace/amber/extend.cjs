// Preserve the baked landscape shadow direction and the existing shadow cache.
module.exports=({view,fast,replace})=>{
 const park=(from,to)=>{view.park=replace(view.park,from,to)};
 const shade=(from,to)=>{fast['status-light']=replace(fast['status-light'],from,to)};
 // Split the old rendering's warm direct light and softer, more neutral skylight.
 park("'#eff4ff','#e1e2e8',1.88","'#fff4f7','#efdacc',1.68");
 park('sky.intensity=wide?1.88:1.96;', 'sky.intensity=wide?1.68:1.76;');
 park('0xffe6c1,4.12','0xffe7bb,4.78');
 park('0xffebce,2.02','0xffe5b7,2.38');
 park('fillLight.position.set(-.26,.04,1);','fillLight.position.set(-.19,.18,1);');
 // Return part of the warm clay albedo while retaining pale mortar.
 shade('vec3(.421,.368,.306)*(.99+grain)','vec3(.425,.354,.280)*(.99+grain)');
 shade('masonry=mix(masonry,vec3(value*1.12+.016),.48);','masonry=mix(masonry,vec3(value*1.12+.016),.34);');
 shade('vec3(.39,.358,.316),joint*detail*.48','vec3(.39,.354,.306),joint*detail*.48');
};
