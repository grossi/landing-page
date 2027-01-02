// The shaders, made ready without anyone waiting for them.
//
// A machine that has not seen them before takes ten seconds and more to make them
// all, and WebGL lets a page ask for one that is not done: the page then stands
// still until it is. A browser offers to close a page that does that. And a shader
// is only half made when it is linked. The other half is made when it is first
// drawn with, once for each kind of picture and each way of blending, and that
// holds up every picture for as long as it takes: 40 to 200 ms.
//
// So each is begun, looked in on without waiting, drawn with once where nobody
// sees it, in every way it will be, and given out only then. What is needed first is
// made first. A flight waits for the heavy ones, whose first draw would be felt, and
// the light ones are made behind it, one at a time. Where it has waited too long it
// begins without some of the heavy ones, and those are made behind it as well.
const LANES = 12; // how many are being linked at a time

/** `rehearse(program)` draws with a new one in every way it will be drawn with. */
export function createPrograms(gl, { prologue, units, rehearse }) {
  const side = gl.getExtension('KHR_parallel_shader_compile');
  const all = new Map();
  // keys not begun yet, in the order they are wanted; those being linked; those
  // linked but never drawn with; and those just drawn with, until `fence` is passed
  const line = [], linking = new Set(), linked = new Set();
  let trying = [], fence = null, since = 0, count = 0, foremost = 0, last = 0;

  function begin(p) {
    p.program = gl.createProgram();
    p.stages = [[gl.VERTEX_SHADER, p.source[0]], [gl.FRAGMENT_SHADER, p.source[1]]].map(([type, text]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text.replace('#version 300 es\n', prologue(text)));
      gl.compileShader(shader);
      gl.attachShader(p.program, shader);
      return shader;
    });
    gl.linkProgram(p.program);
    linking.add(p);
  }
  /** Learns the names of its uniforms. This asks, so only of one that is linked. False if there is nobody left to answer. */
  function learn(p) {
    if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return false;
      throw new Error(`shader ${p.key}: ${p.stages.map((s) => gl.getShaderInfoLog(s)).join('\n')} ${gl.getProgramInfoLog(p.program)}`);
    }
    p.at = {};
    for (let i = 0, n = gl.getProgramParameter(p.program, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(p.program, i).name.replace('[0]', '');
      p.at[name] = gl.getUniformLocation(p.program, name);
    }
    gl.useProgram(p.program);
    for (const [name, unit] of Object.entries(units)) if (p.at[name]) gl.uniform1i(p.at[name], unit);
    for (const s of p.stages) gl.deleteShader(s);
    p.stages = p.source = null;
    return true;
  }
  return {
    /** `sources` are pairs of texts by key, `isLight` says of a key whether its first draw is short. Nothing is made of them yet. */
    declare(sources, isLight = () => false) {
      for (const [key, source] of Object.entries(sources)) {
        all.set(key, { key, source, program: null, stages: null, at: null, ready: false, looks: {}, light: isLight(key), rank: last++ });
        line.push(key);
      }
    },
    /** These next, before all others, the first of them first. */
    want(keys) {
      const next = keys.filter((key) => { const i = line.indexOf(key); return i >= 0 && line.splice(i, 1); });
      line.unshift(...next);
      foremost -= keys.length;
      keys.forEach((key, i) => { const p = all.get(key); if (p) p.rank = foremost + i; });
    },
    has: (key) => all.has(key),
    /** The program, or null while it is not ready. Never waits. */
    get: (key) => { const p = all.get(key); return p?.ready ? p : null; },
    /** How many are ready, and of how many. */
    get done() { return count; },
    get of() { return all.size; },
    keys: () => all.keys(),
    /** Whether all are ready that a flight waits for: the heavy ones, and whatever `keys` names. */
    fit: (keys = []) => { for (const p of all.values()) if (!p.ready && (!p.light || keys.includes(p.key))) return false; return true; },
    /** How much of that there is, 0 to 1. */
    get fitness() { let done = 0, of = 0; for (const p of all.values()) if (!p.light) { of++; done += p.ready; } return of ? done / of : 1; },
    /** Goes on with them; for every frame, before it is drawn. `most` is how many
     *  may be drawn with for the first time: each can hold up a picture. With 0 none is begun either. */
    turn(most = 1) {
      // one that is gone answers no to everything, and no shader is to blame
      if (count === all.size || gl.isContextLost()) return;
      if (fence) {
        if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) return;
        gl.deleteSync(fence);
        fence = null;
        for (const p of trying) { p.ready = true; count++; }
        trying = [];
        // the frame after belongs to whoever has something to upload
        return;
      }
      while (most > 0 && line.length && linking.size < LANES) begin(all.get(line.shift()));
      for (const p of linking) {
        if (side && !gl.getProgramParameter(p.program, side.COMPLETION_STATUS_KHR)) continue;
        linking.delete(p);
        linked.add(p);
        if (!side) break; // nobody can say, so the page may have to wait, but for one at a time
      }
      trying = [...linked].sort((a, b) => a.rank - b.rank).slice(0, side ? most : Math.min(1, most));
      if (!trying.length) return;
      // all of the asking before any of the drawing: what is asked after a first draw waits for it
      // (it may be lost at any of these)
      for (const p of trying) { if (!learn(p)) return; linked.delete(p); }
      for (const p of trying) rehearse(p);
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      since = performance.now();
      gl.flush();
    },
    /** For how many ms the GPU has been at the last ones, 0 if it is done. Whoever
     *  sends it anything large meanwhile waits until it is, and the page with it. */
    get busy() { return fence ? performance.now() - since + 0.01 : 0; },
  };
}
