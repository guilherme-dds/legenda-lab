import { describe, expect, it } from 'vitest';
import { captionText } from './captions';
import { formatSrt, parseSrt } from './srt';

const summary = (source: string) =>
  parseSrt(source).captions.map((c) => [captionText(c), c.start, c.end]);

describe('parseSrt', () => {
  it('reads captions with BOM, CRLF and several lines', () => {
    const source =
      '\uFEFF1\r\n00:00:01,000 --> 00:00:02,500\r\nOlá,\r\nmundo\r\n\r\n2\r\n00:01:00,000 --> 01:00:00,000\r\nFim\r\n';
    expect(summary(source)).toEqual([
      ['Olá, mundo', 1, 2.5],
      ['Fim', 60, 3600],
    ]);
  });

  it('accepts dots, missing numbers and missing blank lines', () => {
    expect(summary('0:0:1.5 --> 0:0:2.0\na\n0:0:3.0 --> 0:0:4.0\nb')).toEqual([
      ['a', 1.5, 2],
      ['b', 3, 4],
    ]);
  });

  it('keeps captions whose text is a number', () => {
    expect(summary('1\n00:00:01,000 --> 00:00:02,000\n42\n')).toEqual([['42', 1, 2]]);
  });

  it('removes markup', () => {
    expect(summary('1\n00:00:01,000 --> 00:00:02,000\n{\\an8}<i>Oi</i>')).toEqual([['Oi', 1, 2]]);
  });

  it('skips unusable entries and counts them', () => {
    const source =
      '1\n00:00:02,000 --> 00:00:01,000\ninvertida\n\n2\n00:00:03,000 --> 00:00:04,000\n\n3\n00:00:05,000 --> 00:00:06,000\nboa';
    const { captions, skipped } = parseSrt(source);
    expect(captions.map(captionText)).toEqual(['boa']);
    expect(skipped).toBe(2);
  });

  it('sorts captions and trims overlaps', () => {
    const source = '00:00:02,000 --> 00:00:04,000\nb\n\n00:00:01,000 --> 00:00:03,000\na';
    expect(summary(source)).toEqual([
      ['a', 1, 2],
      ['b', 2, 4],
    ]);
  });

  it('returns nothing for other text', () => {
    expect(parseSrt('isto não é uma legenda')).toEqual({ captions: [], skipped: 0 });
  });
});

describe('formatSrt', () => {
  it('writes numbered entries and carries rounding', () => {
    const { captions } = parseSrt('00:00:01,000 --> 00:00:02,000\nOlá mundo');
    const first = captions.map((c) => ({ ...c, end: 59.9996 }));
    expect(formatSrt(first)).toBe('1\n00:00:01,000 --> 00:01:00,000\nOlá mundo\n');
  });

  it('survives a round trip', () => {
    const source =
      '1\n00:00:01,000 --> 00:00:02,000\nUm\n\n2\n01:02:03,456 --> 01:02:04,000\nDois três\n';
    expect(formatSrt(parseSrt(source).captions)).toBe(source);
  });
});
