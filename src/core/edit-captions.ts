import { spreadWords, toTexts } from './spread-words';
import type { Caption, Word } from './types';

export const MIN_CAPTION_DURATION = 0.1;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Back to the automatic exit, for edits that change which words share a caption. */
const withoutExits = (words: readonly Word[]): Word[] =>
  words.map(({ id, text, start, end }) => ({ id, text, start, end }));

function replaceCaption(
  captions: readonly Caption[],
  id: string,
  replace: (caption: Caption, index: number) => Caption[],
): readonly Caption[] {
  const index = captions.findIndex((caption) => caption.id === id);
  const current = captions[index];
  if (!current) return captions;
  const replaced = replace(current, index);
  // The same array means nothing changed, which keeps empty steps out of the undo history.
  if (replaced.length === 1 && replaced[0] === current) return captions;
  return [...captions.slice(0, index), ...replaced, ...captions.slice(index + 1)];
}

/**
 * With the same number of words, each keeps its time, so fixing a typo never breaks the sync.
 * Otherwise the spoken range is shared again between the new words. Blank text is ignored.
 */
export function setCaptionText(
  captions: readonly Caption[],
  id: string,
  text: string,
): readonly Caption[] {
  const texts = toTexts(text);
  return replaceCaption(captions, id, (caption) => {
    const unchanged = texts.join(' ') === caption.words.map((word) => word.text).join(' ');
    if (texts.length === 0 || unchanged) return [caption];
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

/** Changes one word. Several words in its place share its time, and blank text is ignored. */
export function setWordText(
  captions: readonly Caption[],
  wordId: string,
  text: string,
): readonly Caption[] {
  const caption = captions.find(({ words }) => words.some(({ id }) => id === wordId));
  const word = caption?.words.find(({ id }) => id === wordId);
  const texts = toTexts(text);
  const [first] = texts;
  if (!caption || !word || !first || text.trim() === word.text) return captions;
  return replaceCaption(captions, caption.id, () => {
    const isAlone = texts.length === 1;
    const words = (isAlone ? caption.words : withoutExits(caption.words)).flatMap((other) => {
      if (other.id !== wordId) return [other];
      return isAlone ? [{ ...other, text: first }] : spreadWords(texts, word.start, word.end);
    });
    return [{ ...caption, words }];
  });
}

/**
 * Moves the limits of a caption, never over its neighbours or past the end of the video. Words
 * are fitted inside. A new end brings back the automatic exits, which follow it.
 */
export function setCaptionTimes(
  captions: readonly Caption[],
  id: string,
  times: { start?: number; end?: number },
  duration = Infinity,
): readonly Caption[] {
  return replaceCaption(captions, id, (original, index) => {
    const caption =
      times.end === undefined ? original : { ...original, words: withoutExits(original.words) };
    const min = captions[index - 1]?.end ?? 0;
    const max = captions[index + 1]?.start ?? Math.max(duration, caption.end);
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

/** Moves a whole caption with its words, stopping at the neighbours and at the end of the video. */
export function moveCaption(
  captions: readonly Caption[],
  id: string,
  start: number,
  duration = Infinity,
): readonly Caption[] {
  return replaceCaption(captions, id, (caption, index) => {
    const min = captions[index - 1]?.end ?? 0;
    const limit = captions[index + 1]?.start ?? Math.max(duration, caption.end);
    const max = limit - (caption.end - caption.start);
    const shift = Math.max(min, Math.min(start, max)) - caption.start;
    if (shift === 0) return [caption];
    const words = caption.words.map((word) => ({
      ...word,
      start: word.start + shift,
      end: word.end + shift,
      ...(word.exit && { exit: { start: word.exit.start + shift, end: word.exit.end + shift } }),
    }));
    return [{ ...caption, words, start: caption.start + shift, end: caption.end + shift }];
  });
}

/**
 * Cuts the caption at `time` in two. Each word goes to the side where most of it is, and nothing
 * changes when one side would have no words or be too short.
 */
export function cutCaptions(captions: readonly Caption[], time: number): readonly Caption[] {
  const target = captions.find((caption) => time > caption.start && time < caption.end);
  if (!target) return captions;
  return replaceCaption(captions, target.id, (caption) => {
    const isLeft = (word: Word) => (word.start + word.end) / 2 < time;
    const words = withoutExits(caption.words);
    const left = words.filter(isLeft);
    const right = words.filter((word) => !isLeft(word));
    const shortest = Math.min(time - caption.start, caption.end - time);
    if (left.length === 0 || right.length === 0 || shortest < MIN_CAPTION_DURATION) {
      return [caption];
    }
    return [
      {
        ...caption,
        words: left.map((word) => ({ ...word, end: Math.min(word.end, time) })),
        end: time,
      },
      {
        ...caption,
        id: crypto.randomUUID(),
        words: right.map((word) => ({ ...word, start: Math.max(word.start, time) })),
        start: time,
        end: caption.end,
      },
    ];
  });
}

/** Splits before the word at `wordIndex`; an index out of range leaves everything as it is. */
export function splitCaption(
  captions: readonly Caption[],
  id: string,
  wordIndex: number,
): readonly Caption[] {
  return replaceCaption(captions, id, (caption) => {
    const words = withoutExits(caption.words);
    const left = words.slice(0, wordIndex);
    const right = words.slice(wordIndex);
    const cut = right[0]?.start;
    if (left.length === 0 || cut === undefined) return [caption];
    return [
      { ...caption, words: left, end: cut },
      { ...caption, id: crypto.randomUUID(), words: right, start: cut },
    ];
  });
}

/** Joins a caption with the one after it; the last caption has nothing to join. */
export function mergeWithNext(captions: readonly Caption[], id: string): readonly Caption[] {
  const index = captions.findIndex((caption) => caption.id === id);
  const current = captions[index];
  const next = captions[index + 1];
  if (!current || !next) return captions;
  const merged = {
    ...current,
    words: withoutExits([...current.words, ...next.words]),
    end: next.end,
  };
  return [...captions.slice(0, index), merged, ...captions.slice(index + 2)];
}

export function removeCaption(captions: readonly Caption[], id: string): readonly Caption[] {
  return captions.filter((caption) => caption.id !== id);
}
