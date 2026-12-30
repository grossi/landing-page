// The module the site serves is in the repository, for where the site is built
// there is no Blood. This makes sure that it was made from the sources beside it.
//   node checks/built.mjs [--write]     (build.sh writes; the site's tests read)
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url), record = new URL('built.json', root);
const hash = (files) => {
  const sum = createHash('sha256');
  for (const file of files) sum.update(`${file}\n`).update(readFileSync(new URL(file, root)));
  return sum.digest('hex');
};
const sources = readdirSync(new URL('src/', root), { recursive: true }).map((file) => `src/${file.replaceAll('\\', '/')}`).filter((file) => file.endsWith('.blood')).sort();

/** What is there now, and what was there when the module was last built. */
export const built = () => ({ now: { sources: hash(['package.blood', 'package.lock', ...sources]), module: hash(['web/ephemeris.wasm']) }, then: JSON.parse(readFileSync(record, 'utf8')) });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--write')) writeFileSync(record, `${JSON.stringify({ sources: hash(['package.blood', 'package.lock', ...sources]), module: hash(['web/ephemeris.wasm']) }, null, 2)}\n`);
  const { now, then } = built(), same = now.sources === then.sources && now.module === then.module;
  console.log(same ? 'the module is that of the sources' : 'the module is not that of the sources: run ./build.sh');
  process.exitCode = same ? 0 : 1;
}
