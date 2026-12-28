import * as THREE from 'three';
import { shadowVertex, shadowFragment } from './shadows';
import { aerial } from './weather';
import { noise } from './sky';

// The shaders paint in display space, like the HUD. All world geometry uses
// the stage's logarithmic depth (including the transparent outer shells).
const vertexShader = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 local, radial, eye;
  #ifdef TERRAIN
    attribute float relief;
    varying float elevation;
    varying vec3 basin;
    uniform mat4 toBasin;
    ${shadowVertex}
  #endif
  void main() {
    #ifdef TERRAIN
      elevation = relief;
      basin = (toBasin * vec4(position,1.)).xyz;
      solar = (solarView * modelMatrix * vec4(position,1.)).xyz;
    #endif
    local = position;
    radial = mat3(modelMatrix) * position;
    eye = cameraPosition - (modelMatrix * vec4(position,1.)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    #include <logdepthbuf_vertex>
  }
`;

const header = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec3 local, radial, eye;
  uniform float density;
  uniform vec3 sun;
  float transmission() {
    float d = density * length(eye);
    return exp(-d*d);
  }
`;

// Seven families, from the inside of the home system out. The same palette
// can describe a different coastline on every seeded world.
const worlds = [
  [0x281929, 0xa33b27, 0xffb04b, 0xff7435], // fissures
  [0x662e34, 0xd97543, 0xffdc98, 0xffab74], // dunes
  [0x073347, 0x449279, 0xb6ca77, 0x68ffe9], // archipelagos
  [0x344065, 0x73b5d1, 0xe0ffff, 0x9cdcff], // ice
  [0x532b51, 0xbb6782, 0xffd497, 0xffaea8], // storms
  [0x692933, 0xe45c34, 0xffc080, 0xff9564], // mesas
  [0x083555, 0x159eac, 0xb2d8aa, 0x62ddff], // tides
];
const rgb = (hex: number) => new THREE.Color(hex).convertLinearToSRGB();

export function surfaceMaterials(
  type: number,
  radius: number,
  seed: number,
  atlas: THREE.Texture,
  time: { value: number },
  density: { value: number }
) {
  const [deep, shelf, peak, air] = worlds[type];
  const uniforms = {
    radius: { value: radius },
    sunlight: { value: null },
    shadowStrength: { value: 0 },
    solarView: { value: new THREE.Matrix4() },
    toBasin: { value: new THREE.Matrix4().makeTranslation(0, 5000, 5000) },
    unit: { value: Math.min(1, radius / 620) },
    altitude: { value: radius },
    skyUp: { value: new THREE.Vector3(0, 1, 0) },
    lampPosition: { value: new THREE.Vector3() },
    lampDirection: { value: new THREE.Vector3() },
    kind: { value: type },
    seed: { value: (seed % 997) / 37 },
    atlas: { value: atlas },
    time,
    density,
    deep: { value: rgb(deep) },
    shelf: { value: rgb(shelf) },
    peak: { value: rgb(peak) },
    air: { value: rgb(air) },
    sun: { value: new THREE.Vector3(-0.82, 0.62, 0.14).normalize() },
  };
  const ground = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: /* glsl */ `
      ${header}
      ${noise}
      uniform float seed, radius, time;
      uniform int kind;
      uniform vec3 deep, shelf, peak, air;
      #ifdef TERRAIN
      varying float elevation;
      varying vec3 basin;
      ${aerial}
      ${shadowFragment}
      // Exposed strata on the cut faces, a wave line where land meets
      // water, fine wind-blown sediments and light reflected from the sky.
      vec3 landscape(vec3 face, vec3 n, vec3 v, float range) {
        vec3 p = local/unit;
        vec3 ray = -v;
        float vault = (1.-smoothstep(5.6,9.4,abs(basin.z))) * (1.-smoothstep(2.7,4.5,abs(basin.x)))
                      * (1.-smoothstep(2.85,4.,abs(basin.y)));
        float f = max(0.,dot(n,face));
        float cliff = 1.-smoothstep(.61,.97,f);
        float day = smoothstep(-.4,.42,dot(skyUp,sun));
        float diffuse = max(0.,dot(sun,face)*.78+.22);
        vec3 light = mix(vec3(.47,.53,.8),vec3(1.,.93,.76),day);
        float gravel = grain(4.8*p) + .48*grain(p*14.) + .19*grain(p*45.);
        float form = grain(.61*p + seed);
        float bed = 3.2*length(p) + .65*form + gravel*.13;
        float layers = .5+.5*cos(6.283*bed);
        float h = elevation + (form-.5)*.44 + .055*gravel;
        vec3 stone = mix(deep, shelf, .27+.65*form);
        stone = mix(stone,peak,clamp(.12*layers+.18*gravel+.23*smoothstep(1.,4.,h),0.,1.));
        vec3 rock = stone;
        vec3 glow = vec3(0.);
        float coast = 0.;
        if (kind == 2 || kind == 6) {
          vec3 green = mix(vec3(.048,.24,.215),peak*.85,smoothstep(.12,.78,form));
          green = mix(green, vec3(.055,.29,.235), smoothstep(.42,1.05,gravel));
          rock = mix(vec3(1.,.82,.56),green,smoothstep(.08,.32,h));
          rock = mix(rock,vec3(.52,.41,.33),smoothstep(2.1,3.9,h));
          rock = mix(rock,vec3(.91,.96,.88),smoothstep(4.3,5.25,h));
          stone = mix(vec3(.09,.15,.18),vec3(.67,.51,.38),.15*layers+.45*form+.22*gravel);
          stone *= .76+.3*grain(p*12. + form*.7);
          coast = 1.-smoothstep(-.045,.02,elevation);
        } else if (kind == 1 || kind == 5) {
          float dune = sin(18.*p.x+7.*p.z+form*6.);
          rock = mix(shelf,peak,.32+.36*form+.08*dune);
          stone *= .85+.15*layers;
        } else if (kind == 3) {
          rock = mix(shelf,peak,.52+.34*form);
          glow = vec3(.08,.24,.31)*cliff*layers;
        } else if (kind == 0) {
          rock = mix(deep,vec3(.51,.26,.24),.37*gravel);
          float lava = 1.-smoothstep(-.01,.085,elevation);
          float heat = grain(p*1.72+time*.12);
          glow = mix(vec3(.97,.12,.012),vec3(1.5,.78,.18),smoothstep(.32,.83,heat))*lava;
        } else {
          glow = mix(shelf,peak,.48+.3*form)*(1.-smoothstep(-.08,.04,elevation))*.37;
        }
        vec3 albedo = mix(rock,stone,cliff)*(.81+.24*gravel);
        float shade = grain(p*.046 + vec3(.014*time,seed,0.));
        vec3 color = albedo*(vec3(.16,.21,.28)+light*(.15+.88*diffuse)*(.22+.78*day));
        color *= 1.-.24*smoothstep(.49,.85,shade);
        if (coast > 0.) {
          vec3 ripple = p * vec3(9.,13.,11.) + vec3(time*.72,0.,time*.32);
          float waves = grain(p*2.+time*.18) + grain(ripple)*.36;
          float wake = grain(ripple*2.8 + waves*2.) + .4*grain(ripple*6. + time*.71);
          vec3 water = mix(deep, shelf, smoothstep(-3.1,0.,h));
          float fresnel = pow(1.-max(0.,dot(v,n)),3.);
          water *= .36+.42*day+.22*waves+.13*wake;
          water = mix(water,horizon(ray),fresnel*(.26+.42*waves));
          float chop = smoothstep(.99,1.3,wake+.06*waves) * (1.-smoothstep(3.,21.,range/unit));
          water += vec3(.31,.73,.76)*chop*.43;
          float sparkle = pow(max(0.,dot(reflect(-sun,n),v)),11.);
          water += vec3(1.,.83,.52)*sparkle*smoothstep(.72,1.,waves-.15*form)*(.24+.64*wake);
          water += vec3(.68,.94,.89)*smoothstep(-.21,.0,elevation)*(.13+.68*chop+.23*waves);
          color = mix(color,water,coast);
        }
        // Under the arch only reflected skylight and the lanterns reach
        // the bed. Moving glints break up their reflections on the water.
        color *= 1.-.54*shadow(diffuse);
        color *= 1.-.84*vault;
        float line = abs(abs(basin.x+.16*(gravel-.8))-1.55);
        float pool = 1.-smoothstep(.0,.59,line);
        float caustic = smoothstep(.55,1.5,gravel+grain(3.1*p+time*.47)*.62);
        color += vault*(pool*vec3(.37,.21,.067)+.112*air)*caustic;
        color += landingLight(eye,face,vault) * (.13+.65*albedo);
        return mix(color+glow,horizon(ray),veil(range)*(1.-.83*vault));
      }
      #endif
      void main() {
        #include <logdepthbuf_fragment>
        vec3 p = normalize(local);
        vec3 n = normalize(radial);
        vec3 v = normalize(eye);
        vec3 face = normalize(cross(dFdx(radial), dFdy(radial)));
        #ifdef TERRAIN
          float range = length(eye);
          float detail = 1. - smoothstep(.075,.30,range/radius);
          vec3 terrainColor = landscape(face,n,v,range);
          if (detail >= .999) {
            gl_FragColor = vec4(terrainColor*transmission(),1.);
            return;
          }
        #endif
        float hill = (length(local) / radius - 1.) * 12.;
        float a = mist(p*3. + seed);
        vec3 q = p*6. + a*2.7 + seed;
        float b = mist(q);
        float c = mist(q*5. + b*3.);
        float grit = mist(p*190. + c*2.);
        float h = .44*a + .40*b + .16*c + hill*.36 + (grit-.5)*.06;
        float ridges = .5 + .5*sin(h*150. + c*7.);
        float water = 0.;
        vec3 fire = vec3(0.);
        vec3 albedo;
        if (kind == 6 || kind == 2) {
          water = 1. - smoothstep(.502,.506,h);
          vec3 sea = mix(deep, shelf, smoothstep(.28,.51,h));
          sea += vec3(.3,.18,.05)*smoothstep(.47,.51,h);
          vec3 land = mix(peak, vec3(.065,.28,.26),smoothstep(.505,.54,h));
          land = mix(land, vec3(.66,.53,.35),smoothstep(.55,.66,h));
          land = mix(land,vec3(.98,.93,.78),smoothstep(.66,.73,h + .06*c));
          albedo = mix(land*(.82+.18*ridges),sea,water);
        } else if (kind == 4) {
          float stripe = p.y*43. + 4.*b + c + sin(p.x*7. + time*.02);
          albedo = mix(deep,shelf,.5+.5*sin(stripe));
          albedo = mix(albedo,peak,smoothstep(.15,.82,sin(stripe*.42 + a)));
        } else {
          albedo = mix(deep,shelf,smoothstep(.24,.58,h));
          albedo = mix(albedo,peak,smoothstep(.58,.68,h+.065*ridges));
          if (kind == 0) fire = peak * (1.-smoothstep(.002,.023,abs(h-.41))) * (.6 + c);
        }
        albedo *= .72 + .38*c + .18*grit;
        vec3 normal = normalize(mix(n,face,.76-.55*water));
        float day = dot(n,sun);
        float diffuse = max(0., dot(normal,sun)*.85+.15);
        float rim = 1.-clamp(dot(n,v),0.,1.);
        float shade = smoothstep(-.24,.2,day);
        vec3 light = mix(vec3(1.,.49,.23), vec3(1.,.98,.92),smoothstep(-.04,.48,day));
        vec3 color = vec3(.019,.029,.071) + albedo*(.095+.91*sqrt(diffuse)*light*shade);
        color += fire + vec3(.9,.82,.55)*water*pow(max(0.,dot(reflect(-sun,normal),v)),28.)*.68;
        // Wind advects the high clouds independently of the topography.
        if (kind == 2 || kind == 3 || kind == 6) {
          vec3 wind = p*vec3(4.,8.,4.) + vec3(time*.006,0.,seed) + a*1.8;
          float cloud = mist(wind + b*.9) + .24*c + .12*grit;
          float cover = smoothstep(.68,.82,cloud);
          color *= 1. - .28*smoothstep(.70,.84,cloud+.045*day);
          color = mix(color, vec3(.09,.125,.19) + light*(.34+.7*diffuse)*shade,
                       cover*(.73+.23*c));
        }
        color += air*(.15*rim*rim + .62*pow(rim,4.))*(.22+.92*shade);
        color += vec3(1.,.48,.19)*pow(max(0.,1.-abs(day)),10.)*.26;
        color += vec3(.54,.81,1.) * pow(rim,12.)*(.18+shade*.45);
        float orbitalHeight = length(eye + radial) / radius - 1.;
        float haze = (1.-smoothstep(.05,.4,orbitalHeight))*smoothstep(.08,.54,length(eye)/radius);
        color = mix(color, air*(.15+.56*shade),.65*haze);
        #ifdef TERRAIN
          color = mix(color,terrainColor,max(detail,pressure()*smoothstep(.08,.26,range/radius)));
        #endif
        gl_FragColor = vec4(color*transmission(),1.);
      }
    `,
  });
  const atmosphere = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fragmentShader: /* glsl */ `
      ${header}
      uniform vec3 air;
      void main() {
        #include <logdepthbuf_fragment>
        float f = abs(dot(normalize(radial), normalize(eye)));
        float day = smoothstep(-.6,.5,dot(normalize(radial),sun));
        float outside = smoothstep(.95,1.22,length(eye+radial)/length(radial));
        float halo = smoothstep(.06,.54,f);
        gl_FragColor = vec4(air, outside*transmission()*(.065+.26*day)*halo*halo*halo);
      }
    `,
  });
  return { ground, atmosphere };
}

