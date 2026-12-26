import { describe, expect, it } from 'vitest';
import { layoutCaption, placeBlock } from './layout-caption';

const WIDTH = 1000;
/** Every character is 50 px wide at the requested size of 100 px. */
const options = { fontSize: 100, measure: (text: string) => text.length * 50 };

describe('layoutCaption', () => {
  it('places the words of a line', () => {
    const { width, words } = layoutCaption(['aaaa', 'bb', 'c'], WIDTH, options);
    expect(width).toBe(450);
    expect(words).toEqual([
      { text: 'aaaa', x: 100, y: 60 },
      { text: 'bb', x: 300, y: 60 },
      { text: 'c', x: 425, y: 60 },
    ]);
  });

  it('balances lines instead of leaving one word alone', () => {
    const { words } = layoutCaption(['aaaa', 'bbbb', 'cccc', 'dddd'], WIDTH, options);
    expect(words.map((word) => word.y)).toEqual([60, 60, 180, 180]);
  });

  it('shrinks the text when a word is wider than the frame', () => {
    const { words, fontSize } = layoutCaption(['a'.repeat(40)], WIDTH, options);
    expect(fontSize).toBeCloseTo(43);
    expect(words).toHaveLength(1);
  });

  it('accepts a caption without words', () => {
    expect(layoutCaption([], WIDTH, options).words).toEqual([]);
  });
});

describe('placeBlock', () => {
  const single = { lane: null, height: 100, firstHeight: 100, position: 0.5, lineHeight: 100 };

  it('centres a caption that stands alone, inside the frame', () => {
    expect(placeBlock(2000, single)).toBe(950);
    expect(placeBlock(2000, { ...single, position: 0 })).toBe(60);
    expect(placeBlock(2000, { ...single, position: 1 })).toBe(1840);
  });

  it('puts the next caption right below the first one', () => {
    expect(placeBlock(2000, { ...single, lane: 'upper' })).toBe(950);
    expect(placeBlock(2000, { ...single, lane: 'lower', height: 200 })).toBe(1050);
  });

  it('ends a taller upper caption where the lower one begins', () => {
    expect(placeBlock(2000, { ...single, lane: 'upper', height: 200 })).toBe(850);
  });

  it('moves the whole sequence up when there is no room below', () => {
    expect(placeBlock(2000, { ...single, lane: 'upper', position: 1 })).toBe(1640);
    expect(placeBlock(2000, { ...single, lane: 'lower', position: 1 })).toBe(1740);
  });
});
