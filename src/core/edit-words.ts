import { captionUntil } from './caption-flow';
import type { Caption, Exit, Word } from './types';
import { wordExit } from './word-animation';

export const MIN_WORD_DURATION = 0.1;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

type Options = { animated: boolean; duration?: number };
type Target = {
  index: number;
  position: number;
  caption: Caption;
  word: Word;
  exits: Exit[];
  exit: Exit;
  /** Words enter in reading order, and only the last two captions share the screen. */
  limits: { earliestStart: number; latestStart: number; latestEnd: number };
};

function findWord(
  captions: readonly Caption[],
  wordId: string,
  { animated, duration = Infinity }: Options,
): Target | null {
  const index = captions.findIndex(({ words }) => words.some(({ id }) => id === wordId));
  const caption = captions[index];
  const position = caption?.words.findIndex(({ id }) => id === wordId) ?? -1;
  const word = caption?.words[position];
  if (!caption || !word) return null;

  const until = captionUntil(captions, index, animated);
  const exits = caption.words.map((_, i) => wordExit(caption, i, until, animated));
  const exit = exits[position];
  if (!exit) return null;

  const previousWord = captions[index - 1]?.words.at(-1);
  const next = captions[index + 1];
  const limits = {
    earliestStart:
      caption.words[position - 1]?.start ??
      (previousWord ? previousWord.start + MIN_WORD_DURATION : 0),
    latestStart:
      caption.words[position + 1]?.start ?? (next?.start ?? duration) - MIN_WORD_DURATION,
    latestEnd: next?.end ?? Math.max(duration, exit.end),
  };
  return { index, position, caption, word, exits, exit, limits };
}

/** Writes the new times of the word and fits its caption and the previous one around them. */
function placeWord(
  captions: readonly Caption[],
  target: Target,
  placed: Word,
  keepExits: boolean,
): readonly Caption[] {
  const { index, position, caption, exits } = target;
  const next = captions[index + 1];
  // Once a word is placed by hand the others keep the exit they had, so only one block moves.
  const words = caption.words.map((word, i) => {
    if (i === position) return placed;
    const exit = exits[i];
    return keepExits && exit ? { ...word, exit } : word;
  });
  const lastExit = Math.max(...words.map(({ exit }) => exit?.end ?? 0));
  const changed: Caption = {
    ...caption,
    words,
    start: position === 0 ? placed.start : caption.start,
    end: keepExits ? Math.min(lastExit, next?.start ?? Infinity) : caption.end,
  };
  return captions.map((other, i) => {
    if (i === index) return changed;
    if (i !== index - 1 || other.end <= changed.start) return other;
    // The previous caption was only holding the screen, so it gives way.
    const end = changed.start;
    const clipped = other.words.map((word) => (word.end > end ? { ...word, end } : word));
    return { ...other, words: clipped, end };
  });
}

/** Changes when one word enters or leaves the screen, without moving any other word. */
export function setWordTimes(
  captions: readonly Caption[],
  wordId: string,
  times: { start?: number; end?: number },
  options: Options,
): readonly Caption[] {
  const target = findWord(captions, wordId, options);
  if (!target) return captions;
  const { word, exit, limits } = target;
  const latestStart = Math.min(limits.latestStart, exit.end - MIN_WORD_DURATION);
  const start =
    times.start === undefined ? word.start : clamp(times.start, limits.earliestStart, latestStart);
  const end =
    times.end === undefined
      ? exit.end
      : clamp(times.end, start + MIN_WORD_DURATION, limits.latestEnd);
  if (start === word.start && end === exit.end) return captions;

  const fade = Math.min(exit.end - exit.start, (end - start) / 2);
  const placed: Word = {
    ...word,
    start,
    end: clamp(word.end, start + MIN_WORD_DURATION / 2, end),
  };
  // Without word animation the exits do not depend on the starts, so they can stay automatic.
  const keepExits = options.animated || word.exit !== undefined || end !== exit.end;
  if (keepExits) placed.exit = { start: end - fade, end };
  return placeWord(captions, target, placed, keepExits);
}

/** Moves one word in time without changing how long it stays. */
export function moveWord(
  captions: readonly Caption[],
  wordId: string,
  start: number,
  options: Options,
): readonly Caption[] {
  const target = findWord(captions, wordId, options);
  if (!target) return captions;
  const { word, exit, limits } = target;
  const latest = Math.min(limits.latestStart, limits.latestEnd - (exit.end - word.start));
  const shift = clamp(start, limits.earliestStart, latest) - word.start;
  if (shift === 0) return captions;
  const placed: Word = {
    ...word,
    start: word.start + shift,
    end: word.end + shift,
    exit: { start: exit.start + shift, end: exit.end + shift },
  };
  return placeWord(captions, target, placed, true);
}

/** Removes one word; the caption goes with its last one. */
export function removeWord(captions: readonly Caption[], wordId: string): readonly Caption[] {
  if (!captions.some(({ words }) => words.some(({ id }) => id === wordId))) return captions;
  return captions.flatMap((caption) => {
    const words = caption.words.filter(({ id }) => id !== wordId);
    if (words.length === caption.words.length) return [caption];
    const [first] = words;
    return first ? [{ ...caption, words, start: Math.max(caption.start, first.start) }] : [];
  });
}
