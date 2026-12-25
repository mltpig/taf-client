    // Duet only. Leave the painted rig's actual silhouette and alpha intact.
    if (dye.w > 5.5) {
      vec2 uv = plane * wave.x;
      float cold = step(6.5,dye.w);
      float turn = wave.w * 7.0;
      float tangent = uv.y + .04*sin(uv.y*19.0 + turn);
      float gust = .16*sin(6.7*tangent+turn+t*4.0) + .045*sin(29.0*tangent);
      float split = .27*abs(fract(tangent*1.75+turn)-.5) + .045*sin(tangent*24.0);
      float path = abs(uv.x-(1.24-2.13*k*k)+mix(gust,split,cold));
      float taper = 1.0-smoothstep(.07,1.06,abs(uv.y+.19*sin(turn)));
      float light = (1.0-smoothstep(.0,.52,path))*taper;
      float nib = (1.0-smoothstep(.0,.074,path))*taper;
      float glaze = min(.92,wave.z*(.48+light)*k);
      vec3 edgeColor = mix(vec3(1.,.66,.20),vec3(.66,.92,1.),cold);
      ink.rgb = mix(ink.rgb,dye.rgb,glaze*.85)
              + edgeColor*(nib*.79+light*.29)*k;
    }
