import { AudioSampleSink } from 'mediabunny';
import { AppError } from '@/core/errors';
import { PeakCollector } from '@/core/peaks';
import { serveTask } from '@/workers/serve-task';
import type { ExtractPeaksRequest } from './extract-peaks';
import { openInput } from './open-input';

serveTask<ExtractPeaksRequest, Float32Array<ArrayBuffer>, never>(async ({ file }) => {
  using input = await openInput(file);
  const track = await input.getPrimaryAudioTrack();
  if (!track) throw new AppError('no-audio', 'The file has no audio track');

  const collector = new PeakCollector(await input.computeDuration());
  let buffer = new Float32Array(0);
  for await (const sample of new AudioSampleSink(track).samples()) {
    const { numberOfFrames, sampleRate, timestamp } = sample;
    if (buffer.length < numberOfFrames) buffer = new Float32Array(numberOfFrames);
    // The first channel is enough to see where the speech is.
    sample.copyTo(buffer, { planeIndex: 0, format: 'f32-planar' });
    sample.close();
    collector.add(buffer.subarray(0, numberOfFrames), sampleRate, timestamp);
  }
  const peaks = collector.finish();
  return { result: peaks, transfer: [peaks.buffer] };
});
