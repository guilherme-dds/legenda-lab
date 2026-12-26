import { describe, expect, it } from 'vitest';
import type { Caption } from './types';
import { animateWord, fadeAfterEnd, spokenWordIndex } from './word-animation';

const caption = (starts: number[], end: number): Caption => ({
  id: 'c',
  start: starts[0] ?? 0,
  end,
  words: starts.map((start, i) => ({ id: `${i}`, text: 'a', start, end: start + 0.3 })),
});
const roomy = caption([1, 1.5, 2], 5);

describe('spokenWordIndex', () => {
  it('stays on the last spoken word during pauses', () => {
    expect([0.9, 1, 1.45, 1.5, 4].map((time) => spokenWordIndex(roomy, time))).toEqual([
      -1, 0, 0, 1, 2,
    ]);
  });
});

describe('animateWord', () => {
  it('hides a word until it is spoken', () => {
    expect(animateWord(roomy, 1, 1.49).opacity).toBe(0);
  });

  it('zooms in and settles at full size', () => {
    const early = animateWord(roomy, 0, 1.1);
    expect(early.opacity).toBe(1);
    expect(early.scale).toBeGreaterThan(0.9);
    expect(early.scale).toBeLessThan(1);
    expect(animateWord(roomy, 0, 1.4)).toEqual({ opacity: 1, scale: 1 });
  });

  it('fades words out in reading order and finishes with the caption', () => {
    const at = (time: number) => [0, 1, 2].map((i) => animateWord(roomy, i, time).opacity);
    expect(at(3.6)).toEqual([1, 1, 1]);
    const [first = 0, second = 0, third = 0] = at(4.2);
    expect(first).toBeLessThan(second);
    expect(second).toBeLessThan(third);
    at(5).forEach((opacity) => expect(opacity).toBeCloseTo(0));
  });

  it('squeezes the exit when the next caption is close', () => {
    const tight = caption([0, 0.5, 1], 1.2);
    expect(animateWord(tight, 0, 0.99).opacity).toBe(1);
    expect(animateWord(tight, 2, 1.09).opacity).toBe(1);
    [0, 1, 2].forEach((i) => expect(animateWord(tight, i, 1.2).opacity).toBeCloseTo(0));
  });

  it('uses the extra time when the caption may outlast its end', () => {
    const tight = caption([0, 0.5, 1], 1.2);
    expect(animateWord(tight, 2, 1.2, 2).opacity).toBe(1);
    expect(animateWord(tight, 2, 2, 2).opacity).toBeCloseTo(0);
  });

  it('never returns invalid numbers when the last word has no room', () => {
    const { opacity, scale } = animateWord(caption([0, 1], 1), 1, 1);
    expect(Number.isFinite(opacity) && Number.isFinite(scale)).toBe(true);
  });
});

describe('fadeAfterEnd', () => {
  it('fades only past the end of the caption', () => {
    expect(fadeAfterEnd(roomy, 4.9, 5.4).opacity).toBe(1);
    expect(fadeAfterEnd(roomy, 5.2, 5.4).opacity).toBeCloseTo(0.5);
    expect(fadeAfterEnd(roomy, 4.9, 5).opacity).toBe(1);
  });
});
