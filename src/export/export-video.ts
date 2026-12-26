import type { CaptionStyle } from '../core/caption-style';
import type { Framing } from '../core/frame';
import type { Caption } from '../core/types';
import { runWorkerTask } from '../workers/run-worker-task';

export type ExportRequest = {
  file: Blob;
  captions: Caption[];
  style: CaptionStyle;
  framing: Framing;
};
export type ExportResult = {
  video: Blob;
  /** 'none' when the source has no audio. */
  audio: 'copied' | 'transcoded' | 'none';
  exportMs: number;
};

type Options = { signal: AbortSignal; onProgress: (progress: number) => void };

export function exportVideo(
  request: ExportRequest,
  options: Options,
): Promise<ExportResult> {
  return runWorkerTask<ExportRequest, ExportResult, number>({
    createWorker: () =>
      new Worker(new URL('./export-video.worker.ts', import.meta.url), { type: 'module' }),
    request,
    ...options,
  });
}
