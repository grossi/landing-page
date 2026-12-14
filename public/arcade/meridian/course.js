import * as T from '../vendor/three.module.min.js';
import { radius, random, floorAt, region } from './flight.js';
import { air } from './landscape.js';

function portals(scene, uniforms) {
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 p;
      varying float distanceToGate;
      void main(){
        p=(uv-.5)*2.8;
        vec4 v=modelViewMatrix*vec4(position,1.);
        distanceToGate=-v.z;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float distanceToGate;
      uniform float clock;
      void main(){
        float r=length(p);
        float d=abs(r-1.);
        float a=atan(p.y,p.x);
        float w=max(.003,fwidth(r));
        float f=clamp((distanceToGate-155.)/260.,0.,1.);
        float segment=abs(sin(a*4.));
        float on=smoothstep(.11,.16,segment);
        float rim=1.-smoothstep(.04,.04+w,d);
        float trim=1.-smoothstep(.012,.012+w,abs(r-1.087));
        float tick=step(.67,fract(a*12.7324))*step(.91,r)*step(r,.96);
        float wave=pow(.5+.5*cos(a*4.-clock*3.),4.);
        float light=exp(-d*12.);
        vec3 color=mix(vec3(.025,.105,.16),vec3(.04,.94,1.),.27+.73*on);
        color=mix(color,vec3(.88,1.,1.),(1.-smoothstep(.016,.016+w,d))*on);
        color+=vec3(.03,.32,.36)*(light+wave*.6);
        float alpha=max(rim,max(trim*on*(.6+.4*wave),tick*.78));
        alpha=max(alpha,light*.72);
        if(r<1.) alpha=max(alpha,.07+.13*pow(r,4.));
        // White aiming marks at the cardinal points and an illuminated crown.
        vec2 u=abs(p);
        float mark=step(abs(max(u.x,u.y)-1.14)+min(u.x,u.y)*.62,.083);
        color=mix(color,vec3(1.),mark);
        alpha=max(alpha,mark);
        gl_FragColor=vec4(color,alpha*(1.-.68*f)*smoothstep(9.,17.,distanceToGate));
      }`,
  });
  const plane = new T.PlaneGeometry(radius.x * 2.8, radius.y * 2.8);
  const rings = Array.from({ length: 6 }, () => {
    const m = new T.Mesh(plane, material);
    scene.add(m);
    return m;
  });
  return (state) => {
    state.gates.forEach((g, i) => {
      const m = rings[i];
      m.position.set(g.x, floorAt(g.d) + g.h, state.d - g.d);
      // Let the rim sweep past the chase camera after the nose crosses.
      m.visible = m.position.z < 21 && m.position.z > -620;
      m.renderOrder = 8 - i;
    });
  };
}

function architecture(scene, uniforms) {
  const geometry = new T.BoxGeometry();
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 pos, local, size, n, style;
      void main(){
        pos=(instanceMatrix*vec4(position,1.)).xyz;
        size=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        local=(position+.5)*size;
        n=normal;
        style=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      ${air}
      varying vec3 pos, local, size, n, style;
      void main(){
        float w=n.x==0.?size.x:size.z;
        vec2 uv=vec2(n.x==0.?local.x:local.z,local.y);
        float edge=min(uv.x,w-uv.x);
        float top=size.y-uv.y;
        bool hazard=style.x>.5;
        float lit=max(0.,-n.x*.85+n.y);
        vec3 c=vec3(.028,.051,.112)+style.y*vec3(.055,.096,.14);
        c+=sunlight*(lit*.31+.045)*smoothstep(-15.,64.,pos.y);
        vec2 id=floor(uv*vec2(.72,.62));
        vec2 glass=fract(uv*vec2(.72,.62));
        float win=step(.34,glass.x)*step(.66,glass.y)*step(.61,hash(id+style.y));
        c+=mix(vec3(.11,.4,.53),vec3(.98,.57,.24),style.z)*win*(.24+style.y*.65);
        c*=.73+step(.18,fract(uv.x*.13))*.27;
        // Recessed service floors and projecting bands break up tall facades.
        float band = mod(uv.y,13.);
        if (band < 1.3) c*=.55;
        if (band < .18) c+=vec3(.13,.17,.28);
        c+=vec3(.1,.22,.33)*pow(max(0.,1.-abs(uv.x/w-.3)*7.),2.)*.5;
        c+=vec3(.22,.34,.49)*step(edge,.19);
        vec3 strip=hazard ? vec3(1.,.23,.045) : mix(vec3(.05,.89,1.),vec3(1.,.29,.14),style.z);
        if (hazard) {
          float warning=step(.46,fract((uv.x+uv.y*.65)*.28));
          c=mix(c,strip,warning*step(uv.y,6.));
          // Beacons face the pilot at the inner edges of the canyon.
          float arrows=abs(edge-2.3-abs(mod(uv.y,5.)-2.5)*.62);
          if (arrows<.48 && uv.y>6. && uv.y<21.) c=strip*1.8;
          c+=strip*exp(-edge*1.4);
          if(edge<.6 || top<.68) c=strip*1.65;
        } else if (top<.52 || (edge<.46 && mod(uv.y,9.)>1.)) c=strip;
        if(n.y>.5) {
          vec2 rim=min(local.xz,size.xz-local.xz);
          float lip=min(rim.x,rim.y);
          c=lip<.55 ? strip : vec3(.15,.18,.26)+.14*sunlight;
          c*=.81+.19*step(.05,fract(local.z*.3));
        }
        gl_FragColor=vec4(mist(c,pos),1.);
      }`,
  });
  const city = new T.InstancedMesh(geometry, material, 400);
  city.frustumCulled = false;
  scene.add(city);
  const mat = new T.Matrix4(),
    tint = new T.Color();
  function box(x, y, z, w, h, l, seed, solid = false) {
    mat.makeScale(w, h, l).setPosition(x, y + h / 2, z);
    city.setMatrixAt(city.count, mat);
    city.setColorAt(city.count++, tint.setRGB(+solid, seed, random(seed)));
  }
  return (state) => {
    city.count = 0;
    for (const b of state.blocks) {
      const z = state.d - b.d;
      if (z > 25 || z < -655) continue;
      box(b.x, b.base - 4, z, b.w, b.h + 4, b.depth, random(b.d + b.x), true);
    }
    // Stagger the skyline so the flyable cut through the city stays visible.
    const first = Math.floor(state.d / 26) - 1;
    for (let j = first; j < first + 29; j++) {
      const d = j * 26;
      const { index } = region(d);
      const dense = index === 1;
      for (const sign of [-1, 1]) {
        const n = random(j * 17 + sign);
        if (!dense && n < 0.69) continue;
        const x = sign * (dense ? 55 + n * 12 : 62 + n * 21);
        const z = state.d - d;
        const h = dense ? 38 + n * 83 : 14 + random(j) * 39;
        const w = dense ? 15 : 6 + n * 4;
        box(x, -5, z, w, h, 14, n);
        box(x, h - 5, z, w * 0.64, 6, 9, n);
        box(x, h, z, 0.54, h * 0.18, 0.54, n);
        if (dense) {
          box(x + sign * 26, -4, z - 8, 18, 65 + random(d + sign) * 128, 19, 1 - n);
          box(x + sign * 50, -4, z, 26, 85 + random(d) * 124, 22, n);
        }
      }
    }
    city.instanceMatrix.needsUpdate = true;
    city.instanceColor.needsUpdate = true;
  };
}

function slipstream(scene, uniforms) {
  const coords = [];
  for (let i = 0; i < 340; i++) {
    const x = (random(i) - 0.5) * 108,
      y = random(i + 434) * 36,
      z = random(i + 4251) * 170;
    coords.push(x, y, z, x, y, z);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  const lines = new T.LineSegments(
    geo,
    new T.ShaderMaterial({
      uniforms,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      vertexShader: `
      uniform float travel,rush,clock;
      varying float strength;
      void main(){
        vec3 p=position;
        p.z=mod(p.z+travel+clock*7.,170.)-150.;
        float end=mod(float(gl_VertexID),2.);
        strength=(1.-end)*smoothstep(-135.,-30.,p.z)*(.47+rush*.44);
        p.z+=end*(2.+rush*5.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying float strength;
      void main(){gl_FragColor=vec4(.5,.89,1.,strength);}`,
    })
  );
  lines.frustumCulled = false;
  scene.add(lines);
}

export function course(scene, uniforms) {
  const rings = portals(scene, uniforms);
  const towers = architecture(scene, uniforms);
  slipstream(scene, uniforms);
  return (state) => {
    rings(state);
    towers(state);
  };
}
