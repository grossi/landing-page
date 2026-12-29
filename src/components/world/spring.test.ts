import { describe, expect, it } from 'vitest';
import { Spring } from './spring';

const run = (spring: Spring, seconds: number, step: number) => {
  for (let time = 0; time < seconds - 1e-9; time += step) spring.step(step);
};

describe('a spring', () => {
  it('arrives without overshooting, and then rests', () => {
    const spring = new Spring(0, 5);
    spring.target = 1;
    let last = 0;
    for (let i = 0; i < 300; i++) {
      spring.step(1 / 60);
      expect(spring.value).toBeGreaterThanOrEqual(last);
      expect(spring.value).toBeLessThanOrEqual(1);
      last = spring.value;
    }
    expect(spring.resting).toBe(true);
    expect(spring.value).toBe(1);
  });

  it('takes the same time at any frame rate', () => {
    const at = [1 / 120, 1 / 60, 1 / 10].map((step) => {
      const spring = new Spring(0, 5);
      spring.target = 1;
      run(spring, 0.5, step);
      return spring.value;
    });
    expect(at[1]).toBeCloseTo(at[0], 6);
    expect(at[2]).toBeCloseTo(at[0], 6);
  });

  it('turns round without a jump in place or speed', () => {
    const spring = new Spring(0, 5);
    spring.target = 1;
    run(spring, 0.2, 1 / 60);
    const { value, velocity } = spring;
    spring.target = 0;
    spring.step(1 / 1000);
    expect(spring.value).toBeCloseTo(value, 1);
    expect(spring.velocity).toBeCloseTo(velocity, 1);
    run(spring, 4, 1 / 60);
    expect(spring.value).toBe(0);
  });

  it('stays where a finger holds it', () => {
    const spring = new Spring(0, 5);
    spring.target = 1;
    spring.held = true;
    spring.value = 0.4;
    run(spring, 1, 1 / 60);
    expect(spring.value).toBe(0.4);
    expect(spring.resting).toBe(false);
  });
});
