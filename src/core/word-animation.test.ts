import { describe, expect, it } from 'vitest';
import type { Caption } from './types';
import { animateWord, spokenWordIndex, wordExit } from './word-animation';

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
    expect(animateWord(roomy, 0, 1.46)).toEqual({ opacity: 1, scale: 1, drop: 0 });
  });

  it('enters like the reference edit, at 30 frames per second', () => {
    // Scale and drop measured there; the first visible frame is 0.8 of a frame into the word.
    const measured = [
      [0.912, 0.091],
      [0.926, 0.076],
      [0.939, 0.063],
      [0.95, 0.052],
      [0.959, 0.041],
      [0.968, 0.035],
      [0.975, 0.026],
      [0.982, 0.017],
      [0.988, 0.013],
      [0.993, 0.007],
      [0.996, 0.004],
      [0.998, 0.002],
      [1, 0],
    ];
    measured.forEach(([scale = 0, drop = 0], frame) => {
      const look = animateWord(roomy, 0, 1 + (frame + 0.8) / 30);
      expect(Math.abs(look.scale - scale)).toBeLessThan(0.003);
      expect(Math.abs(look.drop - drop)).toBeLessThan(0.007);
    });
  });

  it('enters faster when the word has little time', () => {
    const tight = caption([0, 0.5, 1], 1.3);
    expect(animateWord(tight, 2, 1.25).scale).toBeCloseTo(1);
    expect(animateWord(roomy, 2, 2.25).scale).toBeLessThan(0.995);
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
    expect(animateWord(tight, 2, 1.2, { until: 2 }).opacity).toBe(1);
    expect(animateWord(tight, 2, 2, { until: 2 }).opacity).toBeCloseTo(0);
  });

  it('never returns invalid numbers when the last word has no room', () => {
    const { opacity, scale } = animateWord(caption([0, 1], 1), 1, 1);
    expect(Number.isFinite(opacity) && Number.isFinite(scale)).toBe(true);
  });
});

describe('styles without word animation', () => {
  const look = (time: number, until: number) =>
    animateWord(roomy, 0, time, { until, animated: false });

  it('fades only past the end of the caption', () => {
    expect(look(1, 5)).toEqual({ opacity: 1, scale: 1, drop: 0 });
    expect(look(4.9, 5.4).opacity).toBe(1);
    expect(look(5.2, 5.4).opacity).toBeCloseTo(0.5);
    expect(look(4.9, 5).opacity).toBe(1);
  });
});

describe('wordExit', () => {
  const manual: Caption = {
    ...roomy,
    words: roomy.words.map((word, i) =>
      i === 1 ? { ...word, exit: { start: 2, end: 2.4 } } : word,
    ),
  };

  it('uses the exit set by hand in every style', () => {
    expect(wordExit(manual, 1, 5, true)).toEqual({ start: 2, end: 2.4 });
    for (const animated of [true, false]) {
      expect(animateWord(manual, 1, 2.2, { animated }).opacity).toBeCloseTo(0.5);
      expect(animateWord(manual, 0, 2.2, { animated }).opacity).toBe(1);
    }
  });

  it('never goes past the limit', () => {
    expect(wordExit(manual, 1, 2.1, true)).toEqual({ start: 2, end: 2.1 });
  });
});
