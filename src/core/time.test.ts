import { describe, expect, it } from 'vitest';
import { formatTime, parseTime, stepFrames } from './time';

describe('formatTime', () => {
  it.each([
    [0, '0:00.00'],
    [5.3, '0:05.30'],
    [65.256, '1:05.26'],
    [59.999, '1:00.00'],
    [3723.5, '1:02:03.50'],
    [-1, '0:00.00'],
  ])('formats %s as %s', (seconds, text) => {
    expect(formatTime(seconds)).toBe(text);
  });
});

describe('parseTime', () => {
  it.each([
    ['5.3', 5.3],
    ['5', 5],
    ['75', 75],
    [' 1:05,30 ', 65.3],
    ['1:02:03.5', 3723.5],
  ])('reads %s', (text, seconds) => {
    expect(parseTime(text)).toBeCloseTo(seconds);
  });

  it.each(['', 'abc', '-1', '1:75', '1:60:00', '1:', '1.2.3'])('rejects "%s"', (text) => {
    expect(parseTime(text)).toBeNull();
  });
});

describe('stepFrames', () => {
  it('visits every frame once in both directions', () => {
    const frameOf = (time: number) => Math.floor(time * 29.97);
    let time = 0;
    for (let frame = 1; frame <= 300; frame++) {
      time = stepFrames(time, 29.97, 1);
      expect(frameOf(time)).toBe(frame);
    }
    for (let frame = 299; frame >= 0; frame--) {
      time = stepFrames(time, 29.97, -1);
      expect(frameOf(time)).toBe(frame);
    }
  });
});