export function makeRings(density: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { density, sun: { value: new THREE.Vector3(-0.82, 0.62, 0.14).normalize() } },
    vertexShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    fragmentShader: /* glsl */ `
      ${header}
      void main() {
        #include <logdepthbuf_fragment>
        float r = length(local.xy);
        float across = dot(normalize(radial),sun);
        float shadow = smoothstep(.86,1.08,r*sqrt(max(0.,1.-min(0.,across)*min(0.,across))));
        float wave = .5+.5*sin(105.*r + 3.*sin(r*24.));
        float strands = .5+.5*cos(553.*r+7.*sin(r*67.))*(1.-smoothstep(.002,.009,fwidth(r)));
        float gap = smoothstep(.0,.012,abs(r-1.75)-.029);
        gap *= smoothstep(.0,.008,abs(r-2.03)-.012);
        float edge = smoothstep(1.24,1.52,r) * (1.-smoothstep(2.,2.28,r));
        float alpha = gap * edge * (.42+.18*wave+.21*strands+.16*sin(32.*r));
        vec3 color = mix(vec3(.48,.39,.47),vec3(1.,.82,.58),.5+.5*sin(17.*r));
        color += vec3(.29,.26,.19) * (wave*.55 + strands*.5);
        gl_FragColor = vec4(color*(.27+.73*shadow), alpha*transmission());
      }
    `,
  });
}

