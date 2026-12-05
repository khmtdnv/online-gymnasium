// Standalone audit: скриншоты всех страниц × разрешений × ролей × тем.
// Запуск: QA_SCREENSHOT_DIR=/tmp/audit node tests/e2e/audit-screenshot.mjs
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';

const OUT = process.env.QA_SCREENSHOT_DIR;
if (!OUT) { console.error('Set QA_SCREENSHOT_DIR'); process.exit(1); }

const ROOT = resolve('build/client');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SPA_PORT = 4723;

const server = createServer(async (req, res) => {
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let path = resolve(ROOT, '.' + name);
    if (path !== ROOT && !path.startsWith(ROOT + '/')) { res.writeHead(403).end(); return; }
    try { if (!(await stat(path)).isFile()) path = resolve(ROOT, 'index.html'); }
    catch { path = resolve(ROOT, 'index.html'); }
    let body; try { body = await readFile(path); } catch { path = resolve(ROOT, 'index.html'); body = await readFile(path); }
    res.writeHead(200, { 'Content-Type': MIME[path.slice(path.lastIndexOf('.'))] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(500).end('error'); }
});

await new Promise(r => server.listen(SPA_PORT, '127.0.0.1', r));
console.log('SPA server on', SPA_PORT);

const viewports = [320, 375, 425, 768, 1024, 1280, 1440, 1920];

const roles = [
  { id: 'admin', email: 'admin@demo.og.test', screens: ['/', '/profile', '/billing', '/notifications', '/schedule', '/diary', '/homework', '/analytics', '/workload', '/documents', '/homework/78', '/documents/fake-job', '/nonexistent-page'] },
  { id: 'teacher', email: 'teacher01@demo.og.test', screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/lessons/111', '/homework/78', '/nonexistent-page'] },
  { id: 'student', email: 'student01.1@demo.og.test', screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/pen/lessons/1', '/homework/78', '/nonexistent-page'] },
];

const browser = await chromium.launch();

async function doRole(role) {
  const ctx = await browser.newContext();

  // Mock all API
  let loggedIn = false;
  await ctx.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p.endsWith('/login')) { loggedIn = true; await route.fulfill({ json: { access_token: 'x' } }); }
    else if (p.endsWith('/refresh')) await route.fulfill(loggedIn ? { json: { access_token: 'y' } } : { status: 401, json: { error: { code: 'x', message: 'x', request_id: 'x' } } });
    else if (p.endsWith('/logout')) { loggedIn = false; await route.fulfill({ status: 204 }); }
    else if (p.endsWith('/me')) await route.fulfill({ json: { id: 'u1', email: role.email, role: role.id, name: role.id === 'teacher' ? 'Мария Ивановна' : role.id === 'student' ? 'Артём Петров' : 'Администратор' } });
    else if (p.includes('/schedule/lessons')) await route.fulfill({ json: [{ id: 901, class_id: 21, teacher_id: 't1', subject_id: 41, starts_at: '2026-10-03T08:00:00Z', ends_at: '2026-10-03T08:45:00Z', status: 'planned', version: 1 }] });
    else if (p.endsWith('/workload')) await route.fulfill({ json: { class_id: 21, day: '2026-10-03', planned_lessons_count: 1, planned_minutes: 45 } });
    else await route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'x', request_id: 'qa' } } });
  });

  const page = await ctx.newPage();
  const BASE = `http://127.0.0.1:${SPA_PORT}`;

  // Login
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
  await page.getByLabel('Email', { exact: true }).fill(role.email);
  await page.getByLabel('Пароль', { exact: true }).fill('DemoSchool2026!');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  try { await page.getByRole('heading', { level: 1 }).waitFor({ state: 'visible', timeout: 8000 }); }
  catch (e) { console.error('Login FAILED for', role.id, '– skipping'); await ctx.close(); return; }

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp, height: 900 });
    await page.waitForTimeout(300);

    for (const path of role.screens) {
      const label = path === '/' ? 'home' : path.replace(/\//g, '-').replace(/^-/, '');
      try {
        await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 10000 });
      } catch { console.warn('Timeout goto', role.id, vp, path); }
      await page.waitForTimeout(500);

      // Light
      await page.evaluate(() => document.documentElement.classList.add('light')); await page.evaluate(() => document.documentElement.classList.remove('dark'));
      await page.waitForTimeout(300);
      const lightDir = resolve(OUT, role.id, String(vp));
      await mkdir(lightDir, { recursive: true });
      await page.screenshot({ path: resolve(lightDir, label + '-light.png'), fullPage: true });

      // Dark
      await page.evaluate(() => document.documentElement.classList.add('dark')); await page.evaluate(() => document.documentElement.classList.remove('light'));
      await page.waitForTimeout(300);
      const darkDir = resolve(OUT, role.id, String(vp), 'dark');
      await mkdir(darkDir, { recursive: true });
      await page.screenshot({ path: resolve(darkDir, label + '.png'), fullPage: true });
    }
  }
  await ctx.close();
  console.log('✓', role.id, 'done');
}

for (const r of roles) await doRole(r);
await browser.close();
server.close();
console.log('All done');
