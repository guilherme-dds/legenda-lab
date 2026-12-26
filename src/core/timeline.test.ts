import { describe, expect, it } from 'vitest';
import { rulerTimes, snapBlock, snapTime } from './timeline';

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
