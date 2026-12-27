import { expect, it } from 'vitest';
import { completeStyle, STYLE_PRESETS, type CaptionStyle } from './caption-style';

it('gives a style saved before the shadow existed the one of its preset', () => {
  const { shadow, ...old } = { ...STYLE_PRESETS.glow, size: 0.1 };
  const completed = completeStyle(old as CaptionStyle);
  expect(completed).toEqual({ ...old, shadow });
  expect(completeStyle({ ...completed, shadow: 0 }).shadow).toBe(0);
});
