import type { Caption } from './types';

export type Selection = {
  selectedCaptionId: string | null;
  /** Set when the selection is a single word of that caption. */
  selectedWordId: string | null;
  /** Every selected word when there are several picked one by one; otherwise empty. */
  groupWordIds: ReadonlySet<string>;
};

export const NO_GROUP: ReadonlySet<string> = new Set();

const hasWord = (wordIds: ReadonlySet<string>) => (caption: Caption) =>
  caption.words.some(({ id }) => wordIds.has(id));

/** Captions the selection touches, in order. */
export function selectedCaptions(
  captions: readonly Caption[],
  { groupWordIds, selectedCaptionId }: Selection,
): Caption[] {
  if (groupWordIds.size > 0) return captions.filter(hasWord(groupWordIds));
  return captions.filter(({ id }) => id === selectedCaptionId);
}

/** Adds words to the selection, or takes them out when all of them are already in it. */
export function toggleWords(
  captions: readonly Caption[],
  selection: Selection,
  wordIds: readonly string[],
): Selection {
  const { groupWordIds, selectedWordId } = selection;
  const [caption] = selectedCaptions(captions, selection);
  const current =
    groupWordIds.size > 0
      ? groupWordIds
      : selectedWordId
        ? [selectedWordId]
        : (caption?.words.map(({ id }) => id) ?? []);
  const words = new Set(current);
  const remove = wordIds.every((id) => words.has(id));
  for (const id of wordIds) {
    if (remove) words.delete(id);
    else words.add(id);
  }
  const last = [...words].at(-1) ?? null;
  return {
    selectedCaptionId: last && (captions.find(hasWord(new Set([last])))?.id ?? null),
    selectedWordId: last,
    groupWordIds: words.size > 1 ? words : NO_GROUP,
  };
}
