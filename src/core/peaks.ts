export const PEAKS_PER_SECOND = 100;
/** Quieter recordings than this are treated as silence instead of being amplified. */
const MIN_LOUDNESS = 0.01;

/** Summary of an audio track for drawing its waveform: the loudest sample of each instant. */
export class PeakCollector {
  private readonly peaks: Float32Array<ArrayBuffer>;

  constructor(duration: number) {
    this.peaks = new Float32Array(Math.ceil(duration * PEAKS_PER_SECOND));
  }

  /** `time` is when the first sample plays; anything outside the track is ignored. */
  add(samples: Float32Array, sampleRate: number, time: number): void {
    const { peaks } = this;
    const perSample = PEAKS_PER_SECOND / sampleRate;
    const offset = time * PEAKS_PER_SECOND;
    for (let i = 0; i < samples.length; i++) {
      const index = Math.floor(offset + i * perSample);
      const value = Math.abs(samples[i] ?? 0);
      if (value > (peaks[index] ?? Infinity)) peaks[index] = value;
    }
  }

  /** Peaks from 0 to 1, where 1 is the loudest moment of the track. */
  finish(): Float32Array<ArrayBuffer> {
    const loudest = this.peaks.reduce((max, peak) => Math.max(max, peak), MIN_LOUDNESS);
    return this.peaks.map((peak) => peak / loudest);
  }
}
