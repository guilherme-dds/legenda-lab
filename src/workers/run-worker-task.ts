import { AppError } from '../core/errors';
import type { WorkerReply } from './protocol';

type TaskOptions<Request, Progress> = {
  createWorker: () => Worker;
  request: Request;
  transfer?: Transferable[];
  signal: AbortSignal;
  onProgress: (progress: Progress) => void;
};

/**
 * Runs one task in a fresh worker and terminates it at the end. Terminating is also how
 * cancellation works: it stops busy WASM/GPU code at once and releases all of its memory.
 */
export function runWorkerTask<Request, Result, Progress>(
  options: TaskOptions<Request, Progress>,
): Promise<Result> {
  const { createWorker, request, transfer = [], signal, onProgress } = options;

  return new Promise<Result>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = createWorker();

    const finish = (settle: () => void) => {
      signal.removeEventListener('abort', onAbort);
      worker.terminate();
      settle();
    };
    const onAbort = () => finish(() => reject(signal.reason as Error));
    signal.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (event: MessageEvent<WorkerReply<Result, Progress>>) => {
      const reply = event.data;
      switch (reply.type) {
        case 'progress':
          onProgress(reply.progress);
          break;
        case 'done':
          finish(() => resolve(reply.result));
          break;
        case 'error':
          finish(() => reject(new AppError(reply.error.code, reply.error.message)));
          break;
      }
    };
    worker.onerror = (event) => {
      finish(() => reject(new AppError('unknown', event.message || 'Worker failed to start')));
    };

    worker.postMessage(request, transfer);
  });
}
