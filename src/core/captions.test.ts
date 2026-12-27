import { describe, expect, it } from 'vitest';
import { captionText, cleanPunctuation, extendHolds, findCaptionAt, groupWords } from './captions';
import type { Caption, Word } from './types';
import { wordExit } from './word-animation';

const word = (text: string, start: number, end: number): Word => ({ id: text, text, start, end });
/** One word every half second, without pauses. */
const speech = (text: string) => text.split(' ').map((t, i) => word(t, i / 2, i / 2 + 0.5));
const texts = (words: Word[]) => groupWords(words).map(captionText);

describe('groupWords', () => {
  it('returns nothing for no words', () => {
    expect(groupWords([])).toEqual([]);
  });

  it('keeps a short phrase together', () => {
    expect(texts(speech('todo mundo quer sentar no trono'))).toEqual([
      'todo mundo quer sentar no trono',
    ]);
  });

  it('splits long phrases into balanced captions', () => {
    const result = texts(speech('esta frase comprida passa do limite de duas linhas curtas'));
    expect(result).toEqual(['esta frase comprida passa do', 'limite de duas linhas curtas']);
  });

  it('prefers to break after a comma', () => {
    expect(texts(speech('quando ele voltou, a cidade inteira mudou'))).toEqual([
      'quando ele voltou,',
      'a cidade inteira mudou',
    ]);
  });

  it('breaks on pauses and sentence ends', () => {
    expect(texts([word('a', 0, 1), word('b', 2, 3), word('c.', 3, 4), word('d', 4, 5)])).toEqual([
      'a',
      'b c.',
      'd',
    ]);
  });

  it('keeps a very long word on its own', () => {
    const long = 'a'.repeat(50);
    expect(texts([word(long, 0, 1)])).toEqual([long]);
  });

  it('holds the caption after the last word without reaching the next one', () => {
    const captions = groupWords([word('a', 0, 1), word('b', 1.6, 2), word('c', 5, 6)], 6.4);
    expect(captions.map((caption) => caption.end)).toEqual([1.6, 3.6, 6.4]);
  });

  it('leaves without hurry when there is a long pause after it', () => {
    const [caption] = groupWords(speech('um dois três quatro cinco'));
    if (!caption) throw new Error('No caption');
    const exits = caption.words.map((_, i) => wordExit(caption, i, caption.end, true));
    // Whole for a second after the last word, and then each word fades at full length.
    expect(exits[0]?.start).toBeCloseTo(3.5);
    for (const { start, end } of exits) expect(end - start).toBeCloseTo(0.6);
  });
});

describe('extendHolds', () => {
  const saved = (end: number): Caption => ({
    id: 'a',
    start: 0,
    end,
    words: [word('a', 0, 0.5), word('b', 0.5, 1)],
  });
  const next = (start: number): Caption => ({ id: 'n', start, end: start + 1, words: [] });
  const endOf = (caption: Caption, start: number) =>
    extendHolds([caption, next(start)], 20)[0]?.end;

  it('extends the old automatic hold into the pause', () => {
    expect(endOf(saved(2), 9)).toBeCloseTo(2.95);
    expect(endOf(saved(2), 2.4)).toBe(2.4);
    expect(extendHolds([saved(2)], 2.5)[0]?.end).toBe(2.5);
  });

  it('respects times set by hand', () => {
    expect(endOf(saved(1.7), 9)).toBe(1.7);
    const manual = saved(2);
    manual.words[1]!.exit = { start: 1.8, end: 2 };
    expect(endOf(manual, 9)).toBe(2);
  });
});

describe('cleanPunctuation', () => {
  const clean = (text: string) =>
    cleanPunctuation([{ id: 'c', start: 0, end: 9, words: speech(text) }]).map(captionText)[0];

  it.each([
    ['Ele voltou.', 'Ele voltou'],
    ['Oi. Tudo bem.', 'Oi Tudo bem'],
    ['“Ele voltou.”', '“Ele voltou”'],
    ['Será... sim… não?! é!', 'Será... sim… não?! é!'],
    ['custa 3.5, ou 3,5', 'custa 3.5 ou 3,5'],
    ['O Scott, antes de sair,', 'O Scott antes de sair'],
    ['“O Scott,” disse', '“O Scott” disse'],
    [',', ','],
    ['.', '.'],
  ])('turns "%s" into "%s"', (text, expected) => {
    expect(clean(text)).toBe(expected);
  });
});

describe('findCaptionAt', () => {
  const captions = groupWords([word('a.', 0, 1), word('b', 1, 2)], 2);

  it('switches exactly at the boundary', () => {
    expect(findCaptionAt(captions, 0.99)?.words[0]?.text).toBe('a.');
    expect(findCaptionAt(captions, 1)?.words[0]?.text).toBe('b');
    expect(findCaptionAt(captions, 2)).toBeUndefined();
  });
});