export function starSurface(atlas: THREE.Texture, time: { value: number }, density: { value: number }) {
  return new THREE.ShaderMaterial({
    vertexShader,
    uniforms: { atlas: { value: atlas }, time, density },
    fragmentShader: /* glsl */ `
      ${header}
      ${noise}
      uniform float time;
      void main() {
        #include <logdepthbuf_fragment>
        float ray = max(0.,dot(normalize(radial),normalize(eye)));
        float cell = mist(normalize(local)*16. + time*.07);
        vec3 plasma = mix(vec3(1.,.29,.05), vec3(1.,1.,.81), cell*.84 + .63*ray);
        gl_FragColor = vec4(plasma*sqrt(transmission()),1.);
      }
    `,
  });
}

export function moonSurface(atlas: THREE.Texture, density: { value: number }) {
  return new THREE.ShaderMaterial({
    vertexShader,
    uniforms: {
      atlas: { value: atlas },
      density,
      sun: { value: new THREE.Vector3(-0.82, 0.62, 0.14).normalize() },
    },
    fragmentShader: /* glsl */ `
      ${header}
      ${noise}
      void main() {
        #include <logdepthbuf_fragment>
        vec3 n = normalize(radial);
        float a = mist(local*6.);
        float b = mist(local*32.+a);
        vec3 rock = mix(vec3(.35,.24,.23),vec3(1.,.85,.68),smoothstep(.39,.76,a*.7+b*.5));
        float day = smoothstep(-.08,.13,dot(n,sun)+.26*(b-.5));
        vec3 color = rock*(.075+day*(.22+.76*max(0.,dot(n,sun)))) + vec3(.01,.012,.04);
        gl_FragColor = vec4(color*transmission(),1.);
      }
    `,
  });
}
