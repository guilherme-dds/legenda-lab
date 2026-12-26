import { describe, expect, it } from 'vitest';
import { splitAtPauses } from './segments';

const RATE = 1000;

/** Builds audio from [seconds, amplitude] parts, alternating sign like a square wave. */
const audio = (...parts: [number, number][]) =>
  Float32Array.from(
    parts.flatMap(([seconds, amplitude]) =>
      Array.from({ length: seconds * RATE }, (_, i) => (i % 2 ? -amplitude : amplitude)),
    ),
  );

describe('splitAtPauses', () => {
  it('returns nothing for empty audio', () => {
    expect(splitAtPauses(new Float32Array(), RATE)).toEqual([]);
  });

  it('separates speech at pauses and keeps some padding', () => {
    const segments = splitAtPauses(audio([1, 0], [2, 0.5], [1, 0], [2, 0.5], [1, 0]), RATE);
    expect(segments).toHaveLength(2);
    expect(segments[0]?.start).toBeCloseTo(0.8, 1);
    expect(segments[0]?.end).toBeCloseTo(3.2, 1);
    expect(segments[1]?.start).toBeCloseTo(3.8, 1);
  });

  it('keeps short pauses inside a segment', () => {
    expect(splitAtPauses(audio([1, 0], [1, 0.5], [0.3, 0], [1, 0.5], [1, 0]), RATE)).toHaveLength(
      1,
    );
  });

  it('finds quiet speech', () => {
    expect(splitAtPauses(audio([1, 0.0005], [2, 0.01], [1, 0.0005]), RATE)).toHaveLength(1);
  });

  it('cuts continuous sound without gaps, below the model limit', () => {
    const segments = splitAtPauses(audio([70, 0.5]), RATE);
    expect(segments[0]?.start).toBe(0);
    expect(segments.at(-1)?.end).toBe(70);
    segments.forEach((segment, index) => {
      expect(segment.end - segment.start).toBeLessThanOrEqual(28);
      if (index > 0) expect(segment.start).toBe(segments[index - 1]?.end);
    });
  });
});
