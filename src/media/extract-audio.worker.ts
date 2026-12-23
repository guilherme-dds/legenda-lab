import { Conversion, NullTarget, Output, WavOutputFormat } from 'mediabunny';
import { AppError } from '../core/errors';
import { serveTask } from '../workers/serve-task';
import type { ExtractAudioRequest, ExtractedAudio } from './extract-audio';
import { openInput } from './open-input';

const SAMPLE_RATE = 16_000;

serveTask<ExtractAudioRequest, ExtractedAudio, number>(async ({ file }, onProgress) => {
  using input = await openInput(file);
  const track = await input.getPrimaryAudioTrack();
  if (!track) throw new AppError('no-audio', 'The file has no audio track');

  const duration = await input.computeDuration();
  const samples = new Float32Array(Math.ceil(duration * SAMPLE_RATE));

  // The WAV output is discarded: only the resampled mono samples seen by `process` matter.
  const conversion = await Conversion.init({
    input,
    output: new Output({ format: new WavOutputFormat(), target: new NullTarget() }),
    tracks: 'primary',
    trim: { start: 0 }, // keeps sample 0 at file time 0 even if the audio starts later
    video: { discard: true },
    audio: {
      codec: 'pcm-f32',
      numberOfChannels: 1,
      sampleRate: SAMPLE_RATE,
      process: (sample) => {
        const chunk = new Float32Array(sample.numberOfFrames);
        sample.copyTo(chunk, { planeIndex: 0, format: 'f32-planar' });
        const offset = Math.round(sample.timestamp * SAMPLE_RATE);
        if (offset < samples.length) {
          samples.set(chunk.subarray(0, samples.length - offset), offset);
        }
        return sample;
      },
    },
    showWarnings: false,
  });
  if (!conversion.isValid) {
    throw new AppError('unsupported-format', `Cannot decode audio codec ${await track.getCodec()}`);
  }

  conversion.onProgress = onProgress;
  await conversion.execute();
  return { result: { samples, duration }, transfer: [samples.buffer] };
});
