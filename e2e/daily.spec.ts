import { expect, test } from '@playwright/test';
import { playRound, waitForRound } from './helpers';

test('plays a full Daily at 375px and reaches a working share screen', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.setFixedTime(new Date('2027-01-15T12:00:00Z'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  // First visit lands straight in round 1 with the one-line intro.
  await page.goto('/');
  await expect(page.getByText('Slide to your gut answer')).toBeVisible();

  const started = Date.now();
  for (let i = 0; i < 5; i++) {
    await waitForRound(page);
    await playRound(page);
  }
  await expect(page.getByTestId('daily-end')).toBeVisible();
  expect(Date.now() - started).toBeLessThan(5 * 60_000);

  // Share text is spoiler-free and well-formed.
  const text = await page.getByTestId('share-text').innerText();
  expect(text).toMatch(/^EDGE #\d+ · edge \d+ bps/);
  expect(text).toMatch(/🎯[🟩🟨🟥]{2} 💰[🟩🟨🟥] 📈[🟩🟨🟥] 🪤[✅❌]/u);
  expect(text).toContain('🔥1');

  await page.getByTestId('share').click();
  await expect(page.getByRole('status')).toBeVisible();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toBe(text);

  // Share image downloads as a PNG.
  const download = page.waitForEvent('download');
  await page.getByTestId('share-image').click();
  expect((await download).suggestedFilename()).toMatch(/^edge-\d+\.png$/);

  // One attempt per day: reloading shows the results, not a replay.
  await page.reload();
  await page.getByTestId('play-daily').click();
  await expect(page.getByTestId('daily-end')).toBeVisible();

  expect(errors).toEqual([]);
});
