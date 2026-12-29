import { runWorkerTask } from '@/workers/run-worker-task';
import type { VideoFile } from './video-file';

export type ExtractAudioRequest = { file: VideoFile };

/** Mono 16 kHz samples, where index 0 is time 0 of the media file. */
export type ExtractedAudio = { samples: Float32Array<ArrayBuffer>; duration: number };

type Options = { signal: AbortSignal; onProgress: (progress: number) => void };

export function extractAudio(file: VideoFile, options: Options): Promise<ExtractedAudio> {
  return runWorkerTask<ExtractAudioRequest, ExtractedAudio, number>({
    createWorker: () =>
      new Worker(new URL('./extract-audio.worker.ts', import.meta.url), { type: 'module' }),
    request: { file },
    ...options,
  });
}
