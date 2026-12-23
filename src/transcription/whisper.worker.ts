import {
  AutomaticSpeechRecognitionPipeline,
  pipeline,
  WhisperTextStreamer,
  type DataType,
  type ProgressInfo,
} from '@huggingface/transformers';
import { AppError } from '../core/errors';
import type { RawWord } from '../core/words';
import { serveTask } from '../workers/serve-task';
import {
  WHISPER_MODELS,
  type WhisperDevice,
  type WhisperProgress,
  type WhisperRequest,
  type WhisperResult,
} from './whisper-protocol';

const SAMPLE_RATE = 16_000;
const WINDOW_SECONDS = 30;
const OVERLAP_SECONDS = 5;

type Precision = { dtype: Record<string, DataType>; gpu: string | null };

async function choosePrecision(device: WhisperDevice): Promise<Precision> {
  if (device === 'wasm') {
    return { dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, gpu: null };
  }
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new AppError('unsupported-browser', 'WebGPU is not available');
  const encoder = adapter.features.has('shader-f16') ? 'fp16' : 'fp32';
  const { vendor, architecture } = adapter.info;
  return {
    dtype: { encoder_model: encoder, decoder_model_merged: 'q4' },
    gpu: `${vendor} ${architecture}`.trim(),
  };
}

function toModelError(error: unknown): unknown {
  const message = error instanceof Error ? error.message : String(error);
  return /fetch|network|load file|locate file/i.test(message)
    ? new AppError('model-download', message)
    : error;
}

serveTask<WhisperRequest, WhisperResult, WhisperProgress>(async (request, onProgress) => {
  const { audio, language, model, device } = request;
  const { dtype, gpu } = await choosePrecision(device);

  // 'progress_total' counts an fp32 encoder that is never downloaded, so files are summed here.
  const files = new Map<string, { loaded: number; total: number }>();
  const sumFiles = (key: 'loaded' | 'total') =>
    [...files.values()].reduce((sum, file) => sum + file[key], 0);
  const loadStart = performance.now();
  const transcriber = await pipeline('automatic-speech-recognition', WHISPER_MODELS[model], {
    device,
    dtype,
    progress_callback: (info: ProgressInfo) => {
      if (info.status !== 'progress') return;
      files.set(info.file, { loaded: info.loaded, total: info.total });
      onProgress({ stage: 'download', loaded: sumFiles('loaded'), total: sumFiles('total') });
    },
  }).catch((error: unknown) => {
    throw toModelError(error);
  });
  if (!(transcriber instanceof AutomaticSpeechRecognitionPipeline)) {
    throw new Error('Unexpected pipeline type');
  }
  const modelBytes = sumFiles('total');
  const loadMs = performance.now() - loadStart;

  const duration = audio.length / SAMPLE_RATE;
  const reportTime = (seconds: number) =>
    onProgress({ stage: 'transcribe', progress: Math.min(seconds / duration, 1) });

  const start = performance.now();
  const output = await transcriber(audio, {
    language,
    task: 'transcribe',
    return_timestamps: 'word',
    ...(duration > WINDOW_SECONDS && {
      chunk_length_s: WINDOW_SECONDS,
      stride_length_s: OVERLAP_SECONDS,
    }),
    streamer: new WhisperTextStreamer(
      transcriber.tokenizer as ConstructorParameters<typeof WhisperTextStreamer>[0],
      { callback_function: () => {}, on_chunk_start: reportTime, on_chunk_end: reportTime },
    ),
  });
  const transcribeMs = performance.now() - start;

  const words: RawWord[] = (output.chunks ?? []).map(({ text, timestamp }) => ({ text, timestamp }));
  return {
    result: { words, dtype: Object.values(dtype).join(' + '), gpu, modelBytes, loadMs, transcribeMs },
  };
});
