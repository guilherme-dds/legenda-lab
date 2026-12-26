import { describe, expect, it } from 'vitest';
import { needsFraming, outputSize, placeSource } from './frame';

const wide = { width: 2560, height: 1440 };
const tall = { width: 1080, height: 1920 };

describe('outputSize', () => {
  it('keeps the original size, rounded to even numbers', () => {
    expect(outputSize({ width: 1279, height: 721 }, 'original')).toEqual({
      width: 1280,
      height: 722,
    });
  });

  it('uses the standard size when the shape changes', () => {
    expect(outputSize(wide, '9:16')).toEqual(tall);
    expect(outputSize(wide, '1:1')).toEqual({ width: 1080, height: 1080 });
  });

  it('keeps the resolution when the shape is already right', () => {
    expect(outputSize(wide, '16:9')).toEqual(wide);
  });
});

describe('needsFraming', () => {
  it('is true only when the shapes differ', () => {
    expect(needsFraming(wide, { width: 1920, height: 1080 })).toBe(false);
    expect(needsFraming(wide, tall)).toBe(true);
  });
});

describe('placeSource', () => {
  const framing = { format: '9:16', mode: 'fill', focus: 0.5 } as const;

  it('covers the output and centres the crop', () => {
    const rect = placeSource(wide, tall, framing);
    expect(rect.height).toBe(1920);
    expect(rect.width).toBeCloseTo(3413.33);
    expect(rect.x).toBeCloseTo(-1166.67);
    expect(rect.y).toBe(0);
  });

  it('moves the crop with the focus, never showing an empty edge', () => {
    expect(placeSource(wide, tall, { ...framing, focus: 0 }).x).toBe(0);
    const right = placeSource(wide, tall, { ...framing, focus: 1 });
    expect(right.x + right.width).toBeCloseTo(1080);
  });

  it('shows the whole picture in the middle when fitting, whatever the focus', () => {
    const rect = placeSource(wide, tall, { ...framing, mode: 'fit', focus: 0 });
    expect(rect).toEqual({ x: 0, y: 656.25, width: 1080, height: 607.5 });
  });
});
