import { describe, expect, it } from 'vitest';
import {
  findTimingProblem,
  findWidespreadProblem,
  joinSegments,
  toWords,
  type RawWord,
} from './words';

const raw = (...times: [number, number | null][]): RawWord[] =>
  times.map((timestamp, index) => ({ text: ` w${index}`, timestamp }));

describe('findTimingProblem', () => {
  it('accepts ordered words and an open last word', () => {
    expect(findTimingProblem(raw([0, 0.4], [0.4, 0.9], [2, null]), 3)).toBeNull();
  });

  it('accepts an empty transcription', () => {
    expect(findTimingProblem([], 3)).toBeNull();
  });

  it.each([
    ['non-finite', raw([Number.NaN, 1])],
    ['non-finite', raw([0, Infinity])],
    ['end-before-start', raw([1, 0.5])],
    ['out-of-order', raw([1, 1.2], [0.5, 0.8])],
    ['beyond-duration', raw([9, 9.5])],
    ['beyond-duration', raw([-1, 0])],
    ['collapsed', raw([0, 0], [0, 0], [0, 0], [0, 0], [0, 0])],
  ])('reports %s', (problem, words) => {
    expect(findTimingProblem(words, 3)).toBe(problem);
  });

  it('tolerates a few words sharing a start', () => {
    expect(findTimingProblem(raw([0, 0], [0, 1], [1, 2], [2, 3], [3, 4]), 5)).toBeNull();
  });
});

describe('toWords', () => {
  it('trims text, drops blanks and assigns unique ids', () => {
    const words = toWords(
      [
        { text: ' Olá,', timestamp: [0, 0.5] },
        { text: ' ', timestamp: [0.5, 0.6] },
        { text: ' mundo', timestamp: [0.6, 1] },
      ],
      2,
    );
    expect(words).toEqual([
      { id: 'word-0', text: 'Olá,', start: 0, end: 0.5 },
      { id: 'word-1', text: 'mundo', start: 0.6, end: 1 },
    ]);
  });

  it('trims a word that overlaps the next one', () => {
    expect(toWords(raw([0, 1.08], [1, 2]), 3).map((w) => w.end)).toEqual([1, 2]);
  });

  it('removes the model delay without going below zero', () => {
    const words = toWords(raw([0.1, 0.5], [0.5, 1]), 3, 0.25);
    expect(words.map((w) => [w.start, w.end])).toEqual([
      [0, 0.25],
      [0.25, 0.75],
    ]);
  });

  it('closes an open word without passing the duration', () => {
    expect(toWords(raw([1, null]), 5)[0]?.end).toBeCloseTo(1.3);
    expect(toWords(raw([1.9, null]), 2)[0]?.end).toBe(2);
  });
});

describe('findWidespreadProblem', () => {
  const good = raw([0, 1]);
  const bad = raw([20, 21]);
  const segments = [0, 2, 4].map((start) => ({ start, end: start + 2 }));

  it('tolerates a minority of bad segments', () => {
    expect(findWidespreadProblem([good, bad, good], segments)).toBeNull();
  });

  it('reports the problem when most segments are bad', () => {
    expect(findWidespreadProblem([bad, good, bad], segments)).toBe('beyond-duration');
  });
});

describe('joinSegments', () => {
  it('keeps the text of a badly timed segment inside its bounds', () => {
    const words = joinSegments([raw([20, 21], [22, 23])], [{ start: 1, end: 3 }], 0.25);
    expect(words.map(({ text, start, end }) => [text, start, end])).toEqual([
      ['w0', 1, 2],
      ['w1', 2, 3],
    ]);
  });

  it('offsets words by their segment and keeps ids unique', () => {
    const segments = [
      { start: 1, end: 3 },
      { start: 5, end: 6 },
    ];
    expect(joinSegments([raw([0, 1]), raw([0.5, 4])], segments)).toEqual([
      { id: 'word-0', text: 'w0', start: 1, end: 2 },
      { id: 'word-1', text: 'w0', start: 5.5, end: 6 },
    ]);
  });
});
