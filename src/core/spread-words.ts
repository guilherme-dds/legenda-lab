import type { Word } from './types';

/** Splits a time range between words in proportion to their length. */
export function spreadWords(texts: readonly string[], start: number, end: number): Word[] {
  const total = texts.reduce((sum, text) => sum + text.length, 0);
  let consumed = 0;
  return texts.map((text) => {
    const wordStart = start + ((end - start) * consumed) / total;
    consumed += text.length;
    const wordEnd = start + ((end - start) * consumed) / total;
    return { id: crypto.randomUUID(), text, start: wordStart, end: wordEnd };
  });
}

export function toTexts(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}
