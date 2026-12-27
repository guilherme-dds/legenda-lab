import { describe, expect, it } from 'vitest';
import { captionText } from './captions';
import {
  cutCaptions,
  mergeWithNext,
  moveCaption,
  removeCaption,
  setCaptionText,
  setCaptionTimes,
  setWordText,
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

describe('setWordText', () => {
  it('changes one word and keeps every time', () => {
    const [first] = setWordText(captions, 'a1', ' gente ');
    expect(first?.words).toEqual([
      captions[0]?.words[0],
      { ...captions[0]?.words[1], text: 'gente' },
    ]);
  });

  it('shares the time of the word between the ones that replace it', () => {
    const words = setWordText(captions, 'a0', 'oi oi')[0]?.words;
    expect(words?.map((w) => [w.text, w.start, w.end])).toEqual([
      ['oi', 0, 0.5],
      ['oi', 0.5, 1],
      ['mundo', 1, 2],
    ]);
  });

  it('returns the same array when nothing changes', () => {
    for (const text of ['olá', ' ']) expect(setWordText(captions, 'a0', text)).toBe(captions);
    expect(setWordText(captions, 'x', 'oi')).toBe(captions);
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

describe('moveCaption', () => {
  it('moves the words along', () => {
    const [first] = moveCaption(captions, 'a', 0.5);
    expect([first?.start, first?.end]).toEqual([0.5, 2.5]);
    expect(first?.words.map((w) => w.start)).toEqual([0.5, 1.5]);
  });

  it('stops at the neighbours and at zero without changing the duration', () => {
    const after = moveCaption(captions, 'a', 9)[0];
    expect([after?.start, after?.end]).toEqual([1, 3]);
    const before = moveCaption(captions, 'b', -4)[1];
    expect([before?.start, before?.end]).toEqual([2, 4]);
    expect(moveCaption(captions, 'a', -4)).toBe(captions);
  });
});

it('stops the last caption at the end of the video', () => {
  expect(moveCaption(captions, 'b', 9, 6)[1]?.end).toBe(6);
  expect(setCaptionTimes(captions, 'b', { end: 9 }, 6)[1]?.end).toBe(6);
  // An imported caption may already be past the end, and stays where it is.
  expect(moveCaption(captions, 'b', 9, 4)).toBe(captions);
});

describe('cutCaptions', () => {
  it('cuts between words', () => {
    const cut = cutCaptions(captions, 1);
    expect(cut.map((c) => [captionText(c), c.start, c.end])).toEqual([
      ['olá', 0, 1],
      ['mundo', 1, 2],
      ['tudo bem', 3, 5],
    ]);
  });

  it('gives a word cut in the middle to the side with most of it', () => {
    const [left, right] = cutCaptions(captions, 1.2);
    expect([left && captionText(left), right && captionText(right)]).toEqual(['olá', 'mundo']);
    expect(right?.words[0]?.start).toBe(1.2);
    const [longer] = cutCaptions(captions, 0.8);
    expect(longer?.words[0]?.end).toBe(0.8);
  });

  it('changes nothing when a side would be empty or the time is outside', () => {
    for (const time of [0.05, 0.3, 1.8, 2.5, 9]) expect(cutCaptions(captions, time)).toBe(captions);
  });
});

it('returns the same array when an edit changes nothing', () => {
  expect(setCaptionText(captions, 'a', ' olá  mundo ')).toBe(captions);
  expect(setCaptionText(captions, 'a', ' ')).toBe(captions);
  expect(mergeWithNext(captions, 'b')).toBe(captions);
  expect(moveCaption(captions, 'x', 1)).toBe(captions);
});
