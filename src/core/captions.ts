import type { Caption, Word } from './types';
import { exitDuration } from './word-animation';

/** About two lines of large text on a vertical video. */
const MAX_CHARACTERS = 32;
const MAX_WORDS = 7;
const MAX_PAUSE = 0.5;
/** How long the whole caption stays after its last word, when there is a pause to fill. */
const READING_TIME = 1;
const SENTENCE_END = /[.!?…]["”»)]*$/;
const CLAUSE_END = /[,;:]$/;
/** How many characters of imbalance are worth accepting to break after a comma. */
const CLAUSE_BONUS = 8;

const lengthOf = (words: readonly Word[]) => words.map((word) => word.text).join(' ').length;

function splitIntoPhrases(words: readonly Word[]): Word[][] {
  const phrases: Word[][] = [];
  let previous: Word | undefined;
  for (const word of words) {
    const current = phrases.at(-1);
    const continues =
      previous && word.start - previous.end <= MAX_PAUSE && !SENTENCE_END.test(previous.text);
    if (current && continues) current.push(word);
    else phrases.push([word]);
    previous = word;
  }
  return phrases;
}

/** Halves a long phrase near its middle, so no caption is left with a single stray word. */
function splitLongPhrase(words: Word[]): Word[][] {
  const fits = lengthOf(words) <= MAX_CHARACTERS && words.length <= MAX_WORDS;
  if (fits || words.length < 2) return [words];

  let bestIndex = 1;
  let bestCost = Infinity;
  for (let index = 1; index < words.length; index++) {
    const imbalance = Math.abs(lengthOf(words.slice(0, index)) - lengthOf(words.slice(index)));
    const cost = imbalance - (CLAUSE_END.test(words[index - 1]?.text ?? '') ? CLAUSE_BONUS : 0);
    if (cost < bestCost) {
      bestCost = cost;
      bestIndex = index;
    }
  }
  return [
    ...splitLongPhrase(words.slice(0, bestIndex)),
    ...splitLongPhrase(words.slice(bestIndex)),
  ];
}

/** End of a caption that stays for reading and then leaves calmly, if the pause allows. */
function heldEnd(words: readonly Word[], limit: number): number {
  const spokenEnd = words.at(-1)?.end ?? 0;
  const hold = READING_TIME + exitDuration(words.length);
  return Math.max(spokenEnd, Math.min(spokenEnd + hold, limit));
}

/**
 * Gives captions saved by older versions the longer hold. Those ended exactly at the reading
 * time, which tells them from the ones with times set by hand.
 */
export function extendHolds(captions: readonly Caption[], duration: number): readonly Caption[] {
  return captions.map((caption, index) => {
    const spokenEnd = caption.words.at(-1)?.end ?? 0;
    const isOldHold = Math.abs(caption.end - spokenEnd - READING_TIME) < 1e-6;
    if (!isOldHold || caption.words.some(({ exit }) => exit)) return caption;
    const end = heldEnd(caption.words, captions[index + 1]?.start ?? duration);
    return end > caption.end ? { ...caption, end } : caption;
  });
}

/** Groups transcribed words into short captions for vertical video. */
export function groupWords(words: readonly Word[], duration = Infinity): Caption[] {
  const groups = splitIntoPhrases(words).flatMap(splitLongPhrase);
  return groups.flatMap((group, index) => {
    const first = group[0];
    if (!first) return [];
    const end = heldEnd(group, groups[index + 1]?.[0]?.start ?? duration);
    return [{ id: crypto.randomUUID(), words: group, start: first.start, end }];
  });
}

/** A full stop or commas at the end of a word, maybe before a closing quote. */
const DROPPED = /(?:(?<=[^.])\.|(?<=[^,]),+)(?=["'”’»)]*$)/;

/**
 * Drops full stops and commas, which captions do without. Ellipses, question and exclamation
 * marks stay, and so does what is inside a word, as in "3.5" and "3,5".
 */
export function cleanPunctuation(captions: readonly Caption[]): Caption[] {
  return captions.map((caption) => ({
    ...caption,
    words: caption.words.map((word) => ({ ...word, text: word.text.replace(DROPPED, '') })),
  }));
}

export function captionText(caption: Caption): string {
  return caption.words.map((word) => word.text).join(' ');
}

/** Start is inclusive and end is exclusive, so adjacent captions never show together. */
export function findCaptionAt(captions: readonly Caption[], time: number): Caption | undefined {
  return captions.find((caption) => time >= caption.start && time < caption.end);
}
