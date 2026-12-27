import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { ALL_FORMATS, BufferSource, Input } from 'mediabunny';
import { openVideoWithCaptions } from './editor';

test('exports an MP4 with the size and length of the video', async ({ page }) => {
  await openVideoWithCaptions(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar MP4' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('video-legendado.mp4');

  const input = new Input({
    source: new BufferSource(await readFile(await file.path())),
    formats: ALL_FORMATS,
  });
  const video = await input.getPrimaryVideoTrack();
  const audio = await input.getPrimaryAudioTrack();
  expect(video?.codec).toBe('avc');
  expect(audio?.codec).toBe('aac');
  expect(video && video.displayWidth / video.displayHeight).toBeCloseTo(360 / 640, 2);
  expect(await input.computeDuration()).toBeCloseTo(6, 0);
});
