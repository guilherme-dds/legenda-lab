import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test as base, type Page } from '@playwright/test';
import { STYLE_PRESETS } from '@/core/caption-style';
import { formatProject, parseProject } from '@/core/project-file';
import { captionText, chooseFile, SRT, VIDEO } from './editor';

const APP = fileURLToPath(new URL('../src-tauri/target/release/legenda-lab.exe', import.meta.url));
// The same as in .github/workflows/app.yml.
const PORT = 9333;

type Computer = {
  /** Where the app keeps the projects of this test, instead of the user's folder. */
  projects: string;
  /** The folder of the files that are double clicked. */
  downloads: string;
  /** Starts the app as Windows does for a double click on a file, or without one. */
  start: (file?: string) => ChildProcess;
};

const isRunning = (app: ChildProcess) => app.exitCode === null && app.signalCode === null;

const test = base.extend<{ computer: Computer }>({
  // eslint-disable-next-line no-empty-pattern
  computer: async ({}, provide, testInfo) => {
    const projects = testInfo.outputPath('projects');
    const downloads = testInfo.outputPath('downloads');
    const webview = testInfo.outputPath('webview');
    mkdirSync(downloads);
    const apps: ChildProcess[] = [];
    const start = (file?: string) => {
      const app = spawn(APP, file ? [file] : [], {
        cwd: downloads,
        env: {
          ...process.env,
          LEGENDA_LAB_PROJECTS: projects,
          WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}`,
          WEBVIEW2_USER_DATA_FOLDER: webview,
        },
        stdio: 'ignore',
      });
      apps.push(app);
      return app;
    };
    await provide({ projects, downloads, start });
    for (const app of apps.filter(isRunning)) {
      app.kill();
      await once(app, 'exit');
    }
    // The processes of the page take a moment longer to let go of their files.
    await expect(() => rmSync(webview, { recursive: true, force: true })).toPass();
  },
});

async function pageOf(app: ChildProcess): Promise<Page> {
  for (;;) {
    // Only one can run, so a second one hands over its file and ends.
    if (!isRunning(app)) throw new Error('The app ended. Was it already open?');
    const browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`).catch(() => null);
    const page = browser?.contexts()[0]?.pages()[0];
    if (page) {
      await page.waitForURL(/tauri\.localhost/);
      return page;
    }
    await wait(250);
  }
}

/** Asks the window to close, as its button does. */
const close = (app: ChildProcess) => execFileSync('taskkill', ['/PID', String(app.pid)]);

const projectWith = (text: string) =>
  formatProject({
    header: { duration: 4, captionCount: 1, videoName: 'video.mp4', videoSize: 1 },
    work: {
      captions: [{ id: 'c', start: 0, end: 2, words: [{ id: 'w', text, start: 0, end: 2 }] }],
      style: STYLE_PRESETS.glow,
      framing: { format: 'original', mode: 'fill', focus: 0.5 },
    },
  });

test('edits a video and saves the last change when the window closes', async ({ computer }) => {
  const app = computer.start();
  const page = await pageOf(app);
  await chooseFile(page, VIDEO);
  await expect(page.getByRole('button', { name: 'Transcrever' })).toBeEnabled();
  await expect(page.locator('video')).toHaveJSProperty('error', null);
  await chooseFile(page, SRT);
  await expect(captionText(page, 1)).toHaveValue('Toda boa história');

  await captionText(page, 1).fill('Última mudança');
  await captionText(page, 1).press('Enter');
  const ended = once(app, 'exit');
  close(app);
  await ended;
  const saved = parseProject(readFileSync(join(computer.projects, 'video.legenda'), 'utf8'));
  expect(saved.work.captions[0]?.words.map(({ text }) => text)).toEqual(['Última', 'mudança']);

  const again = await pageOf(computer.start());
  await expect(again.getByRole('button', { name: /^video / })).toBeVisible();
});

test('a double clicked project opens in the window that exists', async ({ computer }) => {
  writeFileSync(join(computer.downloads, 'olá um.legenda'), projectWith('primeiro'));
  writeFileSync(join(computer.downloads, 'dois.legenda'), projectWith('segundo'));
  const saved = () => readdirSync(computer.projects).sort();

  const app = computer.start(join(computer.downloads, 'olá um.legenda'));
  const page = await pageOf(app);
  await expect(page.getByRole('heading', { name: 'Escolha o vídeo de novo' })).toBeVisible();
  expect(saved()).toEqual(['olá um.legenda']);

  // A path relative to the folder where it was started.
  const [code] = (await once(computer.start('dois.legenda'), 'exit')) as [number | null];
  expect(code).toBe(0);
  await expect.poll(saved).toEqual(['dois.legenda', 'olá um.legenda']);
  expect(isRunning(app)).toBe(true);
});
