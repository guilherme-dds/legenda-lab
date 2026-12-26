import { expect, it } from 'vitest';
import { PeakCollector } from './peaks';

it('keeps the loudest sample of each instant, scaled to the loudest of all', () => {
  const collector = new PeakCollector(0.04);
  collector.add(new Float32Array([0.1, -0.5, 0.2, 0]), 200, 0);
  collector.add(new Float32Array([0.25, 0.1]), 200, 0.02);
  expect([...collector.finish()]).toEqual([1, expect.closeTo(0.4), 0.5, 0]);
});

it('ignores samples outside the track', () => {
  const collector = new PeakCollector(0.02);
  collector.add(new Float32Array(10).fill(1), 100, -0.05);
  expect([...collector.finish()]).toEqual([1, 1]);
});

it('does not amplify silence', () => {
  const collector = new PeakCollector(0.01);
  collector.add(new Float32Array([0.0001]), 100, 0);
  expect(collector.finish()[0]).toBeCloseTo(0.01);
});
