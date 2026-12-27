import { describe, expect, it } from 'vitest';
import {
  dragPosition,
  keepInside,
  moveBlocks,
  setCaptionPositions,
  surround,
} from './caption-position';
import type { Caption } from './types';

const base = {
  size: { x: 0.4, y: 0.1 },
  tolerance: { x: 0.02, y: 0.02 },
  usual: { x: 0.5, y: 0.72 },
};

describe('dragPosition', () => {
  it('snaps each axis on its own', () => {
    expect(dragPosition({ ...base, target: { x: 0.51, y: 0.4 } })).toEqual({ x: 0.5, y: 0.4 });
    expect(dragPosition({ ...base, target: { x: 0.45, y: 0.49 } })).toEqual({ x: 0.45, y: 0.5 });
  });

  it('snaps to the usual height', () => {
    expect(dragPosition({ ...base, target: { x: 0.4, y: 0.73 } }).y).toBe(0.72);
  });

  it('stays inside the frame', () => {
    const { x, y } = dragPosition({ ...base, target: { x: -1, y: 2 } });
    expect(x).toBeCloseTo(0.23);
    expect(y).toBeCloseTo(0.92);
  });
});

it('centres what is too big to fit', () => {
  expect(keepInside(0.1, 0.98)).toBe(0.5);
});

describe('blocks moved together', () => {
  const blocks = [
    { id: 'a', position: { x: 0.5, y: 0.5 }, size: { x: 0.4, y: 0.1 } },
    { id: 'b', position: { x: 0.6, y: 0.6 }, size: { x: 0.6, y: 0.1 } },
  ];

  it('finds the area around them', () => {
    const { position, size } = surround(blocks);
    expect([position.x, position.y, size.x, size.y].map((n) => Number(n.toFixed(6)))).toEqual([
      0.6, 0.55, 0.6, 0.2,
    ]);
  });

  it('keeps the distance between them', () => {
    const moved = moveBlocks(blocks, { x: 0.5, y: 0.35 });
    expect(moved.get('a')?.x).toBeCloseTo(0.4);
    expect(moved.get('a')?.y).toBeCloseTo(0.3);
    expect(moved.get('b')?.x).toBeCloseTo(0.5);
    expect(moved.get('b')?.y).toBeCloseTo(0.4);
  });
});

describe('setCaptionPositions', () => {
  const captions: Caption[] = ['a', 'b'].map((id) => ({ id, words: [], start: 0, end: 1 }));

  it('changes one caption and gives the usual place back', () => {
    const moved = setCaptionPositions(captions, new Map([['a', { x: 0.3, y: 0.4 }]]));
    expect(moved.map(({ position }) => position)).toEqual([{ x: 0.3, y: 0.4 }, undefined]);
    expect(setCaptionPositions(moved, new Map([['a', null]]))[0]?.position).toBeUndefined();
  });

  it('returns the same array when nothing changes', () => {
    expect(setCaptionPositions(captions, new Map([['a', null]]))).toBe(captions);
    expect(setCaptionPositions(captions, new Map([['x', { x: 0, y: 0 }]]))).toBe(captions);
  });
});
