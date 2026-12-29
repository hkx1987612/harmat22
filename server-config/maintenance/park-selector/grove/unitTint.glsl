        bool chosen=id>0. && id==activeHome.x;
        bool pointed=id>0. && id==activeHome.y;
        bool booked=id>0. && id<32. && closedHomes[int(clamp(id,0.,31.))]>.5;
        vec3 dxSurface=dFdx(sitePoint);
        vec3 dySurface=dFdy(sitePoint);
        if(booked||pointed||chosen){
          // Tint the real light on each surface. Dark railings remain dark.
          float luma=dot(outgoingLight,vec3(.24,.68,.08));
          vec3 dye=booked?vec3(.91,.029,.056):chosen?vec3(.009,.49,.346):vec3(1.,.51,.072);
          float depth=chosen?.86:pointed?.80:.56;
          float tint=.055+1.79*min(.68,luma);
          vec3 pigment=dye*tint+vec3(.56*max(0.,luma-.68));
          outgoingLight=mix(outgoingLight,pigment,depth);
          if(chosen||pointed){
            // Stay inside the pointer's actual atlas ID, not a projected box.
            vec3 dx=dxSurface*min(1.75,.14/max(.001,length(dxSurface)));
            vec3 dy=dySurface*min(1.75,.14/max(.001,length(dySurface)));
            bool rim=homeAt(sitePoint+dx)!=id || homeAt(sitePoint-dx)!=id ||
                     homeAt(sitePoint+dy)!=id || homeAt(sitePoint-dy)!=id;
            if(rim)outgoingLight=mix(outgoingLight,vec3(1.,.90,.69),.76);
          }
        }
