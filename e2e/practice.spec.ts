import { expect, test } from '@playwright/test';
import { playProblem } from './helpers';

test('plays 5 Practice problems and unlocks a Notebook card', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('init')) {
      localStorage.clear();
      localStorage.setItem('edge:settings', JSON.stringify({ colorblind: false, sound: false, seenIntro: true }));
      sessionStorage.setItem('init', '1');
    }
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/notebook');
  await expect(page.getByTestId('concept-card-unlocked')).toHaveCount(0);

  await page.goto('/practice?mode=mixed');
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('[data-testid=commit], [data-testid=place-bet], [data-testid=quote]').first()).toBeVisible();
    await playProblem(page);
    if (i === 0) await expect(page.getByTestId('notebook-toast')).toBeVisible();
    if (i === 4) await expect(page.getByTestId('session-summary')).toBeVisible();
    await page.getByTestId('next').click();
  }

  await page.getByTestId('notebook-toast').click();
  await expect(page).toHaveURL(/\/notebook/);
  const cards = page.getByTestId('concept-card-unlocked');
  await expect(cards.first()).toBeVisible();
  await expect(cards.first().getByText('mastery')).toBeVisible();
  await expect(cards.first().getByText('new', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('every Notebook card opens with its interactive visual', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    const concepts = ['counting', 'complement', 'conditional', 'bayes', 'expectation', 'linearity', 'markov', 'stopping', 'distributions', 'kelly', 'market', 'adverse-selection'];
    localStorage.setItem('edge:settings', JSON.stringify({ colorblind: false, sound: false, seenIntro: true }));
    localStorage.setItem('edge:progress', JSON.stringify({ attempts: [], unlocked: concepts, ratings: {} }));
  });
  await page.goto('/notebook');
  const cards = page.getByTestId('concept-card-unlocked');
  await expect(cards).toHaveCount(12);
  for (let i = 0; i < 12; i++) {
    await cards.nth(i).getByRole('button').first().click();
    await expect(cards.nth(i).getByText('Practice this →')).toBeVisible();
    for (const s of await cards.nth(i).getByRole('slider').all()) await s.fill(String(await s.getAttribute('max')));
  }
  await cards.nth(6).getByText('Flip 2,000').click();
  await expect(cards.nth(6).getByText(/avg wait for HH/)).toBeVisible();
  expect(errors).toEqual([]);
});
