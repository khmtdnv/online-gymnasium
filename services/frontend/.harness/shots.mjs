import { chromium } from '@playwright/test';
import { resolve } from 'node:path';

const page0 = resolve('.harness/schedule-harness.html');
const browser = await chromium.launch();
const widths = [1440, 1024, 900, 768, 620, 390];
for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  await page.goto(`file://${page0}`);
  await page.waitForTimeout(150);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  const rows = await page.locator('.week-sheet-row').count();
  const hours = await page.locator('.week-sheet-hour').count();
  const sheetVisible = await page.locator('.week-sheet').isVisible();
  const dayVisible = await page.locator('.week-day').isVisible();
  const emptyCells = await page.locator('td.is-empty').count();
  const live = await page.locator('.cell-live').count();
  const canceled = await page.locator('.lesson-link.is-canceled').count();
  const todayRow = await page.locator('tr.week-sheet-row.is-today').count();
  const sticky = await page.evaluate(() => {
    const td = document.querySelector('table.week td:first-child');
    return td ? getComputedStyle(td).position : null;
  });
  console.log(
    `w=${width}: overflow=${overflow}px rows=${rows} hours=${hours} sheet=${sheetVisible} day=${dayVisible} empty=${emptyCells} live=${live} canceled=${canceled} todayRow=${todayRow} firstColPos=${sticky}`,
  );
  await page.screenshot({ path: `.harness/shot-${width}.png`, fullPage: true });
  await page.close();
}
await browser.close();
console.log('done');
