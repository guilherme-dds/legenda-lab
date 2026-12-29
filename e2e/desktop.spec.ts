import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { captionText, SRT, VIDEO } from './editor';

const PATH = 'C:\\Vídeos\\edit do Scott.mp4';
const MOVED = 'D:\\Outra pasta\\edit do Scott.mp4';
const SUBTITLES = 'C:\\Vídeos\\legendas.srt';
const files = new Map([
  [PATH, readFileSync(VIDEO)],
  [MOVED, readFileSync(VIDEO)],
  [SUBTITLES, readFileSync(SRT)],
]);

/** Stands in for the Rust side: the page runs as in the desktop app, with these files. */
async function openApp(page: Page): Promise<{ present: Set<string>; pick: string }> {
  const computer = { present: new Set(files.keys()), pick: PATH };
  await page.route('**/__disk/**', async (route) => {
    const url = new URL(route.request().url());
    const content = files.get(decodeURIComponent(url.pathname.slice('/__disk/'.length)));
    if (!content) return route.fulfill({ status: 404 });
    const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range ?? '');
    if (!range) return route.fulfill({ body: content });
    const start = Number(range[1]);
    const end = Math.min(range[2] ? Number(range[2]) + 1 : Infinity, content.length);
    return route.fulfill({
      status: 206,
      headers: {
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end - 1}/${content.length}`,
        'Content-Type': 'video/mp4',
      },
      body: content.subarray(start, end),
    });
  });
  await page.exposeFunction('findOnComputer', (path: string | null) => {
    const found = path ?? computer.pick;
    if (!computer.present.has(found)) return null;
    return { path: found, name: found.split('\\').at(-1), size: files.get(found)?.length };
  });
  await page.addInitScript(() => {
    type Handler = (event: unknown) => void;
    type Args = { path?: string; name?: string; event?: string; handler?: number };
    const saves: { name?: string; pieces: number[]; state: string }[] = [];
    const handlers = new Map<number, Handler>();
    const listeners = new Map<string, Handler | undefined>();
    const find = (path: string | null) =>
      (window as unknown as { findOnComputer: (path: string | null) => unknown }).findOnComputer(
        path,
      );
    const commands: Record<string, (args: Args) => unknown> = {
      list_fonts: () => [],
      pick_video: () => find(null),
      open_video: ({ path }) => find(path ?? null),
      start_save: ({ name }) => saves.push({ name, pieces: [], state: 'open' }) > 0,
      write_save: (piece) => {
        if (!(piece instanceof ArrayBuffer)) throw new Error('Expected bytes');
        saves.at(-1)?.pieces.push(piece.byteLength);
      },
      finish_save: () => {
        const save = saves.at(-1);
        if (save) save.state = 'finished';
      },
      'plugin:event|listen': ({ event = '', handler = 0 }) => {
        listeners.set(event, handlers.get(handler));
        return handler;
      },
      'plugin:event|unlisten': () => null,
    };
    Object.assign(window, {
      isTauri: true,
      saves,
      dropOnWindow: (path: string) => {
        const payload = { paths: [path], position: { x: 0, y: 0 } };
        listeners.get('tauri://drag-drop')?.({ event: 'tauri://drag-drop', id: 0, payload });
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
        convertFileSrc: (path: string) => `${location.origin}/__disk/${encodeURIComponent(path)}`,
        transformCallback: (handler: Handler) => {
          handlers.set(handlers.size + 1, handler);
          return handlers.size;
        },
        invoke: (command: string, args: Args) => {
          const run = commands[command];
          return run
            ? Promise.resolve(run(args))
            : Promise.reject(new Error(`Unexpected command ${command}`));
        },
      },
    });
  });
  await page.goto('/');
  return computer;
}

const drop = (page: Page, path: string) =>
  page.evaluate((dropped) => {
    (window as unknown as { dropOnWindow: (path: string) => void }).dropOnWindow(dropped);
  }, path);

async function openWithCaptions(page: Page) {
  await page.getByRole('button', { name: 'Escolher vídeo' }).click();
  await expect(page.getByRole('button', { name: 'Transcrever' })).toBeEnabled();
  await drop(page, SUBTITLES);
  await expect(captionText(page, 1)).toHaveValue('Toda boa história');
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
}

const copies = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open('legenda-lab');
        opening.onerror = () => reject(new Error('Cannot open the database'));
        opening.onsuccess = () => {
          const count = opening.result.transaction('videos').objectStore('videos').count();
          count.onsuccess = () => {
            opening.result.close();
            resolve(count.result);
          };
        };
      }),
  );

test('a project opens its video again from where it is, without a copy', async ({ page }) => {
  await openApp(page);
  await openWithCaptions(page);
  expect(await copies(page)).toBe(0);

  await page.reload();
  await page.getByRole('button', { name: /^edit do Scott / }).click();
  await expect(captionText(page, 1)).toHaveValue('Toda boa história');
  await expect(page.locator('video')).toHaveJSProperty('error', null);
  await expect(page.locator('video')).toHaveAttribute('src', /__disk.*edit%20do%20Scott/);
});

test('a dropped video opens too', async ({ page }) => {
  await openApp(page);
  await expect(page.getByRole('button', { name: 'Escolher vídeo' })).toBeVisible();
  await expect(async () => {
    await drop(page, PATH);
    await expect(page.getByRole('button', { name: 'Transcrever' })).toBeEnabled({ timeout: 2000 });
  }).toPass();
});

test('asks for a video that was moved and remembers its new place', async ({ page }) => {
  const computer = await openApp(page);
  await openWithCaptions(page);
  computer.present.delete(PATH);
  computer.pick = MOVED;
  await page.reload();

  const project = page.getByRole('button', { name: /^edit do Scott / });
  await project.click();
  await expect(page.getByText('o vídeo não está mais no mesmo lugar')).toBeVisible();
  await page.getByRole('button', { name: 'Escolher vídeo' }).click();
  await expect(captionText(page, 1)).toHaveValue('Toda boa história');

  await page.getByRole('button', { name: 'Projetos' }).click();
  await project.click();
  await expect(captionText(page, 1)).toHaveValue('Toda boa história');
  await expect(page.locator('video')).toHaveAttribute('src', /Outra%20pasta/);
});

test('the MP4 is handed over in pieces to be saved', async ({ page }) => {
  await openApp(page);
  await openWithCaptions(page);
  await page.getByRole('button', { name: 'Exportar MP4' }).click();
  await expect(page.getByText('MP4 exportado.')).toBeVisible({ timeout: 20_000 });

  const [save] = await page.evaluate(
    () =>
      (window as unknown as { saves: { name: string; pieces: number[]; state: string }[] }).saves,
  );
  expect(save).toMatchObject({ name: 'edit do Scott-legendado.mp4', state: 'finished' });
  expect(save?.pieces.length).toBeGreaterThan(0);
  expect(Math.max(...(save?.pieces ?? []))).toBeLessThanOrEqual(8 * 1024 ** 2);
});
