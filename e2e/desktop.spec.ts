import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { parseProject } from '@/core/project-file';
import { captionText, openVideoWithCaptions, SRT, VIDEO } from './editor';

const PATH = 'C:\\Vídeos\\edit do Scott.mp4';
const MOVED = 'D:\\Outra pasta\\edit do Scott.mp4';
const SUBTITLES = 'C:\\Vídeos\\legendas.srt';
const files = new Map([
  [PATH, readFileSync(VIDEO)],
  [MOVED, readFileSync(VIDEO)],
  [SUBTITLES, readFileSync(SRT)],
]);

type Computer = { present: Set<string>; pick: string; projects: Map<string, string> };

/** Stands in for the Rust side: the page runs as in the desktop app, with these files. */
async function openApp(page: Page): Promise<Computer> {
  const projects = new Map<string, string>();
  const computer: Computer = { present: new Set(files.keys()), pick: PATH, projects };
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
  await page.exposeFunction(
    'useProjects',
    (command: string, { name = '', newName = '', content = '' }: Record<string, string>) => {
      const text = projects.get(name) ?? '';
      switch (command) {
        case 'list_projects':
          return [...projects].map(([found, saved]) => ({
            name: found,
            modified: Date.now(),
            header: saved.split('\n')[0],
          }));
        case 'read_project':
          return text;
        case 'rename_project':
          projects.delete(name);
          projects.set(newName, text);
          return newName;
        case 'delete_project':
          projects.delete(name);
          return null;
        default:
          projects.set(name, content);
          return name;
      }
    },
  );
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
      reopen_video: ({ path }) => find(path ?? null),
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
          if (/_projects?$/.test(command)) {
            type Use = (command: string, args: Args) => Promise<unknown>;
            return (window as unknown as { useProjects: Use }).useProjects(command, args ?? {});
          }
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

test('each project is a file that is renamed and deleted with it', async ({ page }) => {
  const { projects } = await openApp(page);
  await openWithCaptions(page);
  expect([...projects.keys()]).toEqual(['edit do Scott']);
  const { header, work } = parseProject(projects.get('edit do Scott') ?? '');
  expect(header).toMatchObject({ videoName: 'edit do Scott.mp4', videoPath: PATH });

  await captionText(page, 1).fill('Outro texto');
  await captionText(page, 1).press('Enter');
  await expect(() => {
    const saved = parseProject(projects.get('edit do Scott') ?? '');
    expect(saved.work.captions[0]?.words.map(({ text }) => text)).toEqual(['Outro', 'texto']);
    expect(saved.work.captions).toHaveLength(work.captions.length);
    expect(saved.header).toEqual(header);
  }).toPass();

  await page.getByRole('button', { name: 'Projetos' }).click();
  await page.getByRole('button', { name: 'Renomear edit do Scott' }).click();
  await page.getByRole('textbox', { name: 'Nome do projeto' }).fill('Parte 1/2');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^Parte 1-2 / })).toBeVisible();

  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Excluir Parte 1-2' }).click();
  await expect(page.getByText('Seus projetos aparecem aqui')).toBeVisible();
  expect(projects.size).toBe(0);
});

test('projects from the database of the window become files once', async ({ page }) => {
  await openVideoWithCaptions(page);
  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();

  const { projects } = await openApp(page);
  const project = page.getByRole('button', { name: /^video / });
  await expect(project).toHaveCount(1);
  expect(parseProject(projects.get('video') ?? '').work.captions[0]?.words[0]?.text).toBe('Toda');
  projects.set('video', projects.get('video') ?? '');
  await page.reload();
  await expect(project).toHaveCount(1);
  expect(projects.size).toBe(1);
});

test('a project from elsewhere asks for its video instead of following its path', async ({
  page,
}) => {
  const { projects } = await openApp(page);
  await openWithCaptions(page);
  const text = projects.get('edit do Scott') ?? '';
  await page.getByRole('button', { name: 'Projetos' }).click();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'de fora.legenda', mimeType: '', buffer: Buffer.from(text) });

  await expect(page.getByRole('heading', { name: 'Escolha o vídeo de novo' })).toBeVisible();
  expect(parseProject(projects.get('de fora') ?? '').header.videoPath).toBeUndefined();
  await page.getByRole('button', { name: 'Escolher vídeo' }).click();
  await expect(captionText(page, 1)).toHaveValue('Toda boa história');
  await expect(() => {
    expect(parseProject(projects.get('de fora') ?? '').header.videoPath).toBe(PATH);
  }).toPass();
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
  await expect(page.getByText('o app não encontrou o vídeo')).toBeVisible();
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
