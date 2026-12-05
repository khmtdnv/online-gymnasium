// Inspect admin home page DOM structure after rebuild
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  // Login
  await ctx.route('**/api/v1/auth/refresh', async (route) => {
    await route.fulfill({ status: 401, json: { error: { code: 'x', message: 'x', request_id: 'qr' } } });
  });
  await page.goto('http://localhost:8080/login', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(3000);
  await page.fill('input[name=email]', 'admin@demo.og.test');
  await page.fill('input[name=password]', 'DemoSchool2026!');
  await page.locator('button', { hasText: 'Войти' }).first().click();
  await page.waitForTimeout(4000);
  await ctx.unroute('**/api/v1/auth/refresh');

  for (const vp of [320, 1280]) {
    await page.setViewportSize({ width: vp, height: 900 });
    await page.goto('http://localhost:8080/', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(3000);

    const info = await page.evaluate(() => {
      const shell = document.querySelector('.shell');
      if (!shell) return { error: 'NO .shell' };
      
      const children = [];
      for (const child of shell.children) {
        children.push({
          tag: child.tagName,
          cls: child.className?.toString()?.substring(0, 80),
          rect: { w: Math.round(child.getBoundingClientRect().width), h: Math.round(child.getBoundingClientRect().height) },
          display: getComputedStyle(child).display,
        });
      }
      
      // Check specific classes
      const rail = shell.querySelector('.rail');
      const main = shell.querySelector('.rail-main');
      const mainClass = shell.querySelector('[class*="main"]');
      const content = shell.querySelector('.content');
      
      // Check overflow
      const docW = document.documentElement.scrollWidth;
      const vw = window.innerWidth;
      
      return {
        vw,
        docW,
        overflow: docW > vw + 2 ? docW - vw : 0,
        shellChildren: children,
        rail: rail ? { w: Math.round(rail.getBoundingClientRect().width) } : null,
        main: main ? 'FOUND' : (mainClass ? `class="${mainClass.className.substring(0, 60)}"` : 'NOT FOUND'),
        content: content ? content.className?.substring(0, 60) : 'NOT FOUND',
        // Find first element with class containing 'content' or 'main' or 'body'
        anyMain: (() => {
          for (const el of shell.querySelectorAll('*')) {
            const c = el.className?.toString() || '';
            if (c.includes('main') || c.includes('content') || c.includes('body')) {
              return `${el.tagName}.${c.substring(0, 60)} w=${Math.round(el.getBoundingClientRect().width)}`;
            }
          }
          return 'NONE';
        })(),
      };
    });
    console.log(`\n=== VP=${vp} ===`);
    console.log(JSON.stringify(info, null, 2));
  }

  await browser.close();
})();
