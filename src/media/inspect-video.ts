import { AppError } from '@/core/errors';
import type { Size } from '@/core/frame';
import { openInput } from './open-input';
import type { VideoFile } from './video-file';

/** The exported file is built in memory, and browsers cap a single buffer near 2 GB. */
const MAX_FILE_BYTES = 2 * 1024 ** 3;

export type VideoInfo = { duration: number; size: Size; frameRate: number; hasAudio: boolean };

/** Enough packets to estimate the frame rate without reading the whole file. */
const FRAME_RATE_SAMPLE = 60;

/** Checks that a file can be edited, so problems show up when it is opened. */
export async function inspectVideo(file: VideoFile): Promise<VideoInfo> {
  if (file.size > MAX_FILE_BYTES) throw new AppError('file-too-large', `${file.size} bytes`);
  using input = await openInput(file);
  const video = await input.getPrimaryVideoTrack();
  if (!video) throw new AppError('no-video', 'The file has no video track');
  if (!(await video.canDecode())) {
    throw new AppError('unsupported-format', `Cannot decode codec ${await video.getCodec()}`);
  }
  const audio = await input.getPrimaryAudioTrack();
  const { averagePacketRate } = await video.computePacketStats(FRAME_RATE_SAMPLE);
  return {
    duration: await input.computeDuration(),
    size: { width: await video.getDisplayWidth(), height: await video.getDisplayHeight() },
    frameRate: averagePacketRate || 30,
    hasAudio: audio !== null,
  };
}
