const SILENCE_PEAK = 0.003; // about -50 dBFS

/** Whisper invents sentences for silent audio, so silence is detected before running it. */
export function isSilent(samples: Float32Array): boolean {
  return samples.every((sample) => Math.abs(sample) < SILENCE_PEAK);
}
