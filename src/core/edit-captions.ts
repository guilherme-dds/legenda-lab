import { spreadWords, toTexts } from './spread-words';
import type { Caption } from './types';

export const MIN_CAPTION_DURATION = 0.1;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function replaceCaption(
  captions: readonly Caption[],
  id: string,
  replace: (caption: Caption, index: number) => Caption[],
): Caption[] {
  return captions.flatMap((caption, index) =>
    caption.id === id ? replace(caption, index) : [caption],
  );
}

/**
 * With the same number of words, each keeps its time, so fixing a typo never breaks the sync.
 * Otherwise the spoken range is shared again between the new words. Blank text is ignored.
 */
export function setCaptionText(captions: readonly Caption[], id: string, text: string): Caption[] {
  const texts = toTexts(text);
  return replaceCaption(captions, id, (caption) => {
    if (texts.length === 0) return [caption];
    if (texts.length === caption.words.length) {
      const words = caption.words.map((word, index) => ({
        ...word,
        text: texts[index] ?? word.text,
      }));
      return [{ ...caption, words }];
    }
    const start = caption.words[0]?.start ?? caption.start;
    const end = caption.words.at(-1)?.end ?? caption.end;
    return [{ ...caption, words: spreadWords(texts, start, end) }];
  });
}

/** Moves the limits of a caption, never over its neighbours. Words are fitted inside. */
export function setCaptionTimes(
  captions: readonly Caption[],
  id: string,
  times: { start?: number; end?: number },
): Caption[] {
  return replaceCaption(captions, id, (caption, index) => {
    const min = captions[index - 1]?.end ?? 0;
    const max = captions[index + 1]?.start ?? Infinity;
    const latestStart = (times.end === undefined ? caption.end : max) - MIN_CAPTION_DURATION;
    // Neighbours win over the minimum duration when there is no room for both.
    const start = Math.max(min, Math.min(times.start ?? caption.start, latestStart));
    const end = clamp(times.end ?? caption.end, start + MIN_CAPTION_DURATION, max);

    const first = caption.words[0]?.start ?? caption.start;
    const last = caption.words.at(-1)?.end ?? caption.end;
    if (first >= start && last <= end) return [{ ...caption, start, end }];

    const from = Math.max(first, start) < end ? Math.max(first, start) : start;
    const to = Math.min(last, end) > from ? Math.min(last, end) : end;
    const scale = (time: number) =>
      last > first ? from + ((time - first) * (to - from)) / (last - first) : from;
    const words = caption.words.map((word) => ({
      ...word,
      start: scale(word.start),
      end: scale(word.end),
    }));
    return [{ ...caption, words, start, end }];
  });
}

/** Splits before the word at `wordIndex`; an index out of range leaves everything as it is. */
export function splitCaption(
  captions: readonly Caption[],
  id: string,
  wordIndex: number,
): Caption[] {
  return replaceCaption(captions, id, (caption) => {
    const left = caption.words.slice(0, wordIndex);
    const right = caption.words.slice(wordIndex);
    const cut = right[0]?.start;
    if (left.length === 0 || cut === undefined) return [caption];
    return [
      { ...caption, words: left, end: cut },
      { id: crypto.randomUUID(), words: right, start: cut, end: caption.end },
    ];
  });
}

/** Joins a caption with the one after it; the last caption has nothing to join. */
export function mergeWithNext(captions: readonly Caption[], id: string): Caption[] {
  const index = captions.findIndex((caption) => caption.id === id);
  const current = captions[index];
  const next = captions[index + 1];
  if (!current || !next) return [...captions];
  const merged = { ...current, words: [...current.words, ...next.words], end: next.end };
  return [...captions.slice(0, index), merged, ...captions.slice(index + 2)];
}

export function removeCaption(captions: readonly Caption[], id: string): Caption[] {
  return captions.filter((caption) => caption.id !== id);
}
