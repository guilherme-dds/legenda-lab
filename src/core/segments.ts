/** Stretch of speech, in seconds. */
export type Segment = { start: number; end: number };

const FRAME_SECONDS = 0.03;
const MIN_PAUSE = 0.5;
const MIN_SPEECH = 0.15;
const PADDING = 0.2;
const MAX_SEGMENT = 28; // Whisper sees at most 30 s at a time
const QUIETEST_LEVEL = -65; // dBFS; digital silence would otherwise skew the noise floor
const MIN_DYNAMIC_RANGE = 12; // dB; below this, speech and background cannot be told apart

function measureLevels(samples: Float32Array, frameLength: number): number[] {
  const levels: number[] = [];
  for (let offset = 0; offset < samples.length; offset += frameLength) {
    const frame = samples.subarray(offset, offset + frameLength);
    const power = frame.reduce((sum, sample) => sum + sample * sample, 0) / frame.length;
    levels.push(Math.max(10 * Math.log10(power), QUIETEST_LEVEL));
  }
  return levels;
}

function percentile(sorted: readonly number[], ratio: number): number {
  return sorted[Math.floor((sorted.length - 1) * ratio)] ?? QUIETEST_LEVEL;
}

/** Frame ranges louder than the background, with short pauses kept inside. */
function findSpeech(levels: readonly number[]): Segment[] {
  const sorted = levels.toSorted((a, b) => a - b);
  const floor = percentile(sorted, 0.1);
  const range = percentile(sorted, 0.95) - floor;
  if (range < MIN_DYNAMIC_RANGE) return [{ start: 0, end: levels.length }];

  const threshold = floor + range * 0.3;
  const speech: Segment[] = [];
  levels.forEach((level, index) => {
    if (level < threshold) return;
    const current = speech.at(-1);
    if (current && index - current.end < MIN_PAUSE / FRAME_SECONDS) current.end = index + 1;
    else speech.push({ start: index, end: index + 1 });
  });
  return speech.filter(({ start, end }) => end - start >= MIN_SPEECH / FRAME_SECONDS);
}

/** Cuts long ranges at their quietest frame, so words are rarely split. */
function limitLength(range: Segment, levels: readonly number[], maxFrames: number): Segment[] {
  const pieces: Segment[] = [];
  let { start } = range;
  while (range.end - start > maxFrames) {
    let cut = start + Math.floor(maxFrames / 2);
    for (let index = cut; index < start + maxFrames; index++) {
      if ((levels[index] ?? 0) < (levels[cut] ?? 0)) cut = index;
    }
    pieces.push({ start, end: cut });
    start = cut;
  }
  return [...pieces, { start, end: range.end }];
}

/**
 * Splits audio at pauses so each piece can be transcribed on its own. This replaces the
 * overlapping windows of Transformers.js, whose merge step fails when sentences repeat.
 */
export function splitAtPauses(samples: Float32Array, sampleRate: number): Segment[] {
  if (samples.length === 0) return [];
  const duration = samples.length / sampleRate;
  const levels = measureLevels(samples, Math.round(FRAME_SECONDS * sampleRate));
  const maxFrames = Math.floor((MAX_SEGMENT - 2 * PADDING) / FRAME_SECONDS);

  const pieces = findSpeech(levels).flatMap((range) => limitLength(range, levels, maxFrames));
  return pieces.map(({ start, end }, index) => {
    const touchesPrevious = pieces[index - 1]?.end === start;
    const touchesNext = pieces[index + 1]?.start === end;
    return {
      start: Math.max(0, start * FRAME_SECONDS - (touchesPrevious ? 0 : PADDING)),
      end: Math.min(duration, end * FRAME_SECONDS + (touchesNext ? 0 : PADDING)),
    };
  });
}
