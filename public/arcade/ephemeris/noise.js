// The noise that every shader reads: a flat one, and a block of it for whatever is cloudy.
import { UNITS, bind, filter } from './calls.js';

export function createNoise(gl) {
  const atlas = gl.createTexture();
  const use = () => bind(gl, UNITS.atlas, gl.TEXTURE_2D, atlas);
  return {
    use,
    /** Takes the game's own: two neighbouring slices in each texel. */
    take(values) {
      const size = 256, data = new Uint8Array(size * size * 2);
      for (let i = 0; i < size * size; i++) data[i * 2] = values[i] * 256;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data[(y * size + x) * 2 + 1] = data[(((y + 17) % size) * size + ((x + 37) % size)) * 2];
      use();
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, size, size, 0, gl.RG, gl.UNSIGNED_BYTE, data);
      filter(gl, gl.TEXTURE_2D, gl.LINEAR);
    },
    /** Paints the block slice by slice, with the program for it. */
    paintBlock(p) {
      const size = 96, into = gl.createFramebuffer(), block = gl.createTexture();
      bind(gl, UNITS.gas, gl.TEXTURE_3D, block);
      gl.texStorage3D(gl.TEXTURE_3D, 7, gl.RGBA8, size, size, size);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.useProgram(p.program);
      gl.uniform1f(p.at.across, size);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, into);
      gl.viewport(0, 0, size, size);
      for (let z = 0; z < size; z++) {
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, block, 0, z);
        gl.uniform1f(p.at.slice, z + 0.5);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(into);
      gl.generateMipmap(gl.TEXTURE_3D);
    },
  };
}
