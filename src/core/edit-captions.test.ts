import { describe, expect, it } from 'vitest';
import { captionText } from './captions';
import {
  mergeWithNext,
  removeCaption,
  setCaptionText,
  setCaptionTimes,
  splitCaption,
} from './edit-captions';
import type { Caption } from './types';

const caption = (id: string, start: number, end: number, ...texts: string[]): Caption => ({
  id,
  start,
  end,
  words: texts.map((text, i) => {
    const step = (end - start) / texts.length;
    return { id: `${id}${i}`, text, start: start + i * step, end: start + (i + 1) * step };
  }),
});
const captions = [caption('a', 0, 2, 'olá', 'mundo'), caption('b', 3, 5, 'tudo', 'bem')];

describe('setCaptionText', () => {
  it('keeps word times when the word count is the same', () => {
    const [first] = setCaptionText(captions, 'a', 'Oi  mundo ');
    expect(first?.words.map((w) => [w.text, w.start])).toEqual([
      ['Oi', 0],
      ['mundo', 1],
    ]);
  });

  it('shares the spoken range when the word count changes', () => {
    const words = setCaptionText(captions, 'a', 'aa bb cccc')[0]?.words;
    expect(words?.map((w) => [w.start, w.end])).toEqual([
      [0, 0.5],
      [0.5, 1],
      [1, 2],
    ]);
  });

  it('ignores blank text', () => {
    expect(setCaptionText(captions, 'a', '  ')).toEqual(captions);
  });
});

describe('setCaptionTimes', () => {
  it('stops at the neighbours', () => {
    expect(setCaptionTimes(captions, 'a', { end: 9 })[0]?.end).toBe(3);
    expect(setCaptionTimes(captions, 'b', { start: 1 })[1]?.start).toBe(2);
    expect(setCaptionTimes(captions, 'a', { start: -5 })[0]?.start).toBe(0);
  });

  it('keeps a minimum duration', () => {
    const [first] = setCaptionTimes(captions, 'a', { end: 0 });
    expect(first?.end).toBeCloseTo(0.1);
    expect(setCaptionTimes(captions, 'a', { start: 2.5 })[0]?.start).toBeCloseTo(1.9);
  });

  it('never overlaps neighbours, even without room for the minimum duration', () => {
    const tight = [caption('a', 0, 1, 'a'), caption('b', 1, 1.05, 'b'), caption('c', 1.05, 2, 'c')];
    for (const times of [{ start: 0.5 }, { start: 1.04 }, { end: 3 }, { end: 1 }]) {
      expect(setCaptionTimes(tight, 'b', times)[1]).toMatchObject({ start: 1, end: 1.05 });
    }
  });

  it('leaves words alone when the caption grows', () => {
    expect(setCaptionTimes(captions, 'a', { end: 2.5 })[0]?.words).toEqual(captions[0]?.words);
  });

  it('fits words into a shorter caption', () => {
    const [first] = setCaptionTimes(captions, 'a', { end: 1 });
    expect(first?.words.map((w) => [w.start, w.end])).toEqual([
      [0, 0.5],
      [0.5, 1],
    ]);
  });
});

describe('splitCaption', () => {
  it('splits before the given word', () => {
    const result = splitCaption(captions, 'a', 1);
    expect(result.map((c) => [captionText(c), c.start, c.end])).toEqual([
      ['olá', 0, 1],
      ['mundo', 1, 2],
      ['tudo bem', 3, 5],
    ]);
    expect(new Set(result.map((c) => c.id)).size).toBe(3);
  });

  it.each([0, 2, 9])('ignores index %i', (index) => {
    expect(splitCaption(captions, 'a', index)).toEqual(captions);
  });
});

describe('mergeWithNext', () => {
  it('joins words and times', () => {
    const result = mergeWithNext(captions, 'a');
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 'a', start: 0, end: 5 });
    expect(result.map(captionText)).toEqual(['olá mundo tudo bem']);
  });

  it('does nothing on the last caption', () => {
    expect(mergeWithNext(captions, 'b')).toEqual(captions);
  });
});

describe('removeCaption', () => {
  it('removes only the given caption', () => {
    expect(removeCaption(captions, 'a').map((c) => c.id)).toEqual(['b']);
  });
});
