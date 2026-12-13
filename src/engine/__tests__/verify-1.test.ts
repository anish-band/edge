// Monte Carlo verification, shard 1 of 4 (sharded so vitest runs them in parallel).
import { describe, it } from 'vitest';
import { TEMPLATES } from '../templates';
import { verifyTemplate } from './verify-helpers';

describe('template verification (shard 1)', () => {
  TEMPLATES.filter((_, idx) => idx % 4 === 1).forEach((t) => {
    it(`${t.id} matches Monte Carlo`, () => verifyTemplate(t), 120_000);
  });
});
