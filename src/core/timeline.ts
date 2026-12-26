const RULER_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const MIN_LABEL_SPACING = 72;

/** Closest target within `tolerance`, or the time itself. */
export function snapTime(time: number, targets: readonly number[], tolerance: number): number {
  let best = time;
  let distance = tolerance;
  for (const target of targets) {
    if (Math.abs(target - time) <= distance) {
      best = target;
      distance = Math.abs(target - time);
    }
  }
  return best;
}

/** Start for a moved block, attracted by either of its ends. */
export function snapBlock(
  start: number,
  duration: number,
  targets: readonly number[],
  tolerance: number,
): number {
  const end = start + duration;
  const startShift = snapTime(start, targets, tolerance) - start;
  const endShift = snapTime(end, targets, tolerance) - end;
  const useEnd = startShift === 0 || (endShift !== 0 && Math.abs(endShift) < Math.abs(startShift));
  return start + (useEnd ? endShift : startShift);
}

/** Times of the ruler labels between `from` and `to`, spaced so that they stay readable. */
export function rulerTimes(from: number, to: number, pixelsPerSecond: number): number[] {
  const step =
    RULER_STEPS.find((seconds) => seconds * pixelsPerSecond >= MIN_LABEL_SPACING) ??
    Math.ceil(MIN_LABEL_SPACING / pixelsPerSecond / 600) * 600;
  const times: number[] = [];
  for (let time = Math.max(0, Math.ceil(from / step) * step); time <= to; time += step) {
    times.push(time);
  }
  return times;
}

type Span = { start: number; end: number };

/**
 * Row where each staircase begins, counting from the bottom. A staircase that would cover blocks
 * of the previous one climbs just enough to leave all of them reachable.
 */
export function stackStairs(stairs: readonly (readonly Span[])[], maxRows: number): number[] {
  const bases: number[] = [];
  stairs.forEach((blocks, index) => {
    const previous = stairs[index - 1] ?? [];
    const previousBase = bases[index - 1] ?? 0;
    const isFree = (base: number) =>
      blocks.every((block, row) => {
        const below = previous[base + row - previousBase];
        return !below || block.start >= below.end || block.end <= below.start;
      });
    let base = 0;
    while (base + blocks.length <= maxRows && !isFree(base)) base++;
    bases.push(base + blocks.length <= maxRows ? base : 0);
  });
  return bases;
}
