import type { AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

const ENCODER_FRAMES = 1500; // Whisper always encodes 30 s, at 50 frames per second
const FRAMES_PER_SECOND = 50;
const MIN_FRAMES = 10; // the library smooths attention over 7 frames

type ExtractTimestamps = (
  outputs: unknown,
  alignmentHeads: unknown,
  frames: number,
  ...rest: unknown[]
) => unknown;

/**
 * Transformers.js 4.3.2 aligns words against the whole 30 s window, so in short clips they can
 * land in the padding after the audio (huggingface/transformers.js#1809). This wraps the
 * internal alignment method to stop at the end of the audio. Returns the setter for its length.
 */
export function limitAlignment(
  transcriber: AutomaticSpeechRecognitionPipeline,
): (audioSeconds: number) => void {
  const model = transcriber.model as unknown as { _extract_token_timestamps?: ExtractTimestamps };
  const original = model._extract_token_timestamps;
  if (typeof original !== 'function') {
    throw new Error('Transformers.js internals changed: review limitAlignment');
  }

  let audioFrames = ENCODER_FRAMES;
  model._extract_token_timestamps = function (outputs, alignmentHeads, frames, ...rest) {
    // Later passes over the same clip start further in and receive fewer frames.
    const alreadyConsumed = ENCODER_FRAMES - frames;
    const remaining = Math.max(audioFrames - alreadyConsumed, MIN_FRAMES);
    return original.call(this, outputs, alignmentHeads, Math.min(frames, remaining), ...rest);
  };
  return (audioSeconds) => {
    audioFrames = Math.ceil(audioSeconds * FRAMES_PER_SECOND);
  };
}
