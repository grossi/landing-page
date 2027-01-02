// How large each shader of a world is once all its functions are written out where they are called, in lines of SPIR-V:
//   node tools/sizes.mjs [--than OTHER] [--most 11000] [name ...]
// Direct3D's compiler does that, and takes seconds for what the Mac has done in no time: groundFuller:7 had 18,700 lines,
// and took 43 s on a PC that made two more beside it. OTHER is the folder of another copy of the game, to compare with.
// And how deep its expressions are nested, and whether one chooses a matrix by `? :`: on such that compiler runs out of stack, and Chrome on
// Windows then has no picture any more (#142). Needs glslang and spirv-tools; no browser.
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { finish, option, picked, say } from './common.mjs';

const other = option('--than'), most = Number(option('--most', 11000)), here = resolve(import.meta.dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'sizes-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const run = (what, ...rest) => new Promise((done, fail) => execFile(what, rest, { maxBuffer: 1e9 }, (error, out) => (error ? fail(new Error(`${what}: ${out || error.message}`.slice(0, 900))) : done(out))));

/** The shaders of a copy of the game, by key: both texts of each. */
async function textsOf(root) {
  const web = pathToFileURL(join(resolve(root), 'web/')), { programsOf } = await import(new URL('shaders/world.js', web)), { worlds } = await import(new URL('worlds/index.js', web)), out = new Map();
  worlds.forEach((w, kind) => { for (const [name, texts] of Object.entries(programsOf(w))) if (picked(`${name}:${kind}`)) out.set(`${name}:${kind}`, texts); });
  return out;
}
let n = 0;
/** How deep the expressions of a shader are nested, and how many of its choices are of matrices, out of the tree that glslang prints. */
function nestingOf(tree) {
  let deep = 0, matrices = 0;
  for (const line of tree.split('\n')) {
    const [, by, what] = /^[0-9:?]+( +)(\S.*)$/.exec(line) ?? [];
    if (!by) continue;
    deep = Math.max(deep, by.length >> 1);
    if (what.includes('Test condition and select') && what.includes('matrix')) matrices++;
  }
  return { deep, matrices };
}
/** What the second of them, the fragment shader, is like: `lines`, `deep` and `matrices`. The first is only asked whether it is right. */
async function sizeOf(texts) {
  const at = join(dir, `${n++}`);
  for (const [i, stage] of ['vert', 'frag'].entries()) {
    writeFileSync(`${at}.${stage}`, texts[i].replace('#version 300 es\n', '#version 310 es\n#define REVERSED\n'));
    await run('glslang', '-G', '--aml', '--amb', '-S', stage, '-o', `${at}.spv`, `${at}.${stage}`);
  }
  await run('spirv-opt', '-O', `${at}.spv`, '-o', `${at}.o`);
  return { lines: (await run('spirv-dis', '--no-color', `${at}.o`)).split('\n').length - 1, ...nestingOf(await run('glslang', '-i', '-S', 'frag', `${at}.frag`)) };
}
/** Four at a time. */
async function sizesOf(texts) {
  const left = [...texts], out = new Map();
  await Promise.all(Array.from({ length: 4 }, async () => { for (let one; (one = left.shift());) out.set(one[0], await sizeOf(one[1])); }));
  return out;
}
const now = await sizesOf(await textsOf(here)), before = other ? await sizesOf(await textsOf(other)) : null;
const was = (key) => before?.get(key), list = [...now].sort((a, b) => Math.max(b[1].lines, was(b[0])?.lines ?? 0) - Math.max(a[1].lines, was(a[0])?.lines ?? 0));
const told = (key, what) => `${before ? `${String(was(key)?.[what] ?? '-').padStart(6)} -> ` : ''}${String(now.get(key)[what]).padStart(6)}`;
for (const [key, it] of before ? list.filter(([k, l]) => was(k)?.lines !== l.lines || was(k).deep !== l.deep) : list.slice(0, 30)) console.log(`${key.padEnd(20)} ${told(key, 'lines')} lines, nested ${told(key, 'deep')}`);
const none = (bad, text) => say(!bad.length, `${text}${bad.length ? `: ${bad.map(([key, it]) => `${key} ${it.lines}, ${it.deep}`).join('; ')}` : ''}`);
none(list.filter(([, it]) => it.lines > most), `none of ${now.size} has over ${most} lines`);
none(list.filter(([, it]) => it.matrices), 'none chooses between matrices');
if (before) none(list.filter(([key, it]) => it.deep > (was(key)?.deep ?? 0)), 'none is nested deeper than it was');
finish();
