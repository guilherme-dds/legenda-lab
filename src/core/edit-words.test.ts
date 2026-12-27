import { describe, expect, it } from 'vitest';
import { captionUntil, findVisibleCaptions } from './caption-flow';
import { moveWords, removeWords, resizeWords, setWordTimes } from './edit-words';
import type { Caption } from './types';
import { animateWord, wordExit } from './word-animation';

const caption = (id: string, starts: number[], end: number): Caption => ({
  id,
  start: starts[0] ?? 0,
  end,
  words: starts.map((start, i) => ({ id: `${id}${i}`, text: 'a', start, end: start + 0.3 })),
});
/** Held until the next one starts, as in a transcription. */
const captions = [caption('a', [0, 1, 2], 4), caption('b', [4, 5], 7), caption('c', [9], 10)];
const glow = { animated: true, duration: 12 };
const still = { animated: false, duration: 12 };

/** Start and end on screen of every word. */
const spans = (list: readonly Caption[], animated = true) =>
  list.map((item, index) =>
    item.words.map((word, i) => [
      word.start,
      Number(wordExit(item, i, captionUntil(list, index, animated), animated).end.toFixed(3)),
    ]),
  );

describe('setWordTimes', () => {
  it('changes one side of one word and nothing else', () => {
    const before = spans(captions);
    const later = spans(setWordTimes(captions, 'a1', { start: 1.4 }, glow));
    expect(later[0]?.[1]).toEqual([1.4, before[0]?.[1]?.[1]]);
    later[0]![1] = before[0]![1]!;
    expect(later).toEqual(before);

    const longer = spans(setWordTimes(captions, 'a0', { end: 3.9 }, glow));
    expect(longer[0]?.[0]).toEqual([0, 3.9]);
    longer[0]![0] = before[0]![0]!;
    expect(longer).toEqual(before);
  });

  it('does not change how the other words fade', () => {
    const edited = setWordTimes(captions, 'a0', { end: 3 }, glow);
    for (let time = 0; time < 4.5; time += 0.05) {
      const look = (list: readonly Caption[], i: number) =>
        animateWord(list[0]!, i, time, { until: captionUntil(list, 0, true) }).opacity;
      expect(look(edited, 1)).toBeCloseTo(look(captions, 1));
      expect(look(edited, 2)).toBeCloseTo(look(captions, 2));
    }
  });

  it('keeps the reading order', () => {
    expect(spans(setWordTimes(captions, 'a1', { start: 3 }, glow))[0]?.[1]?.[0]).toBe(2);
    expect(spans(setWordTimes(captions, 'a1', { start: -1 }, glow))[0]?.[1]?.[0]).toBe(0);
  });

  it('takes the held time of the previous caption when the first word comes earlier', () => {
    const [previous, current] = setWordTimes(captions, 'b0', { start: 3 }, glow);
    expect([previous?.end, current?.start]).toEqual([3, 3]);
    const [, limited] = setWordTimes(captions, 'b0', { start: 1 }, glow);
    expect(limited?.start).toBeCloseTo(2.1);
  });

  it('lets a word stay over the next caption, but not over the one after', () => {
    const list = setWordTimes(captions, 'a2', { end: 20 }, glow);
    expect(spans(list)[0]?.[2]?.[1]).toBe(7);
    expect(list[0]?.end).toBe(4);
    expect(findVisibleCaptions(list, 6, true).map(({ lane }) => lane)).toEqual(['upper', 'lower']);
  });

  it('keeps a minimum duration and stops at the end of the video', () => {
    expect(spans(setWordTimes(captions, 'c0', { end: 0 }, glow))[2]).toEqual([[9, 9.1]]);
    expect(spans(setWordTimes(captions, 'c0', { end: 50 }, glow))[2]).toEqual([[9, 12]]);
  });

  it('leaves exits automatic in still styles unless the end is dragged', () => {
    const moved = setWordTimes(captions, 'a1', { start: 1.4 }, still);
    expect(moved[0]?.words.some(({ exit }) => exit)).toBe(false);
    const cut = setWordTimes(captions, 'a1', { end: 2 }, still);
    expect(spans(cut, false)[0]?.map(([, end]) => end)).toEqual([4, 2, 4]);
  });

  it('returns the same array when nothing changes', () => {
    expect(setWordTimes(captions, 'a0', { start: -1 }, glow)).toBe(captions);
    expect(setWordTimes(captions, 'x', { start: 1 }, glow)).toBe(captions);
  });
});

const move = (ids: string[], shift: number, list: readonly Caption[] = captions) =>
  moveWords(list, new Set(ids), shift, glow);

