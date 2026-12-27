import { describe, expect, it } from 'vitest';
import { formatAgo, formatBytes, formatPercent, parseColor, parsePercent } from './format';

it.each([
  [0, '0 B'],
  [999, '999 B'],
  [48_300_000, '48 MB'],
  [1_240_000_000, '1,2 GB'],
])('formats %d bytes as %s', (bytes, expected) => {
  expect(formatBytes(bytes)).toBe(expected);
});

describe('formatAgo', () => {
  const now = new Date(2026, 11, 27, 12).getTime();
  const minutes = (count: number) => formatAgo(now - count * 60_000, now);

  it('uses the largest unit that fits', () => {
    expect(minutes(0.5)).toBe('agora');
    expect(minutes(5)).toBe('há 5 minutos');
    expect(minutes(125)).toBe('há 2 horas');
    expect(minutes(3 * 24 * 60)).toBe('há 3 dias');
  });

  it('shows the date after a week', () => {
    expect(minutes(10 * 24 * 60)).toBe('17/12/2026');
  });

  it('accepts a clock that went back', () => {
    expect(minutes(-10)).toBe('agora');
  });
});

it('reads percentages the way people type them', () => {
  for (const text of ['4,3%', '4.3', ' 4,3 % ']) expect(parsePercent(text)).toBeCloseTo(0.043);
  expect(parsePercent(formatPercent(0.725))).toBeCloseTo(0.725);
  for (const text of ['', '%', 'dez', '1,2,3']) expect(parsePercent(text)).toBeNull();
});

it('reads colours with or without the hash, in the short form too', () => {
  for (const text of ['#FFDD33', 'ffdd33', '#fd3 ']) expect(parseColor(text)).toBe('#ffdd33');
  for (const text of ['', 'red', '#ffdd3']) expect(parseColor(text)).toBeNull();
});
