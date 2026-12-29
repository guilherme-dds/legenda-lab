import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { captionText, openVideoWithCaptions, VIDEO } from './editor';

const saved = (page: Page) => page.getByText('Salvo', { exact: true });
const projectRow = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name} `) });

async function editFirstCaption(page: Page, text: string) {
  await captionText(page, 1).fill(text);
  await captionText(page, 1).press('Enter');
}

test('a project comes back after a reload, with its video', async ({ page }) => {
  await openVideoWithCaptions(page);
  await editFirstCaption(page, 'Texto que eu mudei');
  await expect(saved(page)).toBeVisible();
  await page.reload();

  await projectRow(page, 'video').click();
  await expect(captionText(page, 1)).toHaveValue('Texto que eu mudei');
  await expect(captionText(page, 2)).toHaveValue('começa assim');
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeDisabled();
  await expect(page.locator('video')).toHaveJSProperty('error', null);
});

test('undo and redo an edit', async ({ page }) => {
  await openVideoWithCaptions(page);
  await editFirstCaption(page, 'Outro texto');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(captionText(page, 1)).toHaveValue('Toda boa história');
  await page.getByRole('button', { name: 'Refazer' }).click();
  await expect(captionText(page, 1)).toHaveValue('Outro texto');
  await expect(saved(page)).toBeVisible();
});

test('a second tab does not overwrite the project', async ({ page, context }) => {
  await openVideoWithCaptions(page);
  await expect(saved(page)).toBeVisible();

  const other = await context.newPage();
  await other.goto('/');
  await projectRow(other, 'video').click();
  await expect(other.getByText('Aberto em outra aba', { exact: true })).toBeVisible();
  await editFirstCaption(other, 'Mudança que se perde');

  other.on('dialog', (dialog) => void dialog.accept());
  await other.getByRole('button', { name: 'Projetos' }).click();
  await other.getByRole('button', { name: 'Excluir video' }).click();
  await expect(other.getByText('Feche este projeto na outra aba')).toBeVisible();

  await page.getByRole('button', { name: 'Projetos' }).click();
  await projectRow(page, 'video').click();
  await expect(captionText(page, 1)).toHaveValue('Toda boa história');
});

test('asks for the video when there is no copy of it', async ({ page }) => {
  // As in a browser without room left.
  await page.addInitScript(() => {
    navigator.storage.estimate = () => Promise.resolve({ quota: 1000, usage: 0 });
  });
  await openVideoWithCaptions(page);
  await expect(page.getByText('Faltou espaço no navegador')).toBeVisible();
  await expect(saved(page)).toBeVisible();
  await page.reload();

  await projectRow(page, 'video').click();
  await expect(page.getByRole('heading', { name: 'Escolha o vídeo de novo' })).toBeVisible();
  await page.locator('input[type=file]').first().setInputFiles(VIDEO);
  await expect(captionText(page, 1)).toHaveValue('Toda boa história');
});

test('renames and deletes a project', async ({ page }) => {
  await openVideoWithCaptions(page);
  await expect(saved(page)).toBeVisible();
  await page.getByRole('button', { name: 'Projetos' }).click();

  await page.getByRole('button', { name: 'Renomear video' }).click();
  await page.getByRole('textbox', { name: 'Nome do projeto' }).fill('Edit do Scott');
  await page.keyboard.press('Enter');
  await expect(projectRow(page, 'Edit do Scott')).toBeVisible();

  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Excluir Edit do Scott' }).click();
  await expect(page.getByText('Seus projetos aparecem aqui')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Seus projetos aparecem aqui')).toBeVisible();
});

test('a saved style can be used again', async ({ page }) => {
  await openVideoWithCaptions(page);
  await page.getByRole('tab', { name: 'Estilo' }).click();
  await page.getByRole('radio', { name: 'Glow' }).click();
  await page.getByRole('textbox', { name: 'Nome do estilo' }).fill('Meu Glow');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();

  await page.getByRole('radio', { name: 'Clássico' }).click();
  await page.getByRole('button', { name: 'Meu Glow', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Glow' })).toBeChecked();
});

test('a project goes to a file and comes back from it', async ({ page }) => {
  await openVideoWithCaptions(page);
  await editFirstCaption(page, 'Texto que eu mudei');
  await expect(saved(page)).toBeVisible();
  await page.getByRole('button', { name: 'Projetos' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar video' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('video.legenda');
  const buffer = readFileSync(await file.path());

  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Excluir video' }).click();
  await expect(page.getByText('Seus projetos aparecem aqui')).toBeVisible();

  const input = page.locator('input[type=file]').first();
  await input.setInputFiles({ name: 'ruim.legenda', mimeType: '', buffer: Buffer.from('{}') });
  await expect(page.getByText('não é um projeto do Legenda Lab')).toBeVisible();

  await input.setInputFiles({ name: 'De volta.legenda', mimeType: '', buffer });
  await expect(page.getByRole('heading', { name: 'Escolha o vídeo de novo' })).toBeVisible();
  await input.setInputFiles(VIDEO);
  await expect(captionText(page, 1)).toHaveValue('Texto que eu mudei');
  await expect(captionText(page, 2)).toHaveValue('começa assim');
  await page.getByRole('button', { name: 'Projetos' }).click();
  await expect(projectRow(page, 'De volta')).toBeVisible();
});
