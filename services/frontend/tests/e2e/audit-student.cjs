const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');

const OUT = path.resolve('../audit-screenshots');
const ROOT = path.resolve('build/client');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SPA_PORT = 4729;
const viewports = [320, 375, 425, 768, 1024, 1280, 1440, 1920];

const role = {
  id: 'student', email: 'student01.1@demo.og.test',
  me: { id: 'u-student', email: 'student01.1@demo.og.test', role: 'student', name: 'Артём Петров' },
  screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/pen/lessons/1', '/homework/78', '/nonexistent-page']
};

async function main() {
  const server = http.createServer(async (req, res) => {
    try {
      const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      let fp = path.resolve(ROOT, '.' + name);
      if (!fp.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
      try { if (!(await fsp.stat(fp)).isFile()) fp = path.resolve(ROOT, 'index.html'); }
      catch { fp = path.resolve(ROOT, 'index.html'); }
      let body; try { body = await fsp.readFile(fp); } catch { fp = path.resolve(ROOT, 'index.html'); body = await fsp.readFile(fp); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] ?? 'application/octet-stream' });
      res.end(body);
    } catch(e) { res.writeHead(500).end('error'); }
  });
  await new Promise(r => server.listen(SPA_PORT, '127.0.0.1', r));
  console.log('SPA on', SPA_PORT);

  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  let loggedIn = false;

  await ctx.route('**/api/v1/**', async (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p.endsWith('/login')) { loggedIn = true; await route.fulfill({ json: { access_token: 'x' } }); }
    else if (p.endsWith('/refresh')) await route.fulfill(loggedIn ? { json: { access_token: 'y' } } : { status: 401, json: { error: { code: 'x', message: 'x', request_id: 'qr' } } });
    else if (p.endsWith('/logout')) { loggedIn = false; await route.fulfill({ status: 204 }); }
    else if (p.endsWith('/me')) await route.fulfill({ json: role.me });
    else await route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'Stub', request_id: 'qr' } } });
  });

  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:'+SPA_PORT+'/login', { timeout: 15000 });
  await page.locator('input[type=email]').first().waitFor({ state: 'visible', timeout: 5000 });
  await page.locator('input[type=email]').first().fill(role.email);
  await page.locator('input[type=password]').first().fill('DemoSchool2026!');
  await page.locator('button').filter({ hasText: 'Войти' }).first().click();
  await page.waitForTimeout(2000);
  console.log('Logged in as', role.id);

  for (const vp of viewports) {
    if (page.isClosed()) { console.log('Page closed, stopping'); break; }
    await page.setViewportSize({ width: vp, height: 900 });
    await page.waitForTimeout(300);

    for (const screenPath of role.screens) {
      if (page.isClosed()) break;
      const label = screenPath === '/' ? 'home' : screenPath.replace(/\//g, '-').replace(/^-/, '');
      const lightFile = path.join(OUT, role.id, String(vp), label + '.png');
      
      // Skip if already exists
      if (fs.existsSync(lightFile)) { continue; }

      try {
        await page.goto('http://127.0.0.1:'+SPA_PORT+screenPath, { waitUntil: 'load', timeout: 10000 });
        await page.waitForTimeout(500);
      } catch(e) { console.warn('  Skip:', screenPath, '-', e.message?.substring(0, 60)); continue; }

      // Light
      await page.evaluate(() => { document.documentElement.classList.remove('dark'); });
      await page.waitForTimeout(400);
      const lightDir = path.join(OUT, role.id, String(vp));
      fs.mkdirSync(lightDir, { recursive: true });
      await page.screenshot({ path: lightFile, fullPage: true });

      // Dark
      await page.evaluate(() => { document.documentElement.classList.add('dark'); });
      await page.waitForTimeout(400);
      const darkDir = path.join(OUT, role.id, String(vp), 'dark');
      fs.mkdirSync(darkDir, { recursive: true });
      await page.screenshot({ path: path.join(darkDir, label + '.png'), fullPage: true });

      await page.evaluate(() => { document.documentElement.classList.remove('dark'); });
    }
  }

  await ctx.close();
  await browser.close();
  server.close();
  console.log('Student done');
}

main().catch(e => { console.error(e); process.exit(1); });
