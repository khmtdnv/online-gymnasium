// Standalone audit: скриншоты всех страниц × разрешений × ролей × тем.
// Запуск из services/frontend: QA_SCREENSHOT_DIR=/tmp/audit node tests/e2e/audit-screenshot.cjs
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs/promises');
const fsp = require('fs');
const path = require('path');

const OUT = process.env.QA_SCREENSHOT_DIR;
if (!OUT) { console.error('Set QA_SCREENSHOT_DIR'); process.exit(1); }

const ROOT = path.resolve('build/client');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SPA_PORT = 4728;

const viewports = [320, 375, 425, 768, 1024, 1280, 1440, 1920];

const roles = [
  {
    id: 'admin', email: 'admin@demo.og.test',
    me: { id: 'u-admin', email: 'admin@demo.og.test', role: 'admin', name: 'Администратор' },
    screens: ['/', '/profile', '/billing', '/notifications', '/schedule', '/diary', '/homework', '/analytics', '/workload', '/documents', '/homework/78', '/documents/fake-job', '/nonexistent-page']
  },
  {
    id: 'teacher', email: 'teacher01@demo.og.test',
    me: { id: 'u-teacher', email: 'teacher01@demo.og.test', role: 'teacher', name: 'Мария Ивановна' },
    screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/lessons/111', '/homework/78', '/nonexistent-page']
  },
  {
    id: 'student', email: 'student01.1@demo.og.test',
    me: { id: 'u-student', email: 'student01.1@demo.og.test', role: 'student', name: 'Артём Петров' },
    screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/pen/lessons/1', '/homework/78', '/nonexistent-page']
  },
];

async function main() {
  const server = http.createServer(async (req, res) => {
    try {
      const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      let fp = path.resolve(ROOT, '.' + name);
      if (!fp.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
      try { if (!(await fs.stat(fp)).isFile()) fp = path.resolve(ROOT, 'index.html'); }
      catch { fp = path.resolve(ROOT, 'index.html'); }
      let body; try { body = await fs.readFile(fp); } catch { fp = path.resolve(ROOT, 'index.html'); body = await fs.readFile(fp); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] ?? 'application/octet-stream' });
      res.end(body);
    } catch(e) { res.writeHead(500).end('error'); }
  });
  await new Promise(r => server.listen(SPA_PORT, '127.0.0.1', r));
  console.log('SPA on', SPA_PORT);

  const browser = await chromium.launch();
  const BASE = `http://127.0.0.1:${SPA_PORT}`;

  fsp.mkdirSync(OUT, { recursive: true });

  for (const role of roles) {
    const ctx = await browser.newContext();
    let loggedIn = false;

    await ctx.route('**/api/v1/**', async (route) => {
      const p = new URL(route.request().url()).pathname;
      if (p.endsWith('/login')) { loggedIn = true; await route.fulfill({ json: { access_token: 'x' } }); }
      else if (p.endsWith('/refresh')) await route.fulfill(loggedIn ? { json: { access_token: 'y' } } : { status: 401, json: { error: { code: 'x', message: 'x', request_id: 'qr' } } });
      else if (p.endsWith('/logout')) { loggedIn = false; await route.fulfill({ status: 204 }); }
      else if (p.endsWith('/me')) await route.fulfill({ json: role.me });
      else if (p.includes('/schedule/lessons')) await route.fulfill({ json: [{ id: 901, class_id: 21, teacher_id: 't1', subject_id: 41, starts_at: '2026-10-03T08:00:00Z', ends_at: '2026-10-03T08:45:00Z', status: 'planned', version: 1 }] });
      else if (p.endsWith('/workload')) await route.fulfill({ json: { class_id: 21, day: '2026-10-03', planned_lessons_count: 1, planned_minutes: 45 } });
      else await route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'Stub', request_id: 'qr' } } });
    });

    const page = await ctx.newPage();
    await page.goto(BASE + '/login', { timeout: 15000 });
    // Wait for form
    await page.locator('input[type=email]').first().waitFor({ state: 'visible', timeout: 5000 });

    await page.locator('input[type=email]').first().fill(role.email);
    await page.locator('input[type=password]').first().fill('DemoSchool2026!');
    await page.locator('button').filter({ hasText: 'Войти' }).first().click();

    // Wait for navigation to home
    await page.waitForTimeout(2000);

    console.log('Logged in as', role.id);

    for (const vp of viewports) {
      if (page.isClosed()) break;
      await page.setViewportSize({ width: vp, height: 900 });
      await page.waitForTimeout(300);

      for (const screenPath of role.screens) {
        const label = screenPath === '/' ? 'home' : screenPath.replace(/\//g, '-').replace(/^-/, '');
        try {
          await page.goto(BASE + screenPath, { waitUntil: 'load', timeout: 10000 });
          await page.waitForTimeout(500);
        } catch(e) { console.warn(`  Goto timeout: ${role.id}/${vp}/${screenPath}`, e.message?.substring(0, 80)); continue; }

        // Light theme
        await page.evaluate(() => { document.documentElement.classList.remove('dark'); document.documentElement.setAttribute('data-theme', 'light'); });
        await page.waitForTimeout(400);
        const lightDir = path.join(OUT, role.id, String(vp));
        fsp.mkdirSync(lightDir, { recursive: true });
        await page.screenshot({ path: path.join(lightDir, label + '.png'), fullPage: true });

        // Dark theme
        await page.evaluate(() => { document.documentElement.classList.add('dark'); document.documentElement.setAttribute('data-theme', 'dark'); });
        await page.waitForTimeout(400);
        const darkDir = path.join(OUT, role.id, String(vp), 'dark');
        fsp.mkdirSync(darkDir, { recursive: true });
        await page.screenshot({ path: path.join(darkDir, label + '.png'), fullPage: true });

        // Reset
        await page.evaluate(() => { document.documentElement.classList.remove('dark'); });
      }
    }

    await ctx.close();
    console.log('✓', role.id, 'complete');
  }

  await browser.close();
  server.close();
  console.log('All done');
}

main().catch(e => { console.error(e); process.exit(1); });
