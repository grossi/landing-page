import * as THREE from '../vendor/three.module.min.js';

// A tile of smooth value noise shared by the cloud layers and the sun track.
// All the colours in these custom shaders are authored in display space.
const backdrop = `
  varying vec2 ray;
  uniform sampler2D noiseMap;
  uniform float time, travel, altitude, sunX, dusk, cameraX, route;

  float noise(vec2 p) { return texture2D(noiseMap, p / 256.).r; }
  float clouds(vec2 p) {
    mat2 turn = mat2(1.64,1.18,-1.18,1.64);
    float sum = .5 * noise(p);
    p = turn*p; sum += .26 * noise(p);
    p = turn*p; sum += .14 * noise(p);
    p = turn*p; sum += .07 * noise(p);
    return sum + .03 * noise(turn*p);
  }

  vec3 sky(vec2 p) {
    float h = max(0., p.y);
    float light = length(p - vec2(sunX, .113));
    float glow = exp(-light * 4.);
    vec3 high = mix(vec3(.03,.185,.32), vec3(.13,.11,.32), dusk);
    vec3 mid = mix(vec3(.20,.58,.69), vec3(.56,.42,.65), dusk);
    vec3 air = mix(mid, high, smoothstep(.19,.52,h));
    air = mix(vec3(1.,.57,.405),air,smoothstep(.015,.265,h));
    air += vec3(.22,.16,.08)*exp(-abs(h-.135)*14.);
    air = mix(air,vec3(1.,.78,.40),glow*.77);
    // Foreshortening towards the horizon gives the streaks their sweep.
    vec2 q = vec2(p.x*2.7, 1.65) / (.43+h);
    q.x += time * .009 + cameraX * .005;
    q.y += travel * .0003;
    float wisps = clouds(vec2(q.x*1.8,q.y*6.));
    air = mix(air,vec3(1.,.84,.68),.35*smoothstep(.49,.76,wisps));
    float vapor = clouds(q*vec2(1.35,3.4)+7.)+.32*abs(p.x)-.16*h-.12*glow;
    float mask = smoothstep(.54,.58,vapor);
    vec3 cloud = mix(vec3(1.,.80,.57),vec3(.97,.47,.38),smoothstep(.55,.655,vapor));
    cloud = mix(cloud, high+vec3(.26,.11,.11),
                smoothstep(.58,.75,vapor+h*.19));
    air = mix(air,cloud,mask*smoothstep(.012,.115,h)*.96);
    air += vec3(.35,.22,.065)*glow;
    air += vec3(.33,.40,.18)*exp(-abs(light-.073)*24.);
    air = mix(air,vec3(1.,1.,.856),1.-smoothstep(.071,.073,light));
    // Thin banks of haze across the bottom of the sun.
    float bands = noise(vec2(p.x*3.+time*.012,h*160.));
    air = mix(air,vec3(1.,.62,.38),.4*smoothstep(.55,.8,bands)*(1.-smoothstep(.04,.13,h)));
    if (route == 2.) {
      vec3 night = mix(vec3(.42,.39,.59),vec3(.035,.076,.21), smoothstep(.01,.26,h));
      vec2 stars = p*112.;
      float star = step(.973,noise(floor(stars)+.5));
      night += star * (1.-smoothstep(.0,.116,length(fract(stars)-.5))) * smoothstep(.04,.22,h);
      // A folded curtain of polar light above the cloud bank.
      float u = p.x + .14*h + .04*sin(h*6.+time*.21);
      float line = .21+.063*sin(8.*u+time*.32)+.025*sin(19.*u-time*.11);
      float rays = .32+noise(vec2(u*81.+time*.48, .5))*.32+noise(vec2(u*23.,time*.3))*.38;
      float veil = smoothstep(line-.04,line+.022,h)*exp(-max(0.,h-line)*9.);
      night += mix(vec3(.06,.96,.73),vec3(.67,.25,1.),smoothstep(.0,.19,h-line))*rays*veil;
      night = mix(night,vec3(.12,.17,.36),mask*.74);
      night += vec3(.19,.33,.44)*exp(-light*8.);
      air = mix(night,vec3(.93,.98,1.),1.-smoothstep(.055,.057,light));
    }
    return air;
  }

  float ridge(float x, float layer) {
    float t = x*6. + layer*16. + cameraX*.009 + travel*.0004;
    float peaks = noise(vec2(t,17.))*.6 + noise(vec2(t*3.1,33.))*.23
                + noise(vec2(t*10.,3.))*.12 + noise(vec2(t*40.,5.))*.05;
    float slope = .09 + .26*min(.9,abs(x)) - .08*exp(-abs(x-sunX)*5.);
    return (peaks-.29)*slope + .018-layer*.015;
  }

  void main() {
    vec2 p = ray;
    float depth = altitude / max(.002,-p.y);
    vec2 sea = vec2(p.x*depth + cameraX,depth + travel);
    float ripple = 0.;
    if (p.y < 0.) {
      vec2 uv = sea * vec2(.39,1.9);
      ripple = .54*noise(uv*.36+vec2(time*.24,0.))
             + .30*noise(uv+time*.39) + .16*noise(uv*2.1-time*.51) - .5;
      ripple *= smoothstep(0.,.066,-p.y);
      p.y = -p.y * (.88 + ripple*1.4);
      p.x += ripple * .18;
    }
    float sun = exp(-abs(p.x-sunX)*4.6);
    vec3 col = sky(p);
    for (int i=0; i<3; i++) {
      float layer = float(i);
      float edge = ridge(p.x,layer);
      vec3 hill = mix(vec3(.76,.43,.44),vec3(.15,.29,.41),layer*.44);
      hill += (.15 + sun*.35)*vec3(1.,.64,.32);
      hill += exp(-p.y*55.)*vec3(.16,.13,.105);
      col = mix(col,hill,1.-smoothstep(edge-.001,edge+.001,p.y));
    }
    if (ray.y < 0.) {
      float near = smoothstep(.0,.45,-ray.y);
      vec3 deep = mix(vec3(.105,.38,.46),vec3(.014,.12,.20),near);
      col = mix(col,deep,.14+.72*smoothstep(.0,.28,-ray.y));
      col += ripple*vec3(.16,.28,.33);
      float dx = abs(ray.x-sunX);
      float path = exp(-dx*(12.-5.*near));
      col = mix(col,vec3(1.,.48,.19),path*(.54+.3*ripple));
      float glint = smoothstep(.16,.24, ripple + .34*path - .22*near);
      col += vec3(1.,.78,.37)*glint*min(1.,path*2.7);
      col += vec3(.31,.61,.68)*smoothstep(.26,.36,ripple)*.38;
    }
    if (route == 1.) {
      col = mix(col,vec3(1.12*col.r+.26*col.b,.53*col.g+.2*col.r,.74*col.b+.38*col.r),.86);
      col += vec3(.06,.015,.11)+vec3(.12,.11,.02)*sun;
    } else if (route == 2.) {
      float base = smoothstep(.0,.09,p.y);
      col *= mix(vec3(.4,.54,.88),vec3(1.),base);
      if (ray.y<0.) col = mix(col*vec3(.24,.55,1.),vec3(.045,.08,.2),smoothstep(.0,.48,-ray.y)*.2);
    }
    float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    gl_FragColor = vec4(col + (grain-.5)*.017,1.);
  }
`;