describe('moveWords', () => {
  it('keeps the time on screen', () => {
    const [start = 0, end = 0] = spans(captions)[0]?.[1] ?? [];
    expect(spans(move(['a1'], 0.5))[0]?.[1]).toEqual([start + 0.5, Number((end + 0.5).toFixed(3))]);
  });

  it('stops at the limits', () => {
    expect(spans(move(['a1'], 50))[0]?.[1]?.[0]).toBe(2);
    expect(spans(move(['c0'], 50))[2]).toEqual([[11, 12]]);
  });

  it('keeps the distance between words, even of different captions', () => {
    const before = spans(captions);
    const after = spans(move(['a2', 'b0'], 0.4));
    for (const [caption, word] of [
      [0, 2],
      [1, 0],
    ] as const) {
      const [start = 0, end = 0] = before[caption]?.[word] ?? [];
      expect(after[caption]?.[word]?.[0]).toBeCloseTo(start + 0.4);
      expect(after[caption]?.[word]?.[1]).toBeCloseTo(end + 0.4);
    }
    expect(after[0]?.slice(0, 2)).toEqual(before[0]?.slice(0, 2));
    expect(after[1]?.[1]).toEqual(before[1]?.[1]);
  });

  it('stops every word when the first one reaches a limit', () => {
    const moved = move(['a1', 'a2', 'b0'], -50);
    expect(moved[0]?.words.map(({ start }) => start)).toEqual([0, 0, 1]);
    expect(moved[1]?.start).toBe(3);
    expect(moved[0]?.end).toBeLessThanOrEqual(3);
  });

  it('moves whole captions without changing their order or gaps', () => {
    const moved = move(['a0', 'a1', 'a2', 'b0', 'b1'], 1);
    expect(moved.map(({ start }) => start)).toEqual([1, 5, 9]);
    expect(moved[2]).toBe(captions[2]);
  });

  it('returns the same array when nothing moves', () => {
    expect(move(['a0', 'a1'], -1)).toBe(captions);
    expect(move(['x'], 1)).toBe(captions);
    expect(move([], 1)).toBe(captions);
  });
});

describe('resizeWords', () => {
  const resize = (ids: string[], edge: 'start' | 'end', shift: number) =>
    spans(resizeWords(captions, new Set(ids), edge, shift, glow));
  const before = spans(captions);

  it('extends several words by the same time, even of different captions', () => {
    const after = resize(['a0', 'a2', 'b1'], 'end', 0.5);
    const grown = after.map((words, i) =>
      words.map(([start = 0, end = 0], j) => [
        start - (before[i]?.[j]?.[0] ?? 0),
        Number((end - (before[i]?.[j]?.[1] ?? 0)).toFixed(3)),
      ]),
    );
    expect(grown).toEqual([
      [
        [0, 0.5],
        [0, 0],
        [0, 0.5],
      ],
      [
        [0, 0],
        [0, 0.5],
      ],
      [[0, 0]],
    ]);
  });

  it('lets each word stop at its own limit', () => {
    const after = resize(['a0', 'c0'], 'end', 2.5);
    expect(after[0]?.[0]?.[1]).toBeCloseTo((before[0]?.[0]?.[1] ?? 0) + 2.5);
    expect(after[2]).toEqual([[9, 12]]);
    const shortest = resize(['a0', 'c0'], 'end', -50);
    expect([shortest[0]?.[0], shortest[2]?.[0]]).toEqual([
      [0, 0.1],
      [9, 9.1],
    ]);
  });

  it('moves the starts in both directions without crossing words', () => {
    const starts = (shift: number) => resize(['a1', 'a2', 'b0'], 'start', shift).flat();
    expect(starts(0.4).map(([start]) => start)).toEqual([0, 1.4, 2.4, 4.4, 5, 9]);
    expect(starts(-0.4).map(([start]) => start)).toEqual([0, 0.6, 1.6, 3.6, 5, 9]);
  });

  it('returns the same array when nothing changes', () => {
    expect(resizeWords(captions, new Set(['a0', 'x']), 'end', 0, glow)).toBe(captions);
  });
});

describe('removeWords', () => {
  const remove = (...ids: string[]) => removeWords(captions, new Set(ids));

  it('removes a caption with its last word', () => {
    expect(remove('a0')[0]?.words).toHaveLength(2);
    expect(remove('a0')[0]?.start).toBe(1);
    expect(remove('c0')).toHaveLength(2);
    expect(remove('a1', 'b0', 'b1').map(({ words }) => words.length)).toEqual([2, 1]);
    expect(remove('x')).toBe(captions);
  });
});
