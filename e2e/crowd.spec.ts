import { expect, test } from '@playwright/test';
import { playRound, waitForRound } from './helpers';

test('with the backend on: crowd histogram in reveals, trap stat and percentile', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('edge:settings', JSON.stringify({ colorblind: false, sound: false, seenIntro: true })));
  await page.goto('/daily');
  for (let i = 0; i < 5; i++) {
    await waitForRound(page);
    if (i === 0 || i === 4) {
      // Gut Check rounds show the crowd after the reveal.
      await page.getByTestId('commit').first().click();
      await page.getByTestId('reveal').first().click();
      await expect(page.getByTestId('crowd')).toBeVisible();
      await expect(page.getByTestId('crowd')).toContainText('players');
      if (i === 4) await expect(page.getByTestId('crowd')).toContainText('walked into this one');
      await page.getByTestId('next-round').click();
    } else await playRound(page);
  }
  await expect(page.getByTestId('daily-end')).toBeVisible();
  await expect(page.getByText(/Better than \d+% of players today/)).toBeVisible();
  await expect(page.getByTestId('share-text')).toContainText(/beat \d+%/);
});
