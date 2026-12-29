import { runWorkerTask } from '@/workers/run-worker-task';
import type { VideoFile } from './video-file';

export type ExtractPeaksRequest = { file: VideoFile };

/** Peaks for the waveform, computed while decoding so the audio is never held in memory. */
export function extractPeaks(
  file: VideoFile,
  signal: AbortSignal,
): Promise<Float32Array<ArrayBuffer>> {
  return runWorkerTask<ExtractPeaksRequest, Float32Array<ArrayBuffer>, never>({
    createWorker: () =>
      new Worker(new URL('./extract-peaks.worker.ts', import.meta.url), { type: 'module' }),
    request: { file },
    signal,
    onProgress: () => {},
  });
}
