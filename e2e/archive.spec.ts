import { expect, test } from '@playwright/test';
import { playRound, waitForRound } from './helpers';

test('archive replays a past Daily without touching the streak', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-15T12:00:00Z'));
  await page.addInitScript(() => localStorage.setItem('edge:settings', JSON.stringify({ colorblind: false, sound: false, seenIntro: true })));
  await page.goto('/archive');
  await page.getByRole('button', { name: /#3 2026-12-03/ }).click();
  for (let i = 0; i < 5; i++) {
    await waitForRound(page);
    await playRound(page);
  }
  await expect(page.getByTestId('daily-end')).toBeVisible();
  await expect(page.getByText('day streak')).toHaveCount(0);
  const streak = await page.evaluate(() => localStorage.getItem('edge:streak'));
  expect(streak).toBeNull();
});
