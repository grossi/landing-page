// What the tools and checks share, in Node and without a browser: their arguments, picking
// by name, saying how a check went, and the names of the seven worlds.

export const WORLDS = ['ALKMIR-1', 'CALRHO-2', 'IMBORA-3', 'ZEPHVEL-4', 'TAUALK-5', 'MIRKHE-6', 'ORACAL-7'];

/** What was asked for, less the options that have been taken out of it. */
export const args = process.argv.slice(2);
/** Takes `--name value` out: the value, or `usual` where it is not given. */
export const option = (name, usual) => { const i = args.indexOf(name); return i < 0 ? usual : args.splice(i, 2)[1]; };
/** Takes `--name` out: whether it is given. */
export const flag = (name) => { const i = args.indexOf(name); return i >= 0 && !!args.splice(i, 1); };
/** Whether a name has one of `parts` in it. Where there are none, all are meant. */
export const picked = (name, parts = args) => !parts.length || parts.some((part) => name.includes(part));

/** How many checks have failed so far. */
export let failed = 0;
export const say = (ok, text) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
export const finish = () => process.exit(failed ? 1 : 0);
