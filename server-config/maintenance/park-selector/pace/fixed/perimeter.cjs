module.exports=(src,replace,rim)=>{
 const sub=(a,b)=>{src=replace(src,a,b)};
 // Line2 uses scene depth, so occluded sections cannot be drawn through a roof.
 sub("geometry.setPositions([...area.pts,area.pts[0]].flatMap", "if(area.key==='A')geometry.setPositions("+JSON.stringify([...rim,rim[0]].flat())+");else geometry.setPositions([...area.pts,area.pts[0]].flatMap");
 sub("active?0x006246:0x43504c","active?0x009b5e:0x43504c");
 sub("function beforeRender(eye,show,w){","function beforeRender(eye,show,w,scale=1){");
 sub(/    a\.g\.children\[1\]\.material\.linewidth=[^;]+;\s*a\.g\.children\[2\]\.material\.linewidth=[^;]+;/,`    a.g.children[1].material.linewidth=scale*(active?(small?5:7):(small?3.5:5.2));
    a.g.children[2].material.linewidth=scale*(active?(small?3:4.5):(small?1.9:2.9));`);
 return src;
};
