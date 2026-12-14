import * as T from '../vendor/three.module.min.js';
import { floorAt, random, region, smooth } from './flight.js';

// Shared atmospheric scattering and palette, evaluated in display colours.
export const air = `
  uniform vec3 horizon, zenith, haze, sunlight;
  uniform float clock, sunX, travel;
  float hash(vec2 p) {
    vec3 v = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
    v += dot(v, v.yzx + 33.33);
    return fract((v.x + v.y) * v.z);
  }
  uniform sampler2D field;
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f *= f * (3. - 2. * f);
    return texture2D(field,(i+f+.5)/256.).r;
  }
  float fbm(vec2 p) {
    return .55*noise(p) + .26*noise(p*2.12) + .13*noise(p*4.31) + .06*noise(p*9.3);
  }
  vec3 mist(vec3 col, vec3 p) {
    float d = max(0., -p.z);
    float light = exp(-abs(p.x / (d+20.) - sunX)*3.);
    vec3 fog = mix(haze, horizon, light*.65 + .26);
    return mix(col, fog, 1. - exp(-.0027*d - .000003*d*d));
  }
`;

const sky = `
  varying vec2 screen;
  uniform vec2 fov;
  uniform float pitch;
  ${air}
  void main(){
    vec2 ray = screen*fov;
    float z = cos(pitch) - ray.y * sin(pitch);
    vec2 p = vec2(ray.x, ray.y*cos(pitch) + sin(pitch)) / z;
    float y = max(p.y,0.);
    vec3 col = mix(horizon, haze, smoothstep(.0,.23,y));
    col = mix(col, zenith, smoothstep(.08,.55,y));
    vec2 sun = p - vec2(sunX,.103);
    float dist = length(sun);
    col += sunlight * (.24*exp(-dist*3.5) + .32*exp(-dist*9.));
    vec2 stars = p*143.;
    float star = hash(floor(stars));
    col += smoothstep(.986,1.,star)*smoothstep(.1,.46,y)*
      (1.-smoothstep(.0,.23,length(fract(stars)-.5)));
    // A slender crescent in the upper atmosphere.
    vec2 moon = p-vec2(-sunX*1.65,.32);
    float arc = length(moon);
    col += vec3(.38,.51,.72)*max(0.,-moon.x*5.+moon.y*2.+.18)*
      (1.-smoothstep(.133,.136,arc))*(.12+.88*pow(min(1.,arc/.135),5.));
    float r = .081;
    col += sunlight*.25*exp(-abs(dist-r)*34.);
    col = mix(col,vec3(1.,1.,.88),1.-smoothstep(r-.001,r+.001,dist));
    // Wind-sheared cirrus with a warm lower edge.
    if (y < .45) {
      vec2 uv = vec2(p.x*3.+clock*.007, y*29. - p.x*1.7);
      float n = fbm(uv + 1.5*noise(uv*.56));
      float cloud = smoothstep(.48,.72,n) * (1.-smoothstep(.12,.45,y));
      col = mix(col,haze*.83 + sunlight*(.7-.68*smoothstep(.5,.7,n)),cloud*.65);
    }
    // Remote silhouettes behind the streamed rock faces.
    if (y < .2) for(int i=0;i<3;i++){
      float j = float(i);
      float m = fbm(vec2(p.x*(8.+j*4.)+j*61.,j*17.));
      float ridge = (.018 + .17*m*m) * (1.-.22*j) * (.6+min(.7,abs(p.x)));
      col = mix(col, mix(horizon,haze,.48+.22*j)*(.93-.11*j)+sunlight*.25*exp(-dist*6.),
                1.-smoothstep(ridge,ridge+.0015,p.y));
    }
    col += (hash(gl_FragCoord.xy)-.5)*.016;
    gl_FragColor=vec4(col,1.);
  }
`;

