import type { SerializedError } from '../core/errors';

export type WorkerReply<Result, Progress> =
  | { type: 'progress'; progress: Progress }
  | { type: 'done'; result: Result }
  | { type: 'error'; error: SerializedError };
