// Quick DOM inspection at 1024px to check which layout is active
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
  await page.locator('input[name=email]').fill('admin@demo.og.test');
  await page.locator('input[name=password]').fill('DemoSchool2026!');
  await page.locator('button').filter({ hasText: 'Войти' }).first().click();
  await page.waitForTimeout(4000);
  await ctx.unroute('**/api/v1/auth/refresh');

  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('http://localhost:8080/', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(3000);

  const info = await page.evaluate(() => {
    const result = {
      shell: !!document.querySelector('.shell'),
      appLayout: !!document.querySelector('.app-layout'),
      rail: !!document.querySelector('.rail'),
      sidebar: !!document.querySelector('.sidebar'),
      desktopNavigation: !!document.querySelector('.desktop-navigation'),
      navLinks: !!document.querySelector('.nav-links'),
      topbar: !!document.querySelector('.topbar'),
      // Check which classes are on the root layout element
      rootLayout: null,
      navClass: null,
    };
    const shell = document.querySelector('.shell');
    const appLayout = document.querySelector('.app-layout');
    if (shell) result.rootLayout = 'shell';
    if (appLayout) result.rootLayout = 'app-layout';
    // Check nav link class
    const navLink = document.querySelector('.shell a[href]') || document.querySelector('.topbar a[href]');
    if (navLink) {
      result.navClass = navLink.className;
      result.navTag = navLink.tagName;
      result.navHref = navLink.getAttribute('href')?.substring(0, 30);
      result.navText = navLink.textContent?.trim()?.substring(0, 30);
      result.navRect = navLink.getBoundingClientRect();
    }
    // All links
    const allLinks = document.querySelectorAll('a[href]:not(.rail-account)');
    result.links = Array.from(allLinks).slice(0, 15).map(a => ({
      cls: a.className,
      text: a.textContent?.trim()?.substring(0, 25),
      right: Math.round(a.getBoundingClientRect().right),
    }));
    return result;
  });

  console.log(JSON.stringify(info, null, 2));
  await browser.close();
})();