const ground = `
  varying vec3 pos;
  varying vec3 weights;
  uniform vec3 pilot, target;
  ${air}
  vec3 ocean(vec2 p,vec3 dir,float bank) {
    // Compressed noise gives small, wind-driven facets at grazing angles.
    float a = noise(p*vec2(.45,2.8)+clock*vec2(.34,.59));
    float b = noise(p*vec2(.13,.94)-clock*.47);
    float c = noise(p*vec2(1.3,7.2)-clock*.82);
    float chop = (a*.42+b*.38+c*.2-.5)*min(1.,90./max(1.,-pos.z));
    float glint = abs(dir.x+sunX*dir.z + chop*.71);
    float fresnel = pow(1.-abs(dir.y),3.);
    float reflection = 1.-smoothstep(.035,.29,glint);
    vec3 water = mix(vec3(.014,.075,.15),vec3(.085,.49,.61),clamp(.39+chop*1.8,0.,1.));
    water += vec3(.13,.42,.51)*smoothstep(.15,.35,chop);
    water = mix(water, mix(haze, horizon, reflection), fresnel*.86);
    water += sunlight*(.33*reflection+.82*(1.-smoothstep(.0,.074,glint)))*(.44+fresnel);
    water *= 1.-.58*smoothstep(.1,.7,bank+chop*.6);
    return water;
  }
  void main(){
    vec2 p = vec2(pos.x, travel-pos.z);
    vec3 normal = normalize(cross(dFdx(pos),dFdy(pos)));
    vec3 dir = normalize(pos-cameraPosition);
    float slope = max(0.,normal.y);
    float side = smoothstep(38.,76.,abs(p.x));
    float rock = smoothstep(.06,1.1,weights.x);
    float sand = weights.z;
    float sea = weights.y;
    float lit = max(0.,dot(normal,normalize(vec3(-.75,.49,-.51))));
    float grain = noise(p*.68);
    float veins = noise(vec2(p.x*.052+p.y*.025, pos.y*.53 + grain*.32));
    vec3 stone = mix(vec3(.033,.065,.15), vec3(.22,.25,.41),slope*.6+veins*.35);
    stone += sunlight * pow(lit,2.) * (.18+.44*slope);
    stone *= .78+veins*.32+grain*.1;
    vec3 snow = mix(vec3(.13,.25,.41),vec3(.84,.96,1.),slope*.38+lit*.62);
    float drift = noise(p*vec2(.15,.045)+veins);
    float cracks = abs(noise(p*vec2(.21,.11)+drift*.5)-.5);
    float tracks = smoothstep(.015,.04,cracks);
    snow *= .76+.19*drift+.16*grain+.13*tracks;
    snow += vec3(.13,.19,.19)*smoothstep(.65,.81,drift);
    float ice = smoothstep(.38,.61,slope + .007*pos.y + veins*.18);
    vec3 dune = mix(vec3(.23,.065,.15),vec3(.95,.4,.16),.25*slope+.68*lit);
    dune *= .74 + .29*drift + .12*grain + .05*sin(p.y*4. + p.x*.6 + 5.*veins + 8.*drift);
    vec3 land = mix(stone, snow, ice*(1.-sea)*(1.-sand));
    land = mix(land, dune,sand);
    if(sea>.001 && rock<1.){
      vec3 water = ocean(p,dir,side);
      water += vec3(.3,.8,.84)*smoothstep(.0,.4,weights.x)*(1.-rock)*sea;
      land = mix(land,water,(1.-rock)*sea);
    }
    // Moving contact shadow and jet light are anchored in course space.
    vec2 delta = (pos.xz-pilot.xz) / vec2(4.7,3.6);
    land *= 1.-.66*exp(-dot(delta,delta)-pilot.y*.07);
    land += vec3(.04,.36,.52)*exp(-abs(abs(delta.x)-.34)*4.-abs(delta.y-1.)*.48-pilot.y*.12);
    vec2 gate = abs(pos.xz-target.xz);
    land += vec3(.018,.59,.66)*exp(-abs(gate.x-10.)*.42-gate.y*.05-target.y*.04)*(.32+grain);
    // Reflector strips line the playable valley, with intermittent studs.
    float lane = abs(abs(p.x)-46.);
    land += vec3(.08,.68,.94)*(exp(-lane*2.5)*.38+
      (1.-smoothstep(.18,.5,lane))*step(11.,mod(p.y,16.)));
    gl_FragColor=vec4(mist(land,pos),1.);
  }
`;

