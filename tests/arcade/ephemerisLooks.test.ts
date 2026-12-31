import { describe, expect, it } from 'vitest';
import { MIX } from '../../public/arcade/ephemeris/calls.js';
import { createRehearsal } from '../../public/arcade/ephemeris/rehearse.js';
import { looksOf } from '../../public/arcade/ephemeris/table.js';

const mixes = (key: string) => looksOf(key).filter(([into]: [string, number]) => into === 'picture').map(([, mix]: [string, number]) => mix);

describe('the ways EPHEMERIS draws with a program', () => {
  it('has none that is made both solid and blended: each is compiled, and the first flight waits for it', () => {
    const shared = ['star', 'moon', 'rock', 'slab', 'craft', 'rings', 'hole', 'ship'];
    const own = [0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap((kind) => ['ground', 'groundNear', 'groundDeep', 'groundFuller', 'groundMeets', 'flood', 'floodDeep'].map((name) => `${name}:${kind}`));
    for (const key of [...shared, ...own]) expect(mixes(key).includes(MIX.NONE) && mixes(key).includes(MIX.OVER), key).toBe(false);
  });
  it('makes no flood where the rules have none', () => { expect(looksOf('flood:7')).toEqual([]); });
  it('blends what asks to be solid where it is only made blended, and leaves the rest as asked', () => {
    const { wayOf } = createRehearsal({}, {});
    const tried = (key: string) => ({ key, looks: { picture: mixes(key).reduce((all: number, mix: number) => all | (1 << mix), 0) } });
    expect(wayOf(tried('moon'), MIX.NONE)).toBe(MIX.OVER);
    expect(wayOf(tried('ground:3'), MIX.NONE)).toBe(MIX.OVER);
    expect(wayOf(tried('groundNear:3'), MIX.NONE)).toBe(MIX.NONE);
    expect(wayOf(tried('scenery:3'), MIX.NONE)).toBe(MIX.NONE);
    expect(wayOf(tried('moon'), MIX.OVER)).toBe(MIX.OVER);
    expect(wayOf(tried('flare'), MIX.ADD)).toBe(MIX.ADD);
  });
});
