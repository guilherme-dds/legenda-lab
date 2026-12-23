import type { Caption, Word } from './types';

const MAX_WORDS = 4;
const MAX_GAP = 0.6;
const SENTENCE_END = /[.!?…]$/;

/** Provisional grouping for the feasibility test; v0.1 replaces it with length-aware rules. */
export function groupWords(words: readonly Word[]): Caption[] {
  const groups: Word[][] = [];
  let current: Word[] = [];

  for (const word of words) {
    const previous = current.at(-1);
    const startsNew =
      previous === undefined ||
      current.length >= MAX_WORDS ||
      word.start - previous.end > MAX_GAP ||
      SENTENCE_END.test(previous.text);
    if (startsNew) {
      current = [];
      groups.push(current);
    }
    current.push(word);
  }

  return groups.flatMap((group, index) => {
    const first = group[0];
    const last = group.at(-1);
    if (!first || !last) return [];
    return [{ id: `caption-${index}`, words: group, start: first.start, end: last.end }];
  });
}

/** Start is inclusive and end is exclusive, so adjacent captions never show together. */
export function findCaptionAt(captions: readonly Caption[], time: number): Caption | undefined {
  return captions.find((caption) => time >= caption.start && time < caption.end);
}
