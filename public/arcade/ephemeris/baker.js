// A worker with the Blood module to itself: samples a planet's ground, a face of its
// skin or a few blocks round the ship at a time, and makes the models of its worlds.
const { instance } = await WebAssembly.instantiateStreaming(fetch(new URL('./ephemeris.wasm', import.meta.url)), {});
const e = instance.exports;
e.__wasm_call_ctors?.();
let room = 0, a = 0, b = 0, ground = 0, of = null;
let head = 0;
/** The models of one part of a world: see src/kit.blood. */
function kit([kind, part]) {
  head ||= e.blood_alloc(32, 16) >>> 0;
  const made = e.eph_kit(kind, part), meshes = [];
  while (e.eph_kit_next(made, head, 4)) {
    const [id, words, reach, cell] = new Float64Array(e.memory.buffer, head, 4), at = e.blood_alloc(words * 4, 16) >>> 0;
    e.eph_kit_take(made, at, words);
    meshes.push({ id, reach, cell, bytes: new Uint8Array(e.memory.buffer, at, words * 4).slice() });
    e.blood_free(at, words * 4);
  }
  e.eph_kit_free(made);
  postMessage({ meshes }, meshes.map((m) => m.bytes.buffer));
}
onmessage = ({ data: { kit: wanted, planet: p, face, blocks, half, size, mips } }) => {
  if (wanted) return kit(wanted);
  // most jobs are for the planet the last one was for
  if (of !== p.tag) {
    if (ground) e.eph_baker_free(ground);
    ground = e.eph_baker(p.seed, p.kind, p.home, p.radius);
    of = p.tag;
  }
  let bytes = 0;
  for (let m = 0; m < mips; m++) bytes += (size >> m) ** 2 * 4;
  if (bytes > room) {
    if (room) { e.blood_free(a, room); e.blood_free(b, room); }
    room = bytes;
    a = e.blood_alloc(room, 16) >>> 0;
    b = e.blood_alloc(room, 16) >>> 0;
  }
  const made = blocks.map(({ s, t }) => {
    e.eph_bake(ground, face, s, t, half, size, 0, size, mips, a, bytes, b, bytes);
    return [a, b].map((at) => new Uint8Array(e.memory.buffer, at, bytes).slice());
  });
  postMessage({ made }, made.flat().map((v) => v.buffer));
};
postMessage({ job: null });
