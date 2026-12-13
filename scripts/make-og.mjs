// Renders public/og.png (1200×630) with the same canvas code as the share card.
// Usage: start `npx vite --port 5199`, then `node scripts/make-og.mjs`.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const b = await chromium.launch();
const p = await b.newPage();
await p.goto('http://localhost:5199/styleguide');
await p.waitForTimeout(1000);
const data = await p.evaluate(async () => {
  const m = await import('/src/lib/share.ts');
  const c = document.createElement('canvas');
  await document.fonts.ready;
  m.drawCard(c, { generic: true, number: 0, dateKey: '', edge: 412, rounds: [], percentile: null, streak: 0 });
  return c.toDataURL('image/png');
});
writeFileSync('public/og.png', Buffer.from(data.split(',')[1], 'base64'));
await b.close();
console.log('wrote public/og.png');
