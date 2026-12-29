import type { CaptionStyle } from '@/core/caption-style';
import type { Framing } from '@/core/frame';
import type { Caption } from '@/core/types';
import type { VideoFile } from '@/media/video-file';
import type { FontFile } from '@/rendering/register-font';
import { runWorkerTask } from '@/workers/run-worker-task';

export type ExportRequest = {
  file: VideoFile;
  captions: readonly Caption[];
  style: CaptionStyle;
  framing: Framing;
  /** Set when the style uses a font loaded from a file instead of an installed one. */
  fontFile?: FontFile;
};
export type ExportResult = {
  video: Blob;
  /** 'none' when the source has no audio. */
  audio: 'copied' | 'transcoded' | 'none';
  exportMs: number;
};

type Options = { signal: AbortSignal; onProgress: (progress: number) => void };

export function exportVideo(request: ExportRequest, options: Options): Promise<ExportResult> {
  return runWorkerTask<ExportRequest, ExportResult, number>({
    createWorker: () =>
      new Worker(new URL('./export-video.worker.ts', import.meta.url), { type: 'module' }),
    request,
    ...options,
  });
}