const columns = 101,
  rows = 155,
  step = 5;
function ridge(x, d) {
  const i = Math.floor(x),
    j = Math.floor(d);
  const u = smooth(x - i),
    v = smooth(d - j);
  const n = i + 957 * j;
  return (
    (random(n) * (1 - u) + random(n + 1) * u) * (1 - v) +
    (random(n + 957) * (1 - u) + random(n + 958) * u) * v
  );
}

// The index strip wraps, so advancing a row only replaces the row left behind.
export function landscape(scene, uniforms) {
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 screen; void main(){screen=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: sky,
    })
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = 5;
  scene.add(backdrop);
  const geometry = new T.BufferGeometry();
  const vertices = new T.BufferAttribute(new Float32Array(rows * columns * 3), 3);
  const surface = new T.BufferAttribute(new Float32Array(rows * columns * 3), 3);
  geometry.setAttribute('position', vertices);
  geometry.setAttribute('surface', surface);
  const indices = [];
  for (let j = 0; j < rows * 2; j++) {
    for (let i = 0; i < columns - 1; i++) {
      const a = (j % rows) * columns + i,
        b = ((j + 1) % rows) * columns + i;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  geometry.setIndex(indices);
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
      attribute vec3 surface;
      varying vec3 pos, weights;
      void main(){
        weights=surface;
        pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
      fragmentShader: ground,
    })
  );
  mesh.frustumCulled = false;
  scene.add(mesh);
  let last = -Infinity;
  function write(j) {
    const d = j * step,
      base = floorAt(d);
    const { index, blend } = region(d);
    const sea = [1, 1, 0, 0, 1],
      sand = [0, 0, 0, 1, 0];
    const water = sea[index] * (1 - blend) + sea[index + 1] * blend;
    const dunes = sand[index] * (1 - blend) + sand[index + 1] * blend;
    const start = ((j + rows) % rows) * columns;
    for (let i = 0; i < columns; i++) {
      const k = i - (columns - 1) / 2;
      const x = k * 3 + Math.sign(k) * Math.max(0, Math.abs(k) - 25) ** 2 * 0.83;
      const coast = Math.abs(x) - 47;
      let rise = 0;
      if (coast > 0) {
        const n = ridge(x / 84, d / 116);
        const peaks = ridge(x / 37, d / 47);
        const fine = ridge(x / 12, d / 13);
        const amount = smooth((coast - 17 + peaks * 19) / 95);
        rise = amount * (12 + 110 * n * n + 51 * peaks + 14 * fine + random(i + j * columns) * 4);
        rise += smooth(coast / 22) * Math.max(0, peaks - 0.32) * 31;
        rise *= 1 - 0.45 * dunes;
        // The opening valley has a low western pass facing the sun.
        if (x < 0 && d < 800) {
          const pass = smooth((Math.abs(x) / Math.max(1, d + 20) - 0.275) * 4);
          rise *= 1 - 0.79 * (1 - pass) * (1 - smooth((d - 550) / 250));
        }
      }
      vertices.setXYZ(start + i, x, base + rise, -d);
      surface.setXYZ(start + i, rise, water, dunes);
    }
    for (const attr of [vertices, surface]) {
      attr.addUpdateRange(start * 3, columns * 3);
      attr.needsUpdate = true;
    }
  }
  return (d) => {
    const first = Math.floor(d / step) - 10;
    if (first < last) last = -Infinity;
    // A reset or a large seek refills at most one buffer.
    for (let j = Math.max(first, last + rows); j < first + rows; j++) write(j);
    last = first;
    const stride = 6 * (columns - 1);
    geometry.setDrawRange(((first + rows) % rows) * stride, (rows - 1) * stride);
    mesh.position.z = d;
  };
}
