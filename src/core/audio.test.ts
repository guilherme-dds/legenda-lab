import { describe, expect, it } from 'vitest';
import { isSilent } from './audio';

describe('isSilent', () => {
  it('accepts empty audio and inaudible noise', () => {
    expect(isSilent(new Float32Array())).toBe(true);
    expect(isSilent(new Float32Array([0, 0.001, -0.002]))).toBe(true);
  });

  it('detects sound of either sign', () => {
    expect(isSilent(new Float32Array([0, 0.1]))).toBe(false);
    expect(isSilent(new Float32Array([0, -0.1]))).toBe(false);
  });
});
