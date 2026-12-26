import { describe, expect, it } from 'vitest';
import { AppError, serializeError } from './errors';

describe('serializeError', () => {
  it('keeps the code of known errors', () => {
    expect(serializeError(new AppError('no-audio', 'x'))).toEqual({
      code: 'no-audio',
      message: 'x',
    });
  });

  it('recognises memory failures', () => {
    expect(serializeError(new RangeError('Array buffer allocation failed')).code).toBe(
      'out-of-memory',
    );
  });

  it('accepts values that are not errors', () => {
    expect(serializeError('boom')).toEqual({ code: 'unknown', message: 'boom' });
  });
});
