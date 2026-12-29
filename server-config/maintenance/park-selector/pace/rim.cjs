module.exports=(src,replace,rim,outline)=>{
 const sub=(a,b)=>{src=replace(src,a,b)};
 sub('const elevation=.16;',`const elevation=.16;
 ${outline}
 const envelope=${JSON.stringify(rim)}.map(v=>new T.Vector3(...v));
 function fitFrame(a,eye,scale,small){
  const [,edge,center]=a.g.children;
  const g=edge.geometry;
  const {instanceStart:start,instanceEnd:end}=g.attributes;
  const points=outlinePoints(envelope,eye);
  edge.visible=center.visible=points.length>=3;
  g.instanceCount=points.length;
  for(let i=0;i<points.length;i++){
    const u=envelope[points[i]],v=envelope[points[(i+1)%points.length]];
    start.setXYZ(i,u.x,u.y,u.z);end.setXYZ(i,v.x,v.y,v.z);
  }
  start.data.needsUpdate=true;
  edge.material.linewidth=scale*(small?5:7);
  center.material.linewidth=scale*(small?3:4.5);
 }`);
 sub("function beforeRender(eye,show,w){","function beforeRender(eye,show,w,scale=1){");
 sub("geometry.setPositions([...area.pts,area.pts[0]].flatMap", "if(area.key==='A')geometry.setPositions(new Float32Array(3*(envelope.length+1)));else geometry.setPositions([...area.pts,area.pts[0]].flatMap");
 sub("active?0x006246:0x43504c","active?0x009b5e:0x43504c");
 sub("opacity:active?1:.92,depthWrite:false,depthTest:true","opacity:active?1:.92,depthWrite:false,depthTest:!active");
 sub("line.renderOrder=inner?6:5;", "if(active)line.frustumCulled=false;line.renderOrder=active?(inner?10:9):(inner?6:5);");
 sub(/    a\.g\.children\[1\]\.material\.linewidth=[^;]+;\s*a\.g\.children\[2\]\.material\.linewidth=[^;]+;/,`    if(active)fitFrame(a,eye,scale,small);
    else{
      a.g.children[1].material.linewidth=scale*(small?3.5:5.2);
      a.g.children[2].material.linewidth=scale*(small?1.9:2.9);
    }`);
 return src;
};
