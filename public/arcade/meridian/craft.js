import * as T from '../vendor/three.module.min.js';

// Build a single faceted airframe. Each station is z, half width, bottom,
// shoulder and crown. Panel colours are baked into the vertices.
export function craft(scene, uniforms) {
  const body = new T.Group();
  scene.add(body);
  const bone = 0xf5f4ef,
    white = 0xffffff,
    red = 0xff4819,
    amber = 0xff9d39;
  const alloy = 0x758398,
    dark = 0x1b273b,
    black = 0x080e20,
    blue = 0x4ceaff;
  const points = [],
    colors = [];
  function face(tint, ...corners) {
    const c = new T.Color(tint);
    for (let i = 2; i < corners.length; i++) {
      points.push(...corners[0], ...corners[i - 1], ...corners[i]);
      for (let j = 0; j < 3; j++) colors.push(c.r, c.g, c.b);
    }
  }
  function loft(x, stations, paint) {
    let last;
    for (const [z, w, b, s, t] of stations) {
      const ring = [
        [x - w * 0.63, b, z],
        [x - w, s, z],
        [x - w * 0.52, t, z],
        [x + w * 0.52, t, z],
        [x + w, s, z],
        [x + w * 0.63, b, z],
      ];
      if (!last) face(paint[0], ...ring);
      else
        for (let j = 0; j < 6; j++) {
          const k = (j + 1) % 6;
          face(paint[j], last[j], last[k], ring[k], ring[j]);
        }
      last = ring;
    }
    face(paint[5], ...last);
  }
  loft(
    0,
    [
      [-5, 0.07, -0.06, 0.04, 0.09],
      [-2.3, 0.72, -0.28, 0.16, 0.43],
      [0.2, 1.07, -0.4, 0.28, 0.63],
      [2.2, 0.81, -0.33, 0.15, 0.37],
      [3.1, 0.41, -0.12, 0.06, 0.16],
    ],
    [alloy, bone, white, bone, alloy, dark]
  );
  loft(
    0,
    [
      [-3, 0.11, 0.28, 0.34, 0.38],
      [-0.7, 0.58, 0.4, 0.73, 1.03],
      [0.55, 0.56, 0.42, 0.79, 0.94],
      [1.38, 0.35, 0.29, 0.42, 0.56],
    ],
    [dark, 0x164160, 0x326f87, 0x101e39, dark, black]
  );
  loft(
    0,
    [
      [0.6, 0.068, 0.83, 0.92, 0.96],
      [1.33, 0.11, 0.45, 0.54, 0.59],
      [2.95, 0.09, 0.06, 0.15, 0.19],
    ],
    [red, red, red, red, red, red]
  );
  for (const side of [-1, 1]) {
    const wing = (color, ...p) => face(color, ...p.map(([x, y, z]) => [x * side, y, z]));
    // Swept spars and trailing control surfaces.
    wing(alloy, [0.6, -0.2, -1.9], [5.6, -0.17, 2.6], [5.54, -0.36, 3.26], [0.6, -0.35, 1.88]);
    wing(bone, [0.66, 0.11, -2.05], [4.38, -0.04, 1.41], [4.34, -0.11, 2.7], [0.69, 0.19, 1.03]);
    wing(white, [1.5, 0.26, -0.95], [4.4, -0.03, 1.4], [4.35, -0.07, 1.69], [1.52, 0.32, -0.53]);
    wing(dark, [1.85, 0.06, 1.46], [4.36, -0.09, 2.56], [4.35, -0.12, 2.89], [1.85, 0.02, 2.1]);
    wing(red, [3.73, 0.03, 0.8], [4.11, 0.0, 1.15], [4.05, -0.06, 2.49], [3.65, -0.01, 2.32]);
    wing(red, [4.33, -0.04, 1.32], [5.59, -0.16, 2.52], [5.55, -0.3, 3.27], [4.28, -0.09, 2.84]);
    wing(amber, [5.16, -0.09, 2.12], [5.6, -0.16, 2.5], [5.55, -0.22, 3.26], [5.14, -0.18, 3.1]);
    wing(dark, [5.13, -0.15, 2.37], [5.64, 0.48, 3.17], [5.64, 0.45, 3.42], [5.45, -0.27, 3.32]);
    wing(red, [5.43, 0.24, 2.88], [5.64, 0.48, 3.17], [5.64, 0.45, 3.42], [5.42, 0.19, 3.1]);
    for (let i = 0; i < 3; i++) {
      const x = 2.12 + i * 0.18;
      wing(
        alloy,
        [x, 0.2, 0.42 + i * 0.14],
        [x + 0.09, 0.2, 0.48 + i * 0.14],
        [x + 0.07, 0.17, 1.19 + i * 0.1],
        [x, 0.17, 1.15 + i * 0.1]
      );
    }
    // Canted tailplanes with a contrasting leading edge.
    wing(dark, [1.32, 0.29, 0.36], [2.32, 1.65, 2.14], [2.29, 1.6, 2.75], [1.34, 0.32, 2.17]);
    wing(red, [1.33, 0.31, 0.32], [2.33, 1.67, 2.12], [2.32, 1.65, 2.48], [1.33, 0.32, 1.02]);
    wing(bone, [1.85, 1.01, 1.51], [2.12, 1.39, 1.95], [2.12, 1.39, 2.62], [1.85, 1.02, 2.45]);
    const x = side * 1.41;
    loft(
      x,
      [
        [-2.25, 0.07, 0.04, 0.1, 0.12],
        [-0.85, 0.52, -0.23, 0.15, 0.44],
        [1.57, 0.64, -0.43, 0.18, 0.52],
        [2.38, 0.54, -0.4, 0.07, 0.35],
      ],
      [dark, alloy, bone, white, dark, black]
    );
    loft(
      x,
      [
        [1.81, 0.614, -0.365, 0.19, 0.5],
        [2.04, 0.588, -0.378, 0.14, 0.461],
      ],
      [dark, red, red, red, dark, black]
    );
    loft(
      x,
      [
        [2.3, 0.52, -0.38, 0.08, 0.34],
        [2.77, 0.43, -0.32, 0.02, 0.26],
      ],
      [black, alloy, dark, alloy, black, black]
    );
    loft(
      x,
      [
        [2.76, 0.35, -0.26, 0.02, 0.2],
        [2.8, 0.35, -0.26, 0.02, 0.2],
      ],
      [blue, blue, blue, blue, blue, blue]
    );
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  body.add(
    new T.Mesh(
      geo,
      new T.ShaderMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        vertexShader: `
      varying vec3 paint, n, eye;
      void main(){
        paint=color;
        n=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
        fragmentShader: `
      varying vec3 paint,n,eye;
      void main(){
        vec3 v=normalize(eye);
        vec3 normal=faceforward(normalize(n),-v,normalize(n));
        vec3 key=normalize(vec3(-.85,1.,-.34));
        float light=max(0.,dot(normal,key));
        vec3 col=paint*(vec3(.26,.36,.58)+vec3(1.22,.99,.74)*light);
        float spec=pow(max(0.,dot(reflect(-v,normal),key)),12.);
        col+=vec3(1.,.71,.44)*spec*.78;
        col+=vec3(.14,.24,.29)*pow(1.-abs(dot(v,normal)),4.);
        if(paint.g>.7 && paint.r<.12) col=vec3(.3,1.,1.);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
      })
    )
  );

  // Plumes and lens glow are drawn analytically on small additive quads.
  const plane = new T.PlaneGeometry(1, 1);
  function plume(x, y, z, width, length, flare) {
    const mesh = new T.Mesh(
      plane,
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        defines: { FLARE: flare ? 1 : 0 },
        vertexShader: `varying vec2 v;
        void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `
        varying vec2 v;
        uniform float clock,rush;
        void main(){
          float x=abs(v.x-.5)*2.;
          #if FLARE == 1
            float d=length(v-.5)*2.;
            float f=exp(-5.*d)+exp(-26.*abs(v.y-.5)-4.*x)*.58;
            vec3 light=vec3(.09,.64,1.)*f*2.1+vec3(.7,1.,1.)*exp(-d*d*75.);
          #else
            float y=1.-v.y;
            float f=exp(-x*x*10.)*pow(1.-y,2.)*(1.2+rush*.6+.09*sin(y*22.-clock*32.));
            vec3 light=vec3(.03,.53,1.)*f + vec3(.4,1.,1.)*exp(-x*x*60.-y*9.);
          #endif
          gl_FragColor=vec4(light,1.);
        }`,
      })
    );
    mesh.position.set(x, y, z);
    mesh.scale.set(width, length, 1);
    if (!flare) mesh.rotation.x = -Math.PI / 2;
    body.add(mesh);
  }
  for (const side of [-1, 1]) {
    plume(side * 1.41, 0, 2.86, 4.8, 2.7, true);
    plume(side * 1.41, 0, 8.8, 2.1, 12, false);
    plume(side * 5.51, -0.17, 8.25, 0.28, 10, false);
  }
  return body;
}
