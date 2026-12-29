   // The ring surrounds the roofs as well as the plot. It never receives clicks.
   const boundary='M'+PREVIEW_RINGS[profile].map(([x,y])=>[x*data.mw,y*data.mh].join(' ')).join('L')+'Z';
   for(const name of ['outer','inner']){
     const line=document.createElementNS(ns,'path');
     line.setAttribute('d',boundary);
     line.setAttribute('class','phase-rim '+name);
     line.setAttribute('vector-effect','non-scaling-stroke');
     svg.append(line);
   }
