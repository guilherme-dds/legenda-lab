import {
  AutomaticSpeechRecognitionPipeline,
  pipeline,
  type DataType,
  type ProgressInfo,
} from '@huggingface/transformers';
import { AppError } from '@/core/errors';
import type { RawWord } from '@/core/words';
import { serveTask } from '@/workers/serve-task';
import { limitAlignment } from './limit-alignment';
import {
  WHISPER_MODELS,
  type WhisperDevice,
  type WhisperModel,
  type WhisperProgress,
  type WhisperRequest,
  type WhisperResult,
} from './whisper-protocol';

const SAMPLE_RATE = 16_000;

type Precision = { dtype: Record<string, DataType>; gpu: string | null };

async function choosePrecision(model: WhisperModel, device: WhisperDevice): Promise<Precision> {
  if (device === 'wasm') {
    return { dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' }, gpu: null };
  }
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new AppError('unsupported-browser', 'WebGPU is not available');
  const hasF16 = adapter.features.has('shader-f16');
  const { vendor, architecture } = adapter.info;
  const gpu = `${vendor} ${architecture}`.trim();
  if (model === 'turbo') {
    // The fp16 encoder alone is 1.3 GB, so both parts are quantized to 4 bits.
    const dtype = hasF16 ? 'q4f16' : 'q4';
    return { dtype: { encoder_model: dtype, decoder_model_merged: dtype }, gpu };
  }
  return {
    dtype: { encoder_model: hasF16 ? 'fp16' : 'fp32', decoder_model_merged: 'q4' },
    gpu,
  };
}

function toModelError(error: unknown): unknown {
  const message = error instanceof Error ? error.message : String(error);
  return /fetch|network|load file|locate file/i.test(message)
    ? new AppError('model-download', message)
    : error;
}

serveTask<WhisperRequest, WhisperResult, WhisperProgress>(async (request, onProgress) => {
  const { audio, segments, language, model, device } = request;
  const { dtype, gpu } = await choosePrecision(model, device);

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

  const setAudioLength = limitAlignment(transcriber);
  const start = performance.now();
  const words: RawWord[][] = [];
  for (const segment of segments) {
    const piece = audio.subarray(segment.start * SAMPLE_RATE, segment.end * SAMPLE_RATE);
    setAudioLength(piece.length / SAMPLE_RATE);
    const output = await transcriber(piece, {
      language,
      task: 'transcribe',
      return_timestamps: 'word',
    });
    words.push((output.chunks ?? []).map(({ text, timestamp }) => ({ text, timestamp })));
    onProgress({ stage: 'transcribe', progress: words.length / segments.length });
  }
  const transcribeMs = performance.now() - start;

  return {
    result: {
      words,
      dtype: Object.values(dtype).join(' + '),
      gpu,
      modelBytes,
      loadMs,
      transcribeMs,
    },
  };
});
