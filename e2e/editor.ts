import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

export const VIDEO = fixture('video.mp4');
export const SRT = fixture('legendas.srt');

/** Every hidden file input opens any kind of file, as dropping does. */
export const chooseFile = (page: Page, path: string) =>
  page.locator('input[type=file]').first().setInputFiles(path);

export async function openVideoWithCaptions(page: Page): Promise<void> {
  await page.goto('/');
  await chooseFile(page, VIDEO);
  await expect(page.getByRole('button', { name: 'Transcrever' })).toBeEnabled();
  await chooseFile(page, SRT);
  await expect(page.getByRole('button', { name: 'Exportar MP4' })).toBeVisible();
}

export const captionText = (page: Page, number: number) =>
  page.getByRole('textbox', { name: `Texto da legenda ${number}`, exact: true });
