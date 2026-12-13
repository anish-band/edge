import { expect, type Page } from '@playwright/test';

/** Play whatever problem is on screen (gut / bets / market) up to its reveal. */
export async function playProblem(page: Page) {
  if (await page.getByTestId('commit').count()) {
    await page.getByTestId('commit').first().click();
    await expect(page.getByTestId('reveal').first()).toBeVisible();
    await page.getByTestId('reveal').first().click(); // skip animation
    await expect(page.getByTestId('result').first()).toBeVisible();
  } else if (await page.getByTestId('place-bet').count()) {
    let n = 0;
    while (await page.getByTestId('place-bet').count()) {
      await page.locator('input[type=range]').fill(String([5, 10, 0, 15, 8, 0, 20, 12][n++ % 8]));
      await page.getByTestId('place-bet').click();
      await page.getByRole('button', { name: 'Continue' }).click();
    }
    await expect(page.getByTestId('bet-summary')).toBeVisible();
  } else if (await page.getByTestId('quote').count()) {
    await page.getByTestId('quote').click();
    await expect(page.getByTestId('market-reveal')).toBeVisible();
    await page.getByTestId('market-reveal').click();
    await expect(page.getByTestId('market-result')).toBeVisible();
  } else {
    throw new Error('No playable round on screen');
  }
}

/** Play the Daily round on screen, then press Next. */
export async function playRound(page: Page) {
  await playProblem(page);
  await page.getByTestId('next-round').click();
}

export async function waitForRound(page: Page) {
  await expect(page.locator('[data-testid=commit], [data-testid=place-bet], [data-testid=quote], [data-testid=daily-end]').first()).toBeVisible();
}