// Build a continuous shoreline on either side of the flight corridor. Slice
// the shared buffer along the course so only nearby ridges get submitted.
function headlands() {
  const points = [],
    shades = [],
    starts = [];
  let seed = 1238;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function tri(a, b, c, shade) {
    points.push(...a, ...b, ...c);
    shades.push(shade, shade, shade);
  }

  const previous = new Map();
  const step = 3;
  for (let i = 0; i < 490; i++) {
    starts.push(points.length / 3);
    const z = 30 - i * step;
    for (const side of [-1, 1]) {
      const t = -z * 0.05 + side * 2;
      const inlet = Math.pow(0.5 + 0.5 * Math.cos((z + 593) * 0.011), 6);
      const base = 30 + 9 * Math.sin(t * 0.43) + 5 * Math.sin(t * 0.97) + random() * 1.3 + 36 * inlet;
      const peak = Math.pow(0.52 + 0.48 * Math.sin(t), 1.3);
      const rise = 4 + peak * (11 + 13 * Math.sin(t * 0.33) ** 2) * (1 - 0.8 * inlet) + random() * 2;
      const row = [0, 1.5, 5, 10, 15, 22, 32, 45, 67, 93].map((x, j) => {
        const offset = Math.min(2, x * 0.42);
        const y = [0.02, 0.07, 0.31, 0.62, 0.89, 1, 0.67, 0.56, 0.66, 0.39][j];
        const back = j > 5 ? (j - 5) * (1 + 5 * Math.sin(t * 0.54 + x * 0.06) ** 2) : 0;
        return [
          side * (base + x + offset * random()),
          rise * y * (0.86 + random() * 0.24) + back,
          z + offset * (random() - 0.5),
        ];
      });
      const last = previous.get(side);
      previous.set(side, row);
      if (!last) continue;
      for (let j = 0; j < row.length - 1; j++) {
        const slope = (last[j][1] - row[j][1]) * 0.09;
        const sun = Math.max(0, Math.min(0.65, -slope - side * 0.16));
        const shade = 0.055 + j * 0.04 + random() * 0.09 + sun;
        tri(last[j], row[j], row[j + 1], shade);
        tri(last[j], last[j + 1], row[j + 1], shade * 0.85);
      }
      // Narrow, stepped silhouettes, rooted below the uneven ridge.
      for (let j = 2; j < 7; j++) {
        if (random() < 0.24) continue;
        const [x, y, pz] = row[j];
        const size = 0.65 + random() * 2.6;
        for (let b = 0; b < 3; b++) {
          const h = y + size * (b * 0.27 - 0.12);
          const w = size * (0.205 - b * 0.042);
          tri([x - w, h, pz], [x + w, h, pz], [x, h + size * 0.65, pz], 0.018 + b * 0.028);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('shade', new THREE.Float32BufferAttribute(shades, 1));
  return {
    geometry,
    slice(travel) {
      const begin = starts[Math.floor(travel / step)];
      const end = starts[Math.ceil((travel + 380) / step)];
      geometry.setDrawRange(begin, end - begin);
    },
  };
}

export function createBay(scene) {
  const data = new Uint8Array(256 * 256);
  let seed = 27;
  for (let i = 0; i < data.length; i++) data[i] = (seed = (seed * 16807) % 2147483647) % 256;
  const texture = new THREE.DataTexture(data, 256, 256, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const uniforms = {
    noiseMap: { value: texture },
    time: { value: 0 },
    travel: { value: 0 },
    altitude: { value: 0 },
    sunX: { value: 0 },
    dusk: { value: 0 },
    cameraX: { value: 0 },
    route: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms,
      vertexShader: `
      varying vec2 ray;
      void main() {
        ray = (position.xy + projectionMatrix[2].xy) /
              vec2(projectionMatrix[0].x,projectionMatrix[1].y);
        gl_Position = vec4(position.xy,1.,1.);
      }`,
      fragmentShader: backdrop,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  const coast = headlands();
  for (const mirror of [1, -1]) {
    const land = new THREE.Mesh(
      coast.geometry,
      new THREE.ShaderMaterial({
        uniforms: { ...uniforms, mirror: { value: mirror } },
        side: THREE.DoubleSide,
        transparent: mirror < 0,
        vertexShader: `
        attribute float shade;
        uniform float mirror, travel;
        varying vec3 pos;
        varying float facet;
        void main() {
          pos = vec3(position.x,position.y*mirror,position.z+travel);
          facet = shade;
          gl_Position = projectionMatrix*viewMatrix*vec4(pos,1.);
        }`,
        fragmentShader: `
        varying vec3 pos;
        varying float facet;
        uniform float mirror, time, sunX, dusk, route;
        uniform sampler2D noiseMap;
        void main() {
          float d = length(pos - cameraPosition);
          if (d>345.) discard;
          float y = abs(pos.y);
          float fog = 1.-exp(-d*.0068);
          float light = exp(-abs((pos.x-cameraPosition.x)/d-sunX)*3.);
          vec3 dark = mix(vec3(.005,.055,.101),vec3(.075,.31,.345),facet);
          dark += vec3(.43,.20,.07)*max(0.,facet-.56);
          vec3 haze = mix(vec3(.59,.46,.57),vec3(1.,.59,.39),light);
          haze -= dusk*vec3(.17,.14,.04);
          vec3 color = mix(dark,haze,fog*fog);
          color += exp(-y*.24)*fog*vec3(.31,.225,.15);
          float opacity = 1.;
          if (mirror < 0.) {
            float wave = texture2D(noiseMap,gl_FragCoord.xy*vec2(.00016,.0024)+time*.001).r;
            color = mix(color,vec3(.033,.19,.25),.18+wave*.28);
            opacity = max(.24,.96-y*.027-wave*.23);
          } else {
            color += .24*(1.-smoothstep(.0,.34,y));
          }
          if (route == 1.) color = color*vec3(1.17,.66,1.06) + vec3(.075,.02,.09)*fog;
          if (route == 2.) color = color*vec3(.25,.39,.71) + vec3(.012,.04,.09)*fog;
          gl_FragColor = vec4(color,opacity);
        }`,
      })
    );
    land.frustumCulled = false;
    land.renderOrder = -2;
    scene.add(land);
  }

  return {
    texture,
    update(camera, time, travel, dusk, route) {
      coast.slice(travel);
      uniforms.time.value = time;
      uniforms.travel.value = travel;
      uniforms.dusk.value = dusk;
      uniforms.route.value = route;
      uniforms.sunX.value = Math.min(0.32, camera.aspect * 0.263) * (route === 1 ? -1 : 1);
      uniforms.cameraX.value = camera.position.x;
      uniforms.altitude.value = camera.position.y;
    },
  };
}
