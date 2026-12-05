// Verify fix: check layout after CSS change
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

  console.log('\n=== AFTER FIX ===\n');
  
  const vps = [320, 768, 1024, 1280, 1920];
  for (const vp of vps) {
    await page.setViewportSize({ width: vp, height: 900 });
    await page.goto('http://localhost:8080/', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(3000);
    
    const info = await page.evaluate((vp) => {
      const shell = document.querySelector('.shell');
      const appLayout = document.querySelector('.app-layout');
      const sidebar = document.querySelector('.sidebar');
      const topbar = document.querySelector('.topbar');
      // Check nav links overflow
      const navLinks = document.querySelectorAll('.nav-link');
      let maxRight = 0;
      let maxText = '';
      navLinks.forEach(a => {
        const r = a.getBoundingClientRect().right;
        if (r > maxRight) { maxRight = r; maxText = a.textContent?.trim()?.substring(0, 20); }
      });
      return {
        vp,
        shell: !!shell,
        appLayout: !!appLayout,
        sidebar: !!sidebar,
        sidebarW: sidebar ? Math.round(sidebar.getBoundingClientRect().width) : 0,
        topbar: !!topbar,
        maxNavRight: Math.round(maxRight),
        overflow: Math.round(maxRight) > vp ? Math.round(maxRight) - vp : 0,
        maxNavText: maxText,
      };
    }, vp);
    console.log(JSON.stringify(info));
  }

  await browser.close();
})();
