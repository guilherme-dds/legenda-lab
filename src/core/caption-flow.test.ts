import { describe, expect, it } from 'vitest';
import { findVisibleCaptions } from './caption-flow';
import type { Caption } from './types';

const caption = (id: string, start: number, end: number, spokenUntil = end): Caption => ({
  id,
  start,
  end,
  words: [{ id, text: id, start, end: spokenUntil }],
});
const quick = [caption('a', 0, 2), caption('b', 2, 4), caption('c', 4, 6), caption('d', 9, 10)];
const at = (time: number, animated = true, list = quick) =>
  findVisibleCaptions(list, time, animated).map((v) => [v.caption.id, v.lane, v.first.id]);

describe('findVisibleCaptions', () => {
  it('keeps the previous caption while the next one enters below it', () => {
    expect(at(1)).toEqual([['a', 'upper', 'a']]);
    expect(at(2.5)).toEqual([
      ['a', 'upper', 'a'],
      ['b', 'lower', 'a'],
    ]);
    expect(at(2.9)).toEqual([['b', 'lower', 'a']]);
  });

  it('goes back to the upper lane on the third caption', () => {
    expect(at(4.1)).toEqual([
      ['b', 'lower', 'a'],
      ['c', 'upper', 'a'],
    ]);
  });

  it('leaves a caption alone after a pause', () => {
    expect(at(6)).toEqual([]);
    expect(at(9)).toEqual([['d', null, 'd']]);
  });

  it('measures the pause from the last word, not from the held caption', () => {
    const held = [caption('a', 0, 2, 1.1), caption('b', 2, 3)];
    expect(at(2, true, held)).toEqual([['b', null, 'b']]);
  });

  it('lingers less in styles without word animation', () => {
    expect(at(2.2, false)).toHaveLength(2);
    expect(at(2.4, false)).toHaveLength(1);
  });

  it('never shows three captions at once', () => {
    const rapid = [0, 1, 2, 3].map((i) => caption(`${i}`, i * 0.3, (i + 1) * 0.3));
    for (let time = 0; time < 2; time += 0.01) {
      const visible = findVisibleCaptions(rapid, time, true);
      expect(visible.length).toBeLessThanOrEqual(2);
      expect(new Set(visible.map(({ lane }) => lane)).size).toBe(visible.length);
    }
  });
});
