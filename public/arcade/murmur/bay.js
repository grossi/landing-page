import * as THREE from '../vendor/three.module.min.js';
import { createCoast } from './coast.js';

// A tile of smooth value noise shared by the cloud layers and the sun track.
// All the colours in these custom shaders are authored in display space.
const backdrop = `
  varying vec3 ray;
  uniform vec2 origin;
  uniform sampler2D noiseMap;
  uniform float time, sunX, dusk, mapSize;

  float noise(vec2 p) { return texture2D(noiseMap, p / 512.).r; }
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
    q.x += time * .009 + sin(origin.x * .00409) * .64;
    q.y += sin(origin.y * .00409) * .28;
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
    return air;
  }

  float ridge(float x, float layer) {
    float t = x*6. + layer*16. + sin(origin.x*.00409)*1.52 + sin(origin.y*.00409)*.1;
    float peaks = noise(vec2(t,17.))*.6 + noise(vec2(t*3.1,33.))*.23
                + noise(vec2(t*10.,3.))*.12 + noise(vec2(t*40.,5.))*.05;
    float slope = .125 + .38*min(.9,abs(x)) - .08*exp(-abs(x-sunX)*5.);
    return (peaks-.29)*slope + .018-layer*.015;
  }

  vec3 horizon(vec2 p) {
    float sun = exp(-abs(p.x-sunX)*4.6);
    vec3 col = sky(p);
    for(int i=0;i<4;i++) {
      float layer = float(i);
      float edge = ridge(p.x,layer);
      vec3 hill = mix(vec3(.76,.43,.44),vec3(.12,.24,.39),layer*.31);
      hill += (.11 + sun*.34)*vec3(1.,.64,.32);
      hill += exp(-p.y*55.)*vec3(.16,.13,.105);
      col = mix(col,hill,1.-smoothstep(edge-.001,edge+.001,p.y));
    }
    return col;
  }

  vec3 water(vec3 view, vec2 p) {
    float depth = cameraPosition.y / max(.002,-view.y);
    vec2 sea = cameraPosition.xz + view.xz * depth;
    vec2 pos = sea + origin;
    // The low ripples give way to larger streaks as we climb. The frequency
    // of each world-space layer is independent of the camera distance.
    vec2 uv = pos * vec2(.39,1.9);
    float close = 1.-smoothstep(35.,180.,depth);
    float ripple = noise(uv*.36+vec2(time*.24,0.))*.54
             + noise(uv+time*.39)*.30 + noise(uv*2.-time*.51)*.16 - .5;
    vec2 off = vec2(sin(pos.y*.065+time*.81),sin(pos.x*.097-time*.5));
    float streaks = .55*noise(pos*vec2(.056,.236)+off*.5+time*.076)
                  + .28*noise(pos*vec2(.134,.61)+off*.86+time*.134)
                  + .17*noise(pos*vec2(.24,1.3)+off*1.2-time*.25)-.5;
    ripple = mix(streaks,ripple,close)*smoothstep(.0,.065,-view.y);
    vec4 sampleMap = texture2D(noiseMap,pos/mapSize+vec2(.5+.5/512.));
    float shallows = sampleMap.g + .016*ripple;
    float foam = sin(253.*shallows-time*2.4+streaks*2.);
    float seaLight = .11 + .89*smoothstep(.1,.645,shallows);
    float dx = abs(p.x-sunX);
    float path = exp(-dx*(12.-4.*min(1.,-view.y)));
    float near = smoothstep(.05,.54,-view.y);
    vec3 deep = mix(vec3(.028,.115,.207),vec3(.082,.421,.513),seaLight);
    deep += vec3(.16,.16,.19)*(streaks*.64 + sampleMap.b-.52);
    deep = mix(deep, vec3(.16,.60,.624), smoothstep(.48,.62,shallows)*.68);
    deep += .39*vec3(.59,.52,.382)*smoothstep(.588,.62,shallows);
    deep += vec3(.64,.76,.65)*(.57*smoothstep(.606,.62,shallows)
            +.26*smoothstep(.78,1.,foam)*smoothstep(.514,.61,shallows))*(.68+.52*streaks);
    // A thin plane of warm sky reflected between the islands.
    vec4 coast = texture2D(noiseMap,(pos+vec2(ripple,-2.-2.*streaks))/mapSize+vec2(.5+.5/512.));
    deep *= 1.-.33*smoothstep(.614,.697,coast.g);
    float bloom = smoothstep(.44,.79, sampleMap.b+streaks*.31);
    deep += vec3(.36,.11,.07)*bloom*(1.-.8*seaLight);
    vec3 col = deep;
    if (view.y>-.55) {
      vec2 reflected = vec2(p.x+ripple*.2,-p.y*(.88+ripple*1.45));
      vec3 glow = horizon(reflected);
      col = mix(glow,deep,.14+.86*smoothstep(.0,.55,-view.y));
    }
    col += ripple*vec3(.08,.115,.14);
    float track = path * (1.-smoothstep(.22,.92,-view.y));
    col = mix(col,vec3(1.,.52,.24),track*(.54+.3*ripple));
    float glint = smoothstep(.14,.24,ripple + .32*track - .22*near);
    col += vec3(1.,.78,.37)*glint*min(1.,track*2.7);
    col += vec3(.53,.8,.91)*smoothstep(.275,.396,ripple)*.23;
    // Broad cloud shadows, then the coral light of the last part of the flight.
    float shadow = smoothstep(.45,.67,sampleMap.b+.13*streaks);
    col *= 1.-.26*shadow*near;
    vec3 late = col*vec3(.72,.65,.96) + vec3(.056,.026,.092);
    late += vec3(.25,.04,.07)*bloom*(1.-seaLight);
    late += vec3(.018,.144,.18)*smoothstep(.535,.61,shallows);
    col = mix(col,late,dusk);
    return col;
  }

  void main() {
    vec3 view = normalize(ray);
    vec2 p = view.xy/max(.55,-view.z);
    vec3 col = view.y < 0. ? water(view,p) : horizon(p);
    float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    gl_FragColor = vec4(col + (grain-.5)*.018,1.);
  }
`;

export function createBay(scene) {
  const uniforms = {
    noiseMap: { value: null },
    time: { value: 0 },
    sunX: { value: 0 },
    dusk: { value: 0 },
    span: { value: 0 },
    mapSize: { value: 0 },
    origin: { value: new THREE.Vector2() },
  };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms,
      vertexShader: `
        varying vec3 ray;
        void main() {
          vec2 uvRay = (position.xy + projectionMatrix[2].xy) /
                vec2(projectionMatrix[0].x,projectionMatrix[1].y);
          ray = (vec4(uvRay,-1.,0.) * viewMatrix).xyz;
          gl_Position = vec4(position.xy,1.,1.);
        }`,
      fragmentShader: backdrop,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  const coast = createCoast(scene, uniforms);
  return {
    texture: coast.texture,
    uniforms,
    update(camera, time, f) {
      coast.update(f);
      uniforms.time.value = time;
      uniforms.dusk.value = THREE.MathUtils.smoothstep(f.span, 60, 260);
      uniforms.sunX.value = Math.min(0.32, camera.aspect * 0.263);
    },
  };
}
