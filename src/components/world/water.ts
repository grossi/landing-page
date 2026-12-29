import { camera, clamp, onPhone, pose, smooth, type Pose } from './camera';
import { createKoi, GIRTH, SEGMENTS, swim, BODY } from './koi';
import * as shaders from './shaders';

export interface Shore {
  image: HTMLImageElement;
  /** left, top, width and height of its picture on the screen */
  box: [number, number, number, number];
}

export interface WaterArt {
  water: HTMLImageElement;
  koi: HTMLImageElement[];
  lotus: HTMLImageElement;
  lilies: HTMLImageElement;
  raft: HTMLImageElement;
}

export interface Water {
  draw(seconds: number): void;
  resize(width: number, height: number): void;
  touch(x: number, y: number): void;
  setWater(image: HTMLImageElement): void;
  /** Have the picture of a shore ready before it is needed. */
  warm(image: HTMLImageElement): void;
  /** The projects on the far shore: the one being left, the next, and how far the view has gone. */
  shore: { near?: Shore; next?: Shore; wipe: number };
  scroll: number;
  dispose(): void;
}

const DRIFTERS = 74;
const RINGS = 12;

export function createWater(
  canvas: HTMLCanvasElement,
  art: WaterArt,
  lost: () => void
): Water | null {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
    // Without a GPU this would be slower than the plain painting.
    failIfMajorPerformanceCaveat: true,
  });
  if (!context) return null;
  const gl = context;

  function program(vertex: string, fragment: string) {
    const made = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS) && !gl.isContextLost()) {
      const [a, b] = gl.getAttachedShaders(made)!;
      console.error(
        gl.getProgramInfoLog(made),
        gl.getShaderInfoLog(a),
        gl.getShaderInfoLog(b)
      );
      return null;
    }
    const places = new Map<string, WebGLUniformLocation | null>();
    return {
      made,
      u(name: string) {
        if (!places.has(name))
          places.set(name, gl.getUniformLocation(made, name));
        return places.get(name)!;
      },
      a: (name: string) => gl.getAttribLocation(made, name),
    };
  }
  const water = program(shaders.WATER_VERTEX, shaders.WATER_FRAGMENT);
  const fish = program(shaders.KOI_VERTEX, shaders.KOI_FRAGMENT);
  const pad = program(shaders.PAD_VERTEX, shaders.PAD_FRAGMENT);
  const drift = program(shaders.DRIFT_VERTEX, shaders.DRIFT_FRAGMENT);
  if (!water || !fish || !pad || !drift) return null;

  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const DEEP = [3, 38, 46, 255];
  /** A picture that did not load becomes one pixel of `empty`. */
  function texture(
    image: HTMLImageElement | null,
    wrap: number = gl.CLAMP_TO_EDGE,
    empty = [0, 0, 0, 0]
  ) {
    const made = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, made);
    if (image?.naturalWidth)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image
      );
    else
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(empty)
      );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (sharp)
      gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return made;
  }
  let surface = texture(art.water, gl.MIRRORED_REPEAT, DEEP);
  const skins = art.koi.map((image) => texture(image));
  const lotus = texture(art.lotus);
  const lilies = texture(art.lilies);
  const raft = texture(art.raft);
  const blank = texture(null, gl.CLAMP_TO_EDGE, DEEP);
  const shores = new Map<HTMLImageElement, WebGLTexture>();
  function shoreTexture(image?: HTMLImageElement) {
    if (!image?.complete || !image.naturalWidth) return blank;
    let made = shores.get(image);
    if (!made) shores.set(image, (made = texture(image)));
    return made;
  }

  function buffer(data: BufferSource, usage: number = gl.STATIC_DRAW) {
    const made = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, made);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return made;
  }
  function attribute(
    at: number,
    size: number,
    stride = 0,
    offset = 0,
    divisor = 0
  ) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(at, divisor);
  }
  const corners = buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
  const vaos = {
    water: gl.createVertexArray()!,
    pad: gl.createVertexArray()!,
    drift: gl.createVertexArray()!,
  };
  gl.bindVertexArray(vaos.water);
  attribute(water.a('aCorner'), 2);
  gl.bindVertexArray(vaos.pad);
  attribute(pad.a('aCorner'), 2);
  gl.bindVertexArray(vaos.drift);
  attribute(drift.a('aCorner'), 2);
  const seeds = new Float32Array(DRIFTERS * 4);
  for (let i = 0; i < DRIFTERS; i++) {
    seeds[i * 4] = (i * 0.618034 + 0.035) % 1;
    seeds[i * 4 + 1] =
      (((i * 0.367879 + 0.152 + 0.12 * Math.sin(i * 14.2)) % 1) + 1) % 1;
    seeds[i * 4 + 2] = i;
    seeds[i * 4 + 3] = (i * 0.7548) % 1;
  }
  const seedBuffer = buffer(seeds);
  attribute(drift.a('aSeed'), 4, 0, 0, 1);

  // Each cross section of a koi is used twice, for its two edges.
  const koi = createKoi(window.innerWidth < window.innerHeight);
  const body = new Float32Array((SEGMENTS + 1) * 2 * 4);
  const sides = new Float32Array((SEGMENTS + 1) * 2 * 3);
  const ribs = koi.map(() => {
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const spine = buffer(body, gl.DYNAMIC_DRAW);
    attribute(fish.a('aSpine'), 4);
    const edge = buffer(sides, gl.DYNAMIC_DRAW);
    attribute(fish.a('aUv'), 3);
    return { vao, spine, edge };
  });
  gl.bindVertexArray(null);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let width = 0;
  let height = 0;
  let ratio = 1;
  let quality = 1;
  let slow = 0;
  let capped = false;
  let time = 0;
  let disposed = false;
  const rings = new Float32Array(RINGS * 4);
  let ring = 0;
  const rises = [2.2, 4.1];

  function setResolution() {
    ratio =
      Math.min(devicePixelRatio, 2, Math.sqrt(2_600_000 / (width * height))) *
      quality;
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    // Setting a size, even the same one, makes the browser clear the canvas.
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  }
  function drop(x: number, y: number, strength: number) {
    rings.set([x, y, 0, strength], (ring++ % RINGS) * 4);
  }
  function view(p: NonNullable<ReturnType<typeof program>>, at: Pose) {
    gl.useProgram(p.made);
    gl.uniform2f(p.u('uSize'), width, height);
    gl.uniform4f(
      p.u('uPose'),
      at.f,
      at.d,
      Math.sin(at.tilt),
      Math.cos(at.tilt)
    );
    gl.uniform2f(p.u('uAt'), at.x, at.z);
    gl.uniform1f(p.u('uTime'), time);
    gl.uniform1f(p.u('uDive'), camera.dive.value);
    gl.uniform1f(p.u('uRead'), camera.read.value);
    gl.uniform1f(
      p.u('uDusk'),
      self.shore.near ? smooth(0.02, 0.96, camera.lift.value) : 0
    );
    gl.uniform1f(p.u('uHaze'), clamp(camera.haze.value));
    gl.uniform1f(p.u('uNarrow'), width < 951 ? 1 : 0);
    gl.uniform1f(p.u('uScroll'), self.scroll);
    gl.uniform1f(p.u('uRatio'), ratio);
    gl.uniform2f(p.u('uScreen'), width, height);
    gl.uniform1f(p.u('uSeen'), 1 - smooth(0.76, 0.93, camera.lift.value));
  }
  function bind(
    unit: number,
    made: WebGLTexture,
    place: WebGLUniformLocation | null
  ) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.uniform1i(place, unit);
  }

  const self: Water = {
    shore: { wipe: -1 },
    scroll: 0,
    setWater(image) {
      gl.deleteTexture(surface);
      surface = texture(image, gl.MIRRORED_REPEAT, DEEP);
    },
    warm: shoreTexture,
    resize(w, h) {
      width = w;
      height = h;
      if (w && h) setResolution();
    },
    touch(x, y) {
      const at = pose(width, height);
      if (at.tilt > 0.4) return;
      const scale = at.d / at.f;
      const px = (x - width / 2) * scale + at.x;
      const py = (height / 2 - y) * scale + at.z;
      drop(px, py, 0.8);
      // A koi close to a touch darts off.
      for (const one of koi) {
        const near = Math.hypot(one.spine[0] - px, -one.spine[1] - py);
        if (near < 210)
          one.hurry = Math.min(1.5, one.hurry + 1.2 * (1 - near / 210) + 0.3);
      }
    },
    draw(seconds) {
      if (disposed || !width || !height || gl.isContextLost()) return;
      // Give up sharpness only after sustained misses. A battery saver allows
      // 30 frames a second however little there is to draw. If less to draw
      // did not help, that is what this is: be sharp again and stay so.
      slow =
        seconds > (capped ? 0.036 : 0.0255) ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 14) {
        if (quality > (seconds < 0.036 ? 0.7 : 0.5)) quality *= 0.8;
        else if (!capped && seconds < 0.036) {
          capped = true;
          quality = 1;
        }
        slow = 0;
        setResolution();
      }
      time += seconds;
      const at = pose(width, height);
      const lift = camera.lift.value;
      const tall = width < height ? 1 : 0;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // Leave out the rows above the horizon.
      if (at.horizon > 0) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(
          0,
          0,
          canvas.width,
          Math.max(0, Math.ceil((height - at.horizon + 2) * ratio))
        );
      }

      for (let i = 0; i < RINGS; i++) {
        rings[i * 4 + 2] += seconds;
        if (rings[i * 4 + 2] > 3.6) rings[i * 4 + 3] = 0;
      }
      view(water, at);
      gl.uniform1f(water.u('uHorizon'), at.horizon);
      gl.uniform1f(water.u('uUnder'), width < 951 && !onPhone() ? 1 : 0);
      gl.uniform1f(water.u('uShow'), self.shore.near ? 1 : 0);
      gl.uniform1f(water.u('uWipe'), self.shore.next ? self.shore.wipe : -1);
      gl.uniform4fv(water.u('uRings'), rings);
      gl.uniform4fv(water.u('uNearBox'), self.shore.near?.box ?? [0, 0, 1, 1]);
      gl.uniform4fv(water.u('uNextBox'), self.shore.next?.box ?? [0, 0, 1, 1]);
      bind(0, surface, water.u('uWater'));
      bind(1, shoreTexture(self.shore.near?.image), water.u('uNear'));
      bind(2, shoreTexture(self.shore.next?.image), water.u('uNext'));
      gl.bindVertexArray(vaos.water);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // What floats is gone before the titles stand where it was.
      const seen = 1 - smooth(0.76, 0.93, lift);
      if (seen <= 0) return;
      // Koi: first their shadows on the bottom, then the fish.
      koi.forEach((one, i) => {
        swim(one, i, width, height, seconds, time, koi[0]);
        for (let s = 0; s <= SEGMENTS; s++) {
          const from = s * 4;
          for (let side = 0; side < 2; side++) {
            const v = (s * 2 + side) * 4;
            for (let k = 0; k < 4; k++) body[v + k] = one.spine[from + k];
            const e = (s * 2 + side) * 3;
            sides[e] = s / SEGMENTS;
            sides[e + 1] = side * 2 - 1;
            sides[e + 2] = ((one.length / BODY) * GIRTH) / 2;
          }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, ribs[i].spine);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, body);
        gl.bindBuffer(gl.ARRAY_BUFFER, ribs[i].edge);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, sides);
        rises[i] -= seconds;
        if (rises[i] < 0) {
          rises[i] = 3.2 + 2.4 * Math.abs(Math.sin(time * 3.7 + i));
          drop(one.spine[0], -one.spine[1], 0.42);
        }
      });
      view(fish, at);
      for (const shade of [0.5, 0]) {
        const scale = Math.min(width / 1440, height / 900) + 0.25;
        gl.uniform1f(fish.u('uShade'), shade);
        gl.uniform1f(fish.u('uSoft'), shade ? 3.4 : 0);
        gl.uniform2f(
          fish.u('uShift'),
          shade ? 12 * scale : 0,
          shade ? -30 * scale : 0
        );
        koi.forEach((_, i) => {
          bind(0, skins[i], fish.u('uSkin'));
          gl.bindVertexArray(ribs[i].vao);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
        });
      }

      view(drift, at);
      gl.uniform1f(drift.u('uScale'), Math.min(width / 880, height / 700, 1.5));
      gl.uniform1f(drift.u('uTall'), tall);
      gl.bindVertexArray(vaos.drift);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, DRIFTERS);

      // The pads lie on top, in the same corners as the painting. More of
      // them float further out, where the camera only looks while it moves.
      view(pad, at);
      gl.bindVertexArray(vaos.pad);
      const sway = (offset: number) => 0.012 * Math.sin(time * 0.45 + offset);
      const top = tall ? width * 0.45 : Math.min(width * 0.245, height * 0.39);
      const low = tall ? width * 0.44 : Math.min(width * 0.292, height * 0.465);
      const right = width / 2 + (tall ? width * 0.02 : 2);
      const left = -width / 2 - (tall ? width * 0.05 : 3);
      const bottom = height / 2 + (tall ? width * 0.09 : 3);
      // The pads are whole, and lie so that the screen cuts them where the
      // painting did: 66 px off the top of one, 66 px off the left of the other.
      const k = top / 350;
      const l = low / 418;
      const pads: [
        image: WebGLTexture,
        x: number,
        y: number,
        width: number,
        height: number,
        pivotX: number,
        pivotY: number,
        angle: number,
        flip: number,
      ][] = [
        [
          lotus,
          right - 350 * k,
          -height / 2 - 2 - 66 * k,
          454 * k,
          516 * k,
          350 / 454,
          66 / 516,
          sway(0),
          0,
        ],
        [
          lilies,
          left - 66 * l,
          bottom - 450 * l,
          484 * l,
          570 * l,
          66 / 484,
          450 / 570,
          sway(2),
          0,
        ],
      ];
      if (at.tilt > 0.1)
        pads.push(
          [
            raft,
            width * 0.2,
            -height * 1.02,
            top,
            top * 0.77,
            0.5,
            0.5,
            sway(4) * 2,
            0,
          ],
          [
            raft,
            -width * 0.56,
            -height * 1.34,
            top * 1.1,
            top * 0.85,
            0.5,
            0.5,
            sway(5) * 2,
            1,
          ],
          [
            raft,
            width * 0.7,
            -height * 2.1,
            top * 1.2,
            top * 0.92,
            0.5,
            0.5,
            sway(1) * 2,
            1,
          ],
          [
            raft,
            -width * 0.9,
            -height * 2.6,
            top * 1.1,
            top * 0.85,
            0.5,
            0.5,
            sway(3) * 2,
            0,
          ]
        );
      for (const [image, x, y, w, h, px, py, angle, flip] of pads) {
        gl.uniform4f(pad.u('uBox'), x, y, w, h);
        gl.uniform3f(pad.u('uSway'), px, py, angle);
        gl.uniform1f(pad.u('uFlip'), flip);
        bind(0, image, pad.u('uSkin'));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener('webglcontextlost', onLost);
      for (const made of [
        surface,
        ...skins,
        lotus,
        lilies,
        raft,
        blank,
        ...shores.values(),
      ])
        gl.deleteTexture(made);
      for (const made of [
        corners,
        seedBuffer,
        ...ribs.flatMap((r) => [r.spine, r.edge]),
      ])
        gl.deleteBuffer(made);
      for (const made of [...Object.values(vaos), ...ribs.map((r) => r.vao)])
        gl.deleteVertexArray(made);
      for (const p of [water, fish, pad, drift]) gl.deleteProgram(p.made);
    },
  };
  function onLost(event: Event) {
    event.preventDefault();
    lost();
  }
  canvas.addEventListener('webglcontextlost', onLost);
  return self;
}
