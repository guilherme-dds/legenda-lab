export type AppErrorCode =
  | 'unsupported-browser'
  | 'unsupported-format'
  | 'file-too-large'
  | 'no-video'
  | 'no-audio'
  | 'no-speech'
  | 'model-download'
  | 'out-of-memory'
  | 'invalid-timestamps'
  | 'invalid-project'
  | 'newer-project'
  | 'unknown';

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

/** Error instances lose their class when posted between threads, so only plain data is sent. */
export type SerializedError = { code: AppErrorCode; message: string };

export function serializeError(error: unknown): SerializedError {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof AppError) return { code: error.code, message };
  if (/out of memory|allocation failed|bad_alloc|device.*lost/i.test(message)) {
    return { code: 'out-of-memory', message };
  }
  return { code: 'unknown', message };
}
