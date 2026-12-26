import type { FontFile } from '../rendering/register-font';

const ROUTE = '/__local-fonts';

/** Fonts installed on Windows, offered by the development server (see dev/local-fonts.ts). */
export async function loadLocalFonts(): Promise<FontFile[]> {
  if (!import.meta.env.DEV) return [];
  const files = (await (await fetch(ROUTE)).json()) as string[];
  return Promise.all(
    files.map(async (file) => {
      const response = await fetch(`${ROUTE}/${encodeURIComponent(file)}`);
      return { name: file.replace(/\.[^.]+$/, ''), data: await response.blob() };
    }),
  );
}
