    // Restrict the shadow lift to the off-site street context. The apartment
    // buildings retain their baked ground contact as the lens passes over.
    vec2 toEye=cameraPosition.xz-focusAt.xz;
    vec2 forward=toEye/max(.001,length(toEye));
    vec2 groundDelta=sitePoint.xz-focusAt.xz;
    float along=dot(groundDelta,forward);
    float across=abs(dot(groundDelta,vec2(-forward.y,forward.x)));
    float cutaway=closeView*smoothstep(15.,29.,along)*(1.-smoothstep(27.,49.,across));
    cutaway*=max(1.-smoothstep(-101.,-96.,sitePoint.x),1.-smoothstep(-124.,-119.,sitePoint.z));
    cutaway*=1.-smoothstep(.88,1.32,(cameraPosition.y-focusAt.y)/max(1.,length(toEye)));
    float occlusion=smoothstep(.012,.95,soil.r)*(1.-.94*access)*(1.-.72*cutaway);
