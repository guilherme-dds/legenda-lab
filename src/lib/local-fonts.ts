import { invoke, isTauri } from '@tauri-apps/api/core';
import type { FontFile } from '@/rendering/register-font';

const ROUTE = '/__local-fonts';

type Source = { list: () => Promise<string[]>; read: (file: string) => Promise<Blob> };

/** The desktop app reads the folder of installed fonts (see src-tauri/src/fonts.rs). */
const desktop: Source = {
  list: () => invoke<string[]>('list_fonts'),
  read: async (name) => new Blob([await invoke<ArrayBuffer>('read_font', { name })]),
};

/** The development server offers the same folder to the browser (see dev/local-fonts.ts). */
const server: Source = {
  list: async () => (await (await fetch(ROUTE)).json()) as string[],
  read: async (file) => (await fetch(`${ROUTE}/${encodeURIComponent(file)}`)).blob(),
};

/** Fonts installed on Windows, where there is a way to read them. */
export async function loadLocalFonts(): Promise<FontFile[]> {
  if (!isTauri() && !import.meta.env.DEV) return [];
  const { list, read } = isTauri() ? desktop : server;
  const files = await list();
  return Promise.all(
    files.map(async (file) => ({ name: file.replace(/\.[^.]+$/, ''), data: await read(file) })),
  );
}
