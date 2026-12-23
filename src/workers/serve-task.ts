import { serializeError } from '../core/errors';
import type { WorkerReply } from './protocol';

type TaskOutput<Result> = { result: Result; transfer?: Transferable[] };

/** Worker-side counterpart of runWorkerTask. */
export function serveTask<Request, Result, Progress>(
  handler: (
    request: Request,
    onProgress: (progress: Progress) => void,
  ) => Promise<TaskOutput<Result>>,
): void {
  const reply = (message: WorkerReply<Result, Progress>, transfer: Transferable[] = []) =>
    self.postMessage(message, { transfer });

  self.onmessage = (event: MessageEvent<Request>) => {
    handler(event.data, (progress) => reply({ type: 'progress', progress })).then(
      ({ result, transfer }) => reply({ type: 'done', result }, transfer),
      (error: unknown) => reply({ type: 'error', error: serializeError(error) }),
    );
  };
}
