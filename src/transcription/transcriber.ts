import type { Word } from '../core/types';

export interface Transcriber {
  transcribe(
    audio: Float32Array, // mono, 16 kHz
    options: {
      language: string;
      signal: AbortSignal;
      onProgress: (progress: number) => void;
    },
  ): Promise<Word[]>;
}
