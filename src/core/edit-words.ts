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

/** Writes the new times of the words and fits their captions and the ones before around them. */
function placeWords(
  captions: readonly Caption[],
  placed: ReadonlyMap<string, Word>,
  /** Current exits of the captions that change, by caption id. */
  exits: ReadonlyMap<string, readonly Exit[]>,
  keepExits: boolean,
): readonly Caption[] {
  const changed = captions.map((caption) => {
    const current = exits.get(caption.id);
    if (!current) return caption;
    // Once a word is placed by hand the others keep the exit they had, so only one block moves.
    const words = caption.words.map((word, i) => {
      const exit = current[i];
      return placed.get(word.id) ?? (keepExits && exit ? { ...word, exit } : word);
    });
    const [first] = words;
    return {
      ...caption,
      words,
      start: first && placed.has(first.id) ? first.start : caption.start,
      end: keepExits ? Math.max(...words.map(({ exit }) => exit?.end ?? 0)) : caption.end,
    };
  });
  return changed.map((caption, i) => {
    const next = changed[i + 1];
    if (!next || caption.end <= next.start) return caption;
    if (caption === captions[i] && next === captions[i + 1]) return caption;
    // It was only holding the screen, so it gives way.
    const end = next.start;
    const words = caption.words.map((word) => (word.end > end ? { ...word, end } : word));
    return { ...caption, words, end };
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
  const exits = new Map([[target.caption.id, target.exits]]);
  return placeWords(captions, new Map([[wordId, placed]]), exits, keepExits);
}

/**
 * Moves one edge of several words by the same amount. Each one stops at its own limit, so a word
 * without room does not hold the others.
 */
export function resizeWords(
  captions: readonly Caption[],
  wordIds: ReadonlySet<string>,
  edge: 'start' | 'end',
  shift: number,
  options: Options,
): readonly Caption[] {
  const targets = captions.flatMap(({ words }) =>
    words.flatMap(({ id }) => (wordIds.has(id) ? (findWord(captions, id, options) ?? []) : [])),
  );
  // The words that open the way go first: the next ones are limited by where those end up.
  if (edge === 'end' || shift > 0) targets.reverse();
  return targets.reduce((current, { word, exit }) => {
    const time = (edge === 'start' ? word.start : exit.end) + shift;
    return setWordTimes(current, word.id, { [edge]: time }, options);
  }, captions);
}

/**
 * Moves words in time by the same amount, so the distances between them and how long each one
 * stays do not change. The first to reach a limit stops them all.
 */
export function moveWords(
  captions: readonly Caption[],
  wordIds: ReadonlySet<string>,
  shift: number,
  options: Options,
): readonly Caption[] {
  const targets = [...wordIds].flatMap((id) => findWord(captions, id, options) ?? []);
  const moves = (word: Word | undefined) => word !== undefined && wordIds.has(word.id);
  let earliest = -Infinity;
  let latest = Infinity;
  for (const { index, position, caption, word, exit, limits } of targets) {
    const next = captions[index + 1];
    // A neighbour that moves along is not in the way.
    if (!moves(caption.words[position - 1] ?? captions[index - 1]?.words.at(-1))) {
      earliest = Math.max(earliest, limits.earliestStart - word.start);
    }
    if (!moves(caption.words[position + 1] ?? next?.words[0])) {
      latest = Math.min(latest, limits.latestStart - word.start);
    }
    if (!next?.words.every(moves)) latest = Math.min(latest, limits.latestEnd - exit.end);
  }
  const allowed = clamp(shift, Math.min(earliest, 0), Math.max(latest, 0));
  if (targets.length === 0 || allowed === 0) return captions;

  const placed = targets.map(({ word, exit }): [string, Word] => [
    word.id,
    {
      ...word,
      start: word.start + allowed,
      end: word.end + allowed,
      exit: { start: exit.start + allowed, end: exit.end + allowed },
    },
  ]);
  const exits = new Map(targets.map(({ caption, exits }) => [caption.id, exits]));
  return placeWords(captions, new Map(placed), exits, true);
}

/** Removes words; a caption goes with its last one. */
export function removeWords(
  captions: readonly Caption[],
  wordIds: ReadonlySet<string>,
): readonly Caption[] {
  if (!captions.some(({ words }) => words.some(({ id }) => wordIds.has(id)))) return captions;
  return captions.flatMap((caption) => {
    const words = caption.words.filter(({ id }) => !wordIds.has(id));
    if (words.length === caption.words.length) return [caption];
    const [first] = words;
    return first ? [{ ...caption, words, start: Math.max(caption.start, first.start) }] : [];
  });
}
