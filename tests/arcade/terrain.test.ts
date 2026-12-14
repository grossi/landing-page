import { expect, it } from 'vitest';
import { mountGame } from './harness';

it('horizon streams rows that still match world-space terrain after motion and reset', () => {
  const game = mountGame('horizon');
  game.run(`let samples = 0; const originalTerrain = terrainH;
    terrainH = (...args) => { samples++; return originalTerrain(...args); };`);
  for (let i = 1; i <= 60; i++) game.run(`travel = ${i}; updateTerrain();`);
  // 60 units exposes only eight rows, instead of sixty complete meshes.
  expect(game.run('samples')).toBe(8 * 53);
  for (const travel of [60, 400, 0]) {
    const maxError = game.run(`travel = ${travel}; updateTerrain();
      (() => { let error = 0; for (let i = 0; i < tPos.count; i++) {
        error = Math.max(error, Math.abs(tPos.getY(i) - originalTerrain(tPos.getX(i), tPos.getZ(i) + terrain.position.z - travel)));
      } return error; })()`);
    expect(maxError).toBeLessThan(1e-5);
  }
});
