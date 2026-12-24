import type { Segment } from '../core/segments';
import type { RawWord } from '../core/words';

export type WhisperDevice = 'webgpu' | 'wasm';

export const WHISPER_MODELS = {
  base: 'onnx-community/whisper-base_timestamped',
  small: 'onnx-community/whisper-small_timestamped',
  turbo: 'onnx-community/whisper-large-v3-turbo_timestamped',
} as const;
export type WhisperModel = keyof typeof WHISPER_MODELS;

export type WhisperRequest = {
  audio: Float32Array;
  segments: Segment[];
  language: string;
  model: WhisperModel;
  device: WhisperDevice;
};

export type WhisperProgress =
  | { stage: 'download'; loaded: number; total: number }
  | { stage: 'transcribe'; progress: number };

export type WhisperResult = {
  /** One list per segment, with times relative to its start. */
  words: RawWord[][];
  dtype: string;
  gpu: string | null;
  modelBytes: number;
  loadMs: number;
  transcribeMs: number;
};
