import type { Caption, Word } from './types';

/** About two lines of large text on a vertical video. */
const MAX_CHARACTERS = 32;
const MAX_WORDS = 7;
const MAX_PAUSE = 0.5;
/** How long a caption may stay after its last word, for reading and for exit animations. */
const MAX_HOLD = 1;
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

/** Groups transcribed words into short captions for vertical video. */
export function groupWords(words: readonly Word[], duration = Infinity): Caption[] {
  const groups = splitIntoPhrases(words).flatMap(splitLongPhrase);
  return groups.flatMap((group, index) => {
    const first = group[0];
    const last = group.at(-1);
    if (!first || !last) return [];
    const limit = groups[index + 1]?.[0]?.start ?? duration;
    const end = Math.max(last.end, Math.min(last.end + MAX_HOLD, limit));
    return [{ id: crypto.randomUUID(), words: group, start: first.start, end }];
  });
}

/**
 * Drops the full stop of each sentence and the comma at the end of a caption. Ellipses, question
 * and exclamation marks stay, and so do dots inside a word, as in "3.5".
 */
export function cleanPunctuation(captions: readonly Caption[]): Caption[] {
  return captions.map((caption) => ({
    ...caption,
    words: caption.words.map((word, index) => {
      const text = word.text.replace(/(?<=[^.])\.(?=["'”’»)]*$)/, '');
      const isLast = index === caption.words.length - 1;
      return { ...word, text: isLast ? text.replace(/(?<=.),(?=["'”’»)]*$)/, '') : text };
    }),
  }));
}

export function captionText(caption: Caption): string {
  return caption.words.map((word) => word.text).join(' ');
}

/** Start is inclusive and end is exclusive, so adjacent captions never show together. */
export function findCaptionAt(captions: readonly Caption[], time: number): Caption | undefined {
  return captions.find((caption) => time >= caption.start && time < caption.end);
}
