import {
  BufferTarget,
  Conversion,
  EncodedPacketSink,
  Mp4OutputFormat,
  Output,
  Quality,
  type Input,
} from 'mediabunny';
import { AppError } from '../core/errors';
import { openInput } from '../media/open-input';
import { drawCaption } from '../rendering/draw-caption';
import { serveTask } from '../workers/serve-task';
import type { ExportRequest, ExportResult } from './export-video';

async function firstAudioPacket(input: Input): Promise<Uint8Array | null> {
  const track = await input.getPrimaryAudioTrack();
  const packet = track && (await new EncodedPacketSink(track).getFirstPacket());
  return packet?.data ?? null;
}

/** Mediabunny does not report whether it copied a track, so the encoded bytes are compared. */
async function describeAudio(source: Input, video: Blob): Promise<ExportResult['audio']> {
  using output = await openInput(video);
  const [before, after] = await Promise.all([firstAudioPacket(source), firstAudioPacket(output)]);
  if (!before || !after) return 'none';
  const identical =
    before.length === after.length && before.every((byte, index) => byte === after[index]);
  return identical ? 'copied' : 'transcoded';
}

serveTask<ExportRequest, ExportResult, number>(async ({ file, captions }, onProgress) => {
  const start = performance.now();
  using input = await openInput(file);
  // The output starts at 0, so captions (in file time) need the source's own start offset.
  const timeOffset = Math.max(0, await input.getFirstTimestamp());
  const target = new BufferTarget();
  let ctx: OffscreenCanvasRenderingContext2D | null = null;

  const conversion = await Conversion.init({
    input,
    output: new Output({ format: new Mp4OutputFormat(), target }),
    tracks: 'primary',
    video: {
      codec: 'avc',
      quality: new Quality('high'),
      process: (sample) => {
        const size = { width: sample.displayWidth, height: sample.displayHeight };
        ctx ??= new OffscreenCanvas(size.width, size.height).getContext('2d', { alpha: false });
        if (!ctx) throw new AppError('unsupported-browser', 'Canvas 2D is not available');
        sample.draw(ctx, 0, 0, size.width, size.height);
        drawCaption(ctx, size, captions, sample.timestamp + timeOffset);
        return ctx.canvas;
      },
    },
    showWarnings: false,
  });

  const lost = conversion.discardedTracks.filter(
    ({ reason }) => reason !== 'discarded_by_user' && !reason.startsWith('max_track_count'),
  );
  if (!conversion.isValid || lost.length > 0) {
    const reasons = lost.map(({ track, reason }) => `${track.type}: ${reason}`).join(', ');
    throw new AppError('unsupported-format', `Cannot export this file (${reasons})`);
  }

  conversion.onProgress = onProgress;
  await conversion.execute();
  if (!target.buffer) throw new Error('Export produced no data');

  const video = new Blob([target.buffer], { type: 'video/mp4' });
  const exportMs = performance.now() - start;
  return { result: { video, audio: await describeAudio(input, video), exportMs } };
});
