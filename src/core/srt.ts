import { captionText } from './captions';
import { spreadWords, toTexts } from './spread-words';
import type { Caption } from './types';

const TIME_LINE =
  /^\s*(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})\s*-->\s*(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})/;
/** HTML-like tags and {\an8}-style positioning, which this editor does not support. */
const MARKUP = /<[^>]*>|\{\\[^}]*\}/g;

export type ParsedSrt = {
  captions: Caption[];
  /** Entries dropped because they had no text or no usable time. */
  skipped: number;
};

function toSeconds(hours = '0', minutes = '0', seconds = '0', fraction = '0'): number {
  return (
    Number(hours) * 3600 +
    Number(minutes) * 60 +
    Number(seconds) +
    Number(fraction.padEnd(3, '0')) / 1000
  );
}

/** Reads SRT leniently: numbering is ignored and overlapping captions are trimmed. */
export function parseSrt(source: string): ParsedSrt {
  const lines = source.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  const entries: { start: number; end: number; text: string[] }[] = [];

  lines.forEach((line, index) => {
    const match = TIME_LINE.exec(line);
    if (match) {
      const [, h1, m1, s1, f1, h2, m2, s2, f2] = match;
      entries.push({ start: toSeconds(h1, m1, s1, f1), end: toSeconds(h2, m2, s2, f2), text: [] });
      return;
    }
    const isIndex = /^\s*\d+\s*$/.test(line) && TIME_LINE.test(lines[index + 1] ?? '');
    if (!isIndex) entries.at(-1)?.text.push(line);
  });

  const usable = entries
    .map(({ start, end, text }) => ({
      start,
      end,
      texts: toTexts(text.join(' ').replace(MARKUP, '')),
    }))
    .filter(({ start, end, texts }) => end > start && texts.length > 0)
    .sort((a, b) => a.start - b.start);

  const captions = usable.flatMap(({ start, end, texts }, index) => {
    const limit = Math.min(end, usable[index + 1]?.start ?? end);
    if (limit <= start) return [];
    const words = spreadWords(texts, start, limit);
    return [{ id: crypto.randomUUID(), words, start, end: limit }];
  });
  return { captions, skipped: entries.length - captions.length };
}

function formatSrtTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 1000));
  const pad = (value: number, size = 2) => String(value).padStart(size, '0');
  const hours = Math.floor(total / 3_600_000);
  const minutes = Math.floor(total / 60_000) % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(Math.floor(total / 1000) % 60)},${pad(total % 1000, 3)}`;
}

export function formatSrt(captions: readonly Caption[]): string {
  return captions
    .map(
      (caption, index) =>
        `${index + 1}\n${formatSrtTime(caption.start)} --> ${formatSrtTime(caption.end)}\n${captionText(caption)}\n`,
    )
    .join('\n');
}
