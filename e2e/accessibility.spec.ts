import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { captionText, openVideoWithCaptions } from './editor';

async function expectAccessible(page: Page) {
  // Colours are only final once transitions end.
  await page.waitForTimeout(300);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
}

test('every screen passes the automatic checks', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Seus projetos aparecem aqui')).toBeVisible();
  await expectAccessible(page);

  await openVideoWithCaptions(page);
  await expectAccessible(page);

  await page.getByRole('tab', { name: 'Estilo' }).click();
  await expect(page.getByRole('textbox', { name: 'Nome do estilo' })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Atalhos de teclado' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press('Escape');

  await expect(page.getByText('Salvo', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Projetos' }).click();
  await expect(page.getByRole('button', { name: 'Excluir video' })).toBeVisible();
  await expectAccessible(page);
});

test('words and position can be edited with the keyboard alone', async ({ page }) => {
  await openVideoWithCaptions(page);
  const word = page.locator('[data-word]').nth(1);
  const width = () => word.evaluate((element) => element.getBoundingClientRect().width);
  const before = await width();

  // Second word, ten frames later, starts here.
  await page.keyboard.press('.');
  await page.keyboard.press('.');
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('i');
  await expect.poll(width).toBeLessThan(before);
  await page.keyboard.press('Control+z');
  await expect.poll(width).toBeCloseTo(before, 0);

  await page.keyboard.down('Control');
  for (let i = 0; i < 5; i++) await page.keyboard.down('ArrowUp');
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('Control');
  await expect(page.getByText('Posição própria')).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(page.getByText('Posição própria')).toBeHidden();
});

test('the text of a caption can be reached and changed with Tab', async ({ page }) => {
  await openVideoWithCaptions(page);
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    if (await captionText(page, 1).evaluate((element) => element === document.activeElement)) break;
  }
  await expect(captionText(page, 1)).toBeFocused();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Só no teclado');
  await page.keyboard.press('Enter');
  await expect(captionText(page, 1)).toHaveValue('Só no teclado');
});
