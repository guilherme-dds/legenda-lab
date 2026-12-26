import { describe, expect, it } from 'vitest';
import { layoutCaption } from './layout-caption';

const frame = { width: 1000, height: 2000 };
/** Every character is 50 px wide at the requested size of 100 px. */
const options = { fontSize: 100, position: 0.5, measure: (text: string) => text.length * 50 };

describe('layoutCaption', () => {
  it('centres a single line', () => {
    const { words } = layoutCaption(['aaaa', 'bb'], frame, options);
    expect(words).toEqual([
      { text: 'aaaa', x: 425, y: 1000 },
      { text: 'bb', x: 625, y: 1000 },
    ]);
  });

  it('balances lines instead of leaving one word alone', () => {
    const { words } = layoutCaption(['aaaa', 'bbbb', 'cccc', 'dddd'], frame, options);
    expect(words.map((word) => word.y)).toEqual([940, 940, 1060, 1060]);
  });

  it('shrinks the text when a word is wider than the frame', () => {
    const { words, fontSize } = layoutCaption(['a'.repeat(40)], frame, options);
    expect(fontSize).toBeCloseTo(43);
    expect(words).toHaveLength(1);
  });

  it('keeps the block inside the frame', () => {
    expect(layoutCaption(['a'], frame, { ...options, position: 0 }).words[0]?.y).toBe(120);
    expect(layoutCaption(['a'], frame, { ...options, position: 1 }).words[0]?.y).toBe(1880);
  });

  it('accepts a caption without words', () => {
    expect(layoutCaption([], frame, options).words).toEqual([]);
  });
});
