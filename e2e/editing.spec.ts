import { expect, test, type Locator, type Page } from '@playwright/test';
import { captionText, openVideoWithCaptions } from './editor';

const words = (page: Page) => page.locator('[data-word]');
const overlay = (page: Page) => page.locator('[data-overlay]');

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Not on screen');
  return box;
}

async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
  await page.mouse.up();
}

/** Middle of a caption that follows the classic style. */
async function captionPoint(page: Page) {
  const { x, y, width, height } = await boxOf(overlay(page));
  return { x: x + width / 2, y: y + height * 0.72 };
}

test('a double click edits a word on the timeline', async ({ page }) => {
  await openVideoWithCaptions(page);
  const field = page.getByRole('textbox', { name: 'Texto da palavra' });

  await words(page).nth(1).dblclick();
  await expect(field).toHaveValue('boa');
  await page.keyboard.type('grande');
  await page.keyboard.press('Enter');
  await expect(captionText(page, 1)).toHaveValue('Toda grande história');

  await words(page).nth(1).dblclick();
  await page.keyboard.type('nada');
  await page.keyboard.press('Escape');
  await expect(field).toBeHidden();
  await expect(captionText(page, 1)).toHaveValue('Toda grande história');
});

test('a double click edits a caption over the video, even zoomed', async ({ page }) => {
  await openVideoWithCaptions(page);
  await words(page).nth(0).click();
  const field = page.getByRole('textbox', { name: 'Texto da legenda no vídeo' });

  const point = await captionPoint(page);
  await page.mouse.dblclick(point.x, point.y);
  await expect(field).toHaveValue('Toda boa história');
  await page.keyboard.type('Pela prévia');
  // Leaving the field saves too.
  await page.getByRole('tab', { name: 'Legendas' }).click();
  await expect(captionText(page, 1)).toHaveValue('Pela prévia');

  await page.mouse.move(point.x, point.y);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -300);
  await page.keyboard.up('Control');
  await expect(page.getByRole('button', { name: /Zoom do vídeo em 2\d\d%/ })).toBeVisible();
  // What was under the pointer stays there.
  await page.mouse.dblclick(point.x, point.y);
  await expect(field).toHaveValue('Pela prévia');
  await page.keyboard.press('Escape');
});

test('zooms and moves the picture without playing it', async ({ page }) => {
  await openVideoWithCaptions(page);
  const whole = await boxOf(overlay(page));
  await overlay(page).hover();
  await page.getByRole('button', { name: 'Aproximar vídeo' }).click();
  await page.getByRole('button', { name: 'Aproximar vídeo' }).click();
  const zoomed = await boxOf(overlay(page));
  expect(zoomed.width / whole.width).toBeCloseTo(2.25, 1);
  expect(zoomed.y + zoomed.height / 2).toBeCloseTo(whole.y + whole.height / 2, -1);

  await drag(page, { x: whole.x + whole.width / 2, y: whole.y + 100 }, 0, 60);
  expect((await boxOf(overlay(page))).y - zoomed.y).toBeCloseTo(60, 0);
  await expect(page.getByRole('button', { name: 'Reproduzir' })).toBeVisible();

  await page.getByRole('button', { name: /Mostrar inteiro/ }).click();
  expect((await boxOf(overlay(page))).width).toBeCloseTo(whole.width, 0);
});

test('words picked together move in time by the same distance', async ({ page }) => {
  await openVideoWithCaptions(page);
  await words(page).nth(2).click();
  await words(page)
    .nth(3)
    .click({ modifiers: ['Control'] });
  const before = await Promise.all([0, 1, 2, 3, 4].map((i) => boxOf(words(page).nth(i))));

  const grabbed = before[3];
  await drag(page, { x: grabbed.x + grabbed.width / 2, y: grabbed.y + 8 }, 20, 0);
  const after = await Promise.all([0, 1, 2, 3, 4].map((i) => boxOf(words(page).nth(i))));
  const shifts = after.map((box, i) => Math.round(box.x - before[i].x));
  expect(shifts[2]).toBeGreaterThan(5);
  expect(shifts).toEqual([0, 0, shifts[2], shifts[2], 0]);
  // Each one stays on its row.
  expect(after.map(({ y }) => y)).toEqual(before.map(({ y }) => y));

  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await boxOf(words(page).nth(3))).x).toBeCloseTo(grabbed.x, 0);
});

test('captions picked together move over the video as one', async ({ page }) => {
  await openVideoWithCaptions(page);
  await words(page).nth(0).click();
  await words(page)
    .nth(3)
    .click({ modifiers: ['Control'] });

  await drag(page, await captionPoint(page), 0, -150);
  await expect(page.getByText('Posição própria')).toHaveCount(2);
  await page.keyboard.press('Control+z');
  await expect(page.getByText('Posição própria')).toHaveCount(0);

  await page.keyboard.press('Control+ArrowUp');
  await expect(page.getByText('Posição própria')).toHaveCount(2);
});

test('style values can be typed', async ({ page }) => {
  await openVideoWithCaptions(page);
  await page.getByRole('tab', { name: 'Estilo' }).click();
  await page.getByRole('radio', { name: 'Glow' }).click();
  const field = (name: string) => page.getByRole('textbox', { name: new RegExp(`^${name}, `) });
  const shadow = field('Opacidade da sombra');
  await expect(shadow).toHaveValue('50%');

  await shadow.click();
  await page.keyboard.type('32,5');
  await page.keyboard.press('Enter');
  await expect(shadow).toHaveValue('32,5%');
  await expect(page.getByRole('slider', { name: 'Opacidade da sombra' })).toHaveAttribute(
    'aria-valuenow',
    '0.325',
  );

  // Past the limit it stops there, and what is not a number changes nothing.
  await shadow.fill('300');
  await shadow.press('Enter');
  await expect(shadow).toHaveValue('100%');
  await shadow.fill('muito');
  await shadow.press('Enter');
  await expect(shadow).toHaveValue('100%');

  await field('Cor').fill('FD3');
  await field('Cor').press('Enter');
  await expect(field('Cor')).toHaveValue('#ffdd33');
  await page.keyboard.press('Control+z');
  await expect(field('Cor')).toHaveValue('#ffffff');
  await page.keyboard.press('Control+z');
  await expect(shadow).toHaveValue('32,5%');
});

test('words picked together stretch by the same distance', async ({ page }) => {
  await openVideoWithCaptions(page);
  await words(page).nth(0).click();
  await words(page)
    .nth(1)
    .click({ modifiers: ['Control'] });
  const boxes = () => Promise.all([0, 1, 2].map((i) => boxOf(words(page).nth(i))));
  const before = await boxes();

  const [first] = before;
  if (!first) throw new Error('No word');
  await drag(page, { x: first.x + first.width - 2, y: first.y + 8 }, 25, 0);
  const after = await boxes();
  const grown = after.map(({ width }, i) => Math.round(width - (before[i]?.width ?? 0)));
  expect(grown[0]).toBeGreaterThan(15);
  expect(grown).toEqual([grown[0], grown[0], 0]);
  expect(after.map(({ x }) => Math.round(x))).toEqual(before.map(({ x }) => Math.round(x)));

  await page.keyboard.press('Control+z');
  await expect
    .poll(async () => (await boxOf(words(page).nth(0))).width)
    .toBeCloseTo(first.width, 0);
});
