// Full audit using real Docker backend with real login, real data
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.resolve('../audit-screenshots');
const BASE = 'http://localhost:8080';
const viewports = [320, 375, 425, 768, 1024, 1280, 1440, 1920];

const roles = [
  { id: 'admin', email: 'admin@demo.og.test', password: 'DemoSchool2026!',
    screens: ['/', '/profile', '/billing', '/notifications', '/schedule', '/diary', '/homework', '/analytics', '/workload', '/documents', '/homework/78', '/documents/fake-job', '/nonexistent-page'] },
  { id: 'teacher', email: 'teacher01@demo.og.test', password: 'DemoSchool2026!',
    screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/lessons/111', '/homework/78', '/nonexistent-page'] },
  { id: 'student', email: 'student01.1@demo.og.test', password: 'DemoSchool2026!',
    screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/pen/lessons/1', '/homework/78', '/nonexistent-page'] },
];

async function login(ctx, page, role) {
  // Block /refresh with 401 so SPA shows login form (not landing page)
  await ctx.route('**/api/v1/auth/refresh', async (route) => {
    await route.fulfill({ status: 401, json: { error: { code: 'authentication_error', message: 'No session', request_id: 'qr' } } });
  });

  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(4000);

  const emailField = page.locator('input[name=email]');
  try {
    await emailField.waitFor({ state: 'visible', timeout: 5000 });
  } catch (e) {
    console.log('  Login form not visible — reloading...');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(5000);
  }

  await page.locator('input[name=email]').fill(role.email);
  await page.locator('input[name=password]').fill(role.password);
  await page.locator('button').filter({ hasText: 'Войти' }).first().click();
  await page.waitForTimeout(5000);

  // Remove refresh block — let real backend handle everything now
  await ctx.unroute('**/api/v1/auth/refresh');

  console.log('  Logged in, URL:', page.url());
}

async function screenshotPage(page, screenPath, vp, roleId, label, theme) {
  const dirParts = [OUT, roleId, String(vp)];
  if (theme === 'dark') dirParts.push('dark');
  const dir = path.join(...dirParts);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, label + '.png');

  if (theme === 'light') {
    await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); });
  } else {
    await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); });
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: file, fullPage: true });
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  let total = 0, errors = 0;

  for (const role of roles) {
    console.log('\n' + '='.repeat(60));
    console.log('ROLE:', role.id);
    console.log('='.repeat(60));

    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    page.on('pageerror', err => console.warn('  PAGEERR:', err.message.substring(0, 150)));

    await login(ctx, page, role);

    for (const vp of viewports) {
      if (page.isClosed()) { console.log('  Page closed'); break; }
      await page.setViewportSize({ width: vp, height: 900 });
      await page.waitForTimeout(400);

      for (const screenPath of role.screens) {
        if (page.isClosed()) break;
        const label = screenPath === '/' ? 'home' : screenPath.replace(/\//g, '-').replace(/^-/, '');
        const lightFile = path.join(OUT, role.id, String(vp), label + '.png');

        if (fs.existsSync(lightFile)) continue;

        try {
          await page.goto(BASE + screenPath, { waitUntil: 'domcontentloaded', timeout: 15000 });
          await page.waitForTimeout(3000);
        } catch (e) {
          console.warn('  NAV FAIL:', role.id, vp, screenPath, e.message?.substring(0, 60));
          errors++;
          continue;
        }

        // Light
        await screenshotPage(page, screenPath, vp, role.id, label, 'light');
        total++;

        // Dark
        await screenshotPage(page, screenPath, vp, role.id, label, 'dark');
        total++;

        if (total % 20 === 0) console.log('  Progress:', total, 'screenshots');
      }
    }

    await ctx.close();
    console.log('✓', role.id, 'complete | Total:', total, '| Errors:', errors);
  }

  await browser.close();
  console.log('\n' + '='.repeat(60));
  console.log('DONE. Screenshots:', total, 'Errors:', errors);
}

main().catch(e => { console.error(e); process.exit(1); });
