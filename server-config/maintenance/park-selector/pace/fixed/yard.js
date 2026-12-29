   // On the first image, use the actual building hit masks to occlude the ground stroke.
   const mask=document.createElementNS(ns,'mask');
   mask.id='ground-mask';
   mask.setAttribute('maskUnits','userSpaceOnUse');
   mask.setAttribute('width',data.mw);mask.setAttribute('height',data.mh);
   const background=document.createElementNS(ns,'rect');
   background.setAttribute('width',data.mw);background.setAttribute('height',data.mh);
   background.setAttribute('fill','white');mask.append(background);
   for(const p of data.paths){
     const silhouette=document.createElementNS(ns,'path');
     silhouette.setAttribute('d',p);silhouette.style.cssText='fill:black;stroke:none;pointer-events:none';
     mask.append(silhouette);
   }
   svg.append(mask);
   const boundary='M'+PREVIEW_RINGS[profile].map(([x,y])=>[x*data.mw,y*data.mh].join(' ')).join('L')+'Z';
   for(const name of ['outer','inner']){
     const line=document.createElementNS(ns,'path');
     line.setAttribute('d',boundary);
     line.setAttribute('class','phase-rim '+name);
     line.setAttribute('vector-effect','non-scaling-stroke');
     line.setAttribute('mask','url(#ground-mask)');svg.append(line);
   }
