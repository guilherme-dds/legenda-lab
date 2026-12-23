import { describe, expect, it } from 'vitest';
import { findCaptionAt, groupWords } from './captions';
import type { Word } from './types';

const word = (text: string, start: number, end: number): Word => ({ id: text, text, start, end });
const texts = (words: Word[]) => groupWords(words).map((c) => c.words.map((w) => w.text).join(' '));

describe('groupWords', () => {
  it('returns nothing for no words', () => {
    expect(groupWords([])).toEqual([]);
  });

  it('limits the number of words', () => {
    expect(texts(['a', 'b', 'c', 'd', 'e'].map((t, i) => word(t, i, i + 1)))).toEqual(['a b c d', 'e']);
  });

  it('breaks on pauses and sentence ends', () => {
    expect(texts([word('a', 0, 1), word('b', 2, 3), word('c.', 3, 4), word('d', 4, 5)])).toEqual([
      'a',
      'b c.',
      'd',
    ]);
  });

  it('spans from the first to the last word', () => {
    expect(groupWords([word('a', 1, 2), word('b', 2, 3)])[0]).toMatchObject({ start: 1, end: 3 });
  });
});

describe('findCaptionAt', () => {
  const captions = groupWords([word('a.', 0, 1), word('b', 1, 2)]);

  it('switches exactly at the boundary', () => {
    expect(findCaptionAt(captions, 0.99)?.words[0]?.text).toBe('a.');
    expect(findCaptionAt(captions, 1)?.words[0]?.text).toBe('b');
    expect(findCaptionAt(captions, 2)).toBeUndefined();
  });
});
