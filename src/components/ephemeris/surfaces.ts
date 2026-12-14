import * as THREE from 'three';
import { noise } from './sky';

// The shaders paint in display space, like the HUD. All world geometry uses
// the stage's logarithmic depth (including the transparent outer shells).
const vertexShader = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 local, radial, eye;
  void main() {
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
      void main() {
        #include <logdepthbuf_fragment>
        vec3 p = normalize(local);
        vec3 n = normalize(radial);
        vec3 v = normalize(eye);
        vec3 face = normalize(cross(dFdx(radial), dFdy(radial)));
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
        float altitude = length(eye + radial) / radius - 1.;
        float haze = (1.-smoothstep(.05,.4,altitude))*smoothstep(.08,.54,length(eye)/radius);
        color = mix(color, air*(.15+.56*shade),.65*haze);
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
