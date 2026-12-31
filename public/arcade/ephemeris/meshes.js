// The meshes on the GPU: those the game sends, the models of the worlds (kits.js) and the
// tiles of the ground. A mesh may be drawn once for each of a list, which is a mesh as well.
import { handDown } from './elders.js';
import { HEAD, MESH, PIECE_ROOM, TILE_FLOATS, TILE_INDEX, TILE_SLOTS } from './layout.js';
import { long } from './vectors.js';

const EACH_FRAME = new Set([MESH.DUST, MESH.DOTS, MESH.WAKE, MESH.FIRE, MESH.MIST, MESH.STEAM, MESH.ASH, MESH.SPARKS, MESH.LINES, MESH.ASH_TWO]); // the game sends them afresh every frame
// What the game calls a mesh's stride says what is in it. Two are lists: of things, and of plants (src/scatter.blood)
const TILES = 11, THINGS = 16, PLANTS = 7;
// how many floats there are to a point, and of each part: attribute, floats or how it is packed, offset in floats
const LAYOUTS = {
  3: { floats: 3, parts: [[0, 3, 0]] }, 4: { floats: 4, parts: [[0, 3, 0], [1, 1, 3]] }, 5: { floats: 5, parts: [[0, 3, 0], [1, 2, 3]] }, 8: { floats: 8, parts: [[0, 3, 0], [1, 3, 3], [2, 2, 6]] },
  [TILES]: { floats: 11, parts: [[0, 3, 0], [1, 3, 3], [2, 'normal', 6], [3, 2, 7], [4, 'normal', 9], [5, 'pair', 10], [6, 'halves', 7]] },
  kit: { floats: 6, parts: [[0, 3, 0], [1, 'color', 3], [2, 2, 4]] },
  [THINGS]: { floats: 16, list: true, parts: [[4, 3, 0], [5, 3, 3], [6, 3, 6], [7, 3, 9], [8, 4, 12]] },
  [PLANTS]: { floats: 8, list: true, parts: [[4, 3, 0], [5, 'halves', 3], [6, 1, 4], [7, 'turn', 5], [8, 'color', 7]] },
};

