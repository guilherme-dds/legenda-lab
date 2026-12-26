import type { FontFile } from '../rendering/register-font';

const CACHE_NAME = 'legenda-lab-fonts';

/** Keeps a font in this browser, so it does not have to be chosen on every visit. */
export async function saveFontFile({ name, data }: FontFile): Promise<void> {
  const cache = await caches.open(CACHE_NAME);
  await cache.put(`/fonts/${encodeURIComponent(name)}`, new Response(data));
}

export async function loadFontFiles(): Promise<FontFile[]> {
  const cache = await caches.open(CACHE_NAME);
  const requests = await cache.keys();
  const files = await Promise.all(
    requests.map(async (request) => {
      const response = await cache.match(request);
      const name = decodeURIComponent(new URL(request.url).pathname.split('/').at(-1) ?? '');
      return response ? [{ name, data: await response.blob() }] : [];
    }),
  );
  return files.flat();
}
