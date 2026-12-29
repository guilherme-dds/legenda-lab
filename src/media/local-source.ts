import { CustomSource } from 'mediabunny';
import type { LocalVideo } from './video-file';

/** The most that the desktop app sends per request. */
const PIECE_BYTES = 1000 * 1024;

async function readPiece(url: string, start: number, end: number): Promise<Uint8Array> {
  const response = await fetch(url, { headers: { Range: `bytes=${start}-${end - 1}` } });
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (response.status !== 206 || bytes.length !== end - start) {
    throw new Error(`Cannot read the video: status ${response.status}, ${bytes.length} bytes`);
  }
  return bytes;
}

/**
 * Reads a video of the desktop app. Mediabunny's own `UrlSource` waits for each piece before it
 * asks for the next one; asking for all of them together takes about half of the time.
 */
export function createLocalSource({ url, size }: LocalVideo): CustomSource {
  return new CustomSource({
    getSize: () => size,
    read: async (start, end) => {
      const bytes = new Uint8Array(end - start);
      const pieces = [];
      for (let from = start; from < end; from += PIECE_BYTES) {
        const piece = readPiece(url, from, Math.min(from + PIECE_BYTES, end));
        pieces.push(piece.then((content) => bytes.set(content, from - start)));
      }
      await Promise.all(pieces);
      return bytes;
    },
    // Every request has a cost, so it is better to ask for more at once.
    prefetchProfile: 'network',
    maxCacheSize: 64 * 1024 ** 2,
  });
}