/** `kept` is what a renderer before this one had, by id: it is made again, and kept up to date. */
export function createMeshes(gl, kept) {
  const all = new Map(), sizes = new Map(), modes = [gl.TRIANGLES, gl.LINES, gl.POINTS];
  // how many numbers, their type, and whether they are shares of one
  const PACKED = { normal: [4, gl.INT_2_10_10_10_REV, true], pair: [2, gl.UNSIGNED_SHORT, true], color: [4, gl.UNSIGNED_BYTE, true], halves: [2, gl.HALF_FLOAT, false], turn: [4, gl.SHORT, true] };
  function attributes(stride) {
    const { floats, list, parts } = LAYOUTS[stride];
    for (const [at, what, from] of parts) {
      const [size, type, share] = PACKED[what] ?? [what, gl.FLOAT, false];
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, type, share, floats * 4, from * 4);
      if (list) gl.vertexAttribDivisor(at, 1);
    }
  }
  /** A new mesh, bound so that it can be filled. `lists` are the vertex arrays for it and each
   *  list it is drawn for, and `shapes` of a list the meshes that are drawn for it. */
  function begin(id, stride, more) {
    const m = { vao: LAYOUTS[stride].list ? null : gl.createVertexArray(), vbo: gl.createBuffer(), ibo: null, own: false, indexes: 0, points: 0, stride, lists: new Map(), shapes: new Set(), ...more };
    all.set(id, m);
    if (m.vao) {
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    }
    return m;
  }
  function free(id) {
    const m = all.get(id);
    kept.delete(id);
    if (!m) return;
    // the vertex array for a mesh and a list goes with whichever of them goes first
    for (const [list, vao] of m.lists) {
      gl.deleteVertexArray(vao);
      all.get(list)?.shapes.delete(m);
    }
    for (const shape of m.shapes) {
      gl.deleteVertexArray(shape.lists.get(id));
      shape.lists.delete(id);
    }
    if (m.vao) gl.deleteVertexArray(m.vao);
    gl.deleteBuffer(m.vbo);
    if (m.own) gl.deleteBuffer(m.ibo);
    all.delete(id);
  }
  /** Takes one mesh from the game; a stride of 0 frees it. `indexOf` is a mesh with the same triangles. */
  function upload(id, stride, verts, index, indexOf) {
    if (stride === 0) return free(id);
    let m = all.get(id);
    if (!m) {
      m = begin(id, stride);
      if (m.vao) {
        attributes(stride);
        if (index.length) {
          m.ibo = gl.createBuffer();
          m.own = true;
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
          m.indexes = index.length;
        } else if (indexOf) {
          const from = all.get(indexOf);
          m.ibo = from.ibo;
          m.indexes = from.indexes;
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
        }
        gl.bindVertexArray(null);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
    m.points = verts.length / LAYOUTS[stride].floats;
    // how far from its middle a list of things goes
    m.spread = 0;
    if (stride === THINGS) for (let i = 0; i + 11 < verts.length; i += 16) m.spread = Math.max(m.spread, long(verts, i + 9) + Math.max(long(verts, i), long(verts, i + 3), long(verts, i + 6)));
    if (!EACH_FRAME.has(id) && !(id >= MESH.PIECES && id < MESH.PIECES + PIECE_ROOM)) kept.set(id, [stride, verts.slice(), index.slice(), indexOf]);
  }
  /** A mesh drawn once for each of a list, or null if there is no such list. */
  function listed(m, id) {
    const list = all.get(id);
    if (!list) return null;
    let vao = m.lists.get(id);
    if (!vao) {
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      for (const one of [m, list]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, one.vbo);
        attributes(one.stride);
      }
      m.lists.set(id, vao);
      list.shapes.add(m);
    }
    return vao;
  }

  // the ground: one buffer of tiles, each refilled only when it changes
  const ground = begin(MESH.TERRAIN, TILES, { ibo: gl.createBuffer() });
  gl.bufferData(gl.ARRAY_BUFFER, TILE_SLOTS * TILE_FLOATS * 4, gl.DYNAMIC_DRAW);
  attributes(TILES);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ground.ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, TILE_SLOTS * TILE_INDEX * 4, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(null);
  for (const [id, mesh] of [...kept]) upload(id, ...mesh);

  return {
    all, ground, upload,
    /** How far the models reach, by their mesh. */
    sizes,
    tile(slot, verts) {
      gl.bindBuffer(gl.ARRAY_BUFFER, ground.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, slot * TILE_FLOATS * 4, handDown(verts));
    },
    stitch(slot, index) {
      gl.bindVertexArray(ground.vao);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, slot * TILE_INDEX * 4, index);
      gl.bindVertexArray(null);
    },
    /** Takes a piece of one of a world's models (kits.js). It is there once all of it is. */
    kitMesh({ id, bytes, reach, cell }, from, some, now) {
      let m = all.get(id);
      if (!m) {
        m = begin(id, 'kit', { points: bytes.byteLength / 24, reach, cell, born: -1 });
        sizes.set(id, reach);
        gl.bufferData(gl.ARRAY_BUFFER, bytes.byteLength, gl.STATIC_DRAW);
        attributes('kit');
        gl.bindVertexArray(null);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, from, bytes, from, some);
      if (from + some >= bytes.byteLength) m.born = now;
    },
    /** Lets go of those that `which(id, whether it is the coarsest)` picks. */
    kitDrop(which) {
      for (const [id, m] of [...all]) if (m.reach !== undefined && which(id, ![1, 2, 3].some((l) => (id % 4) + l < 4 && all.has(id + l)))) {
        free(id);
        sizes.delete(id);
      }
    },
    /** Draws the mesh of a draw, `count` points of it if that is given. */
    draw(d, at, count) {
      const m = all.get(d[at + HEAD.mesh]), mode = modes[d[at + HEAD.mode] & 3], list = d[at + HEAD.list];
      if (list > 0) {
        const vao = listed(m, list);
        if (!vao) return;
        gl.bindVertexArray(vao);
        gl.drawArraysInstanced(mode, 0, m.points, Math.min(d[at + HEAD.count], all.get(list).points));
        return;
      }
      gl.bindVertexArray(m.vao);
      if (m.ibo) gl.drawElements(mode, m.indexes, gl.UNSIGNED_INT, 0);
      else gl.drawArrays(mode, 0, count ?? m.points);
    },
  };
}
