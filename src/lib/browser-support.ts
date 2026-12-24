/** Names of the browser features the editor needs and that are missing. */
export function findMissingFeatures(): string[] {
  const required = {
    WebCodecs: 'VideoDecoder' in window && 'VideoEncoder' in window && 'AudioDecoder' in window,
    OffscreenCanvas: 'OffscreenCanvas' in window,
    WebAssembly: 'WebAssembly' in window,
  };
  return Object.entries(required).flatMap(([name, available]) => (available ? [] : [name]));
}

export const hasWebGpu = 'gpu' in navigator;
