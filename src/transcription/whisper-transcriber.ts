import { isSilent } from '../core/audio';
import { AppError } from '../core/errors';
import { splitAtPauses } from '../core/segments';
import type { Word } from '../core/types';
import { findWidespreadProblem, joinSegments } from '../core/words';
import { runWorkerTask } from '../workers/run-worker-task';
import type { Transcriber } from './transcriber';
import type {
  WhisperDevice,
  WhisperModel,
  WhisperProgress,
  WhisperRequest,
  WhisperResult,
} from './whisper-protocol';

const SAMPLE_RATE = 16_000;

/**
 * Transformers.js 4.3.2 reports words late (huggingface/transformers.js#1809). The value was
 * measured in docs/viabilidade.md; measure again before changing the pinned library version.
 */
const TIMESTAMP_DELAY = 0.25;

export type WhisperSetup = { model: WhisperModel; device: WhisperDevice };

/** The large model needs a GPU; without one, the small model keeps the wait bearable. */
const DEFAULT_SETUPS: readonly WhisperSetup[] = [
  { model: 'turbo', device: 'webgpu' },
  { model: 'small', device: 'wasm' },
];

type WhisperOptions = {
  /** In order of preference; the next one is tried when one fails. */
  setups?: readonly WhisperSetup[];
  onDownload?: (loaded: number, total: number) => void;
  onFallback?: (failed: WhisperSetup, error: unknown) => void;
};

export class WhisperTranscriber implements Transcriber {
  private readonly options: WhisperOptions;

  constructor(options: WhisperOptions = {}) {
    this.options = options;
  }

  async transcribe(
    audio: Float32Array,
    { language, signal, onProgress }: Parameters<Transcriber['transcribe']>[1],
  ): Promise<Word[]> {
    const { setups = DEFAULT_SETUPS, onDownload, onFallback } = this.options;
    if (isSilent(audio)) throw new AppError('no-speech', 'The audio is silent');

    const segments = splitAtPauses(audio, SAMPLE_RATE);
    let lastError: unknown = new AppError('unknown', 'No device to run on');

    for (const setup of setups) {
      try {
        // The audio is copied, not transferred, so it survives for the next device.
        const { words: raw } = await runWorkerTask<
          WhisperRequest,
          WhisperResult,
          WhisperProgress
        >({
          createWorker: () =>
            new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' }),
          request: { audio, segments, language, ...setup },
          signal,
          onProgress: (update) => {
            if (update.stage === 'download') onDownload?.(update.loaded, update.total);
            else onProgress(update.progress);
          },
        });

        const problem = findWidespreadProblem(raw, segments);
        if (problem) throw new AppError('invalid-timestamps', `Invalid word times: ${problem}`);

        const words = joinSegments(raw, segments, TIMESTAMP_DELAY);
        if (words.length === 0) throw new AppError('no-speech', 'No speech detected');
        return words;
      } catch (error) {
        if (!canRetryOnAnotherDevice(error, signal)) throw error;
        onFallback?.(setup, error);
        lastError = error;
      }
    }
    throw lastError;
  }
}

function canRetryOnAnotherDevice(error: unknown, signal: AbortSignal): boolean {
  if (signal.aborted) return false;
  return !(error instanceof AppError && ['no-speech', 'model-download'].includes(error.code));
}
