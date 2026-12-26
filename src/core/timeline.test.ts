import { describe, expect, it } from 'vitest';
import { rulerTimes, snapBlock, snapTime, stackStairs } from './timeline';

describe('snapTime', () => {
  it('picks the closest target in reach', () => {
    expect(snapTime(1, [0.95, 1.02], 0.1)).toBe(1.02);
    expect(snapTime(1, [1.2], 0.1)).toBe(1);
  });
});

describe('snapBlock', () => {
  it('attaches the end that is closer to the target', () => {
    expect(snapBlock(1.05, 2, [1], 0.1)).toBeCloseTo(1);
    expect(snapBlock(1.05, 2, [3], 0.1)).toBeCloseTo(1);
    expect(snapBlock(1.05, 2, [1, 3.04], 0.1)).toBeCloseTo(1.04);
    expect(snapBlock(1.5, 2, [1], 0.1)).toBe(1.5);
  });
});

describe('rulerTimes', () => {
  it('covers the range with readable spacing', () => {
    expect(rulerTimes(3, 9, 40)).toEqual([4, 6, 8]);
    expect(rulerTimes(-5, 2, 100)).toEqual([0, 1, 2]);
  });

  it('handles very long videos', () => {
    const times = rulerTimes(0, 36_000, 0.03);
    expect(times.length).toBeLessThan(20);
    expect((times[1] ?? 0) * 0.03).toBeGreaterThanOrEqual(72);
  });
});

describe('stackStairs', () => {
  const stairs = (from: number, words: number, last: number) =>
    Array.from({ length: words }, (_, i) => ({ start: from + i, end: last + i * 0.2 }));

  it('keeps every staircase at the bottom when they do not meet', () => {
    expect(stackStairs([stairs(0, 3, 3), stairs(4, 3, 8)], 12)).toEqual([0, 0]);
  });

  it('climbs just enough to cover nothing and comes back down', () => {
    // Ends at 4, 4.2 and 4.4; the next one starts at 4.1, where only the first row is free.
    const list = [stairs(0, 3, 4), stairs(4.1, 2, 7), stairs(4.3, 2, 9), stairs(20, 2, 24)];
    expect(stackStairs(list, 12)).toEqual([0, 0, 2, 0]);
    expect(stackStairs([stairs(0, 3, 4), stairs(3.9, 2, 7)], 12)).toEqual([0, 3]);
  });

  it('gives up when there are not enough rows', () => {
    expect(stackStairs([stairs(0, 3, 4), stairs(3, 3, 7)], 5)).toEqual([0, 0]);
  });
});
