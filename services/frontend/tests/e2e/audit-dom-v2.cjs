// Full DOM audit v2: after CSS fix, check ALL pages at ALL viewports
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:8080';
const viewports = [320, 375, 425, 768, 1024, 1280, 1440, 1920];

const roles = [
  { id: 'admin', email: 'admin@demo.og.test', password: 'DemoSchool2026!',
    screens: ['/', '/profile', '/billing', '/notifications', '/schedule', '/diary', '/homework', '/analytics', '/workload', '/documents', '/nonexistent-page'] },
  { id: 'teacher', email: 'teacher01@demo.og.test', password: 'DemoSchool2026!',
    screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/lessons/111', '/nonexistent-page'] },
  { id: 'student', email: 'student01.1@demo.og.test', password: 'DemoSchool2026!',
    screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/pen/lessons/1', '/nonexistent-page'] },
  { id: 'parent', email: 'parent01@demo.og.test', password: 'DemoSchool2026!',
    screens: ['/', '/profile', '/notifications', '/schedule', '/diary', '/homework', '/nonexistent-page'] },
];

const issues = [];

async function login(ctx, page, role) {
  await ctx.route('**/api/v1/auth/refresh', async (route) => {
    await route.fulfill({ status: 401, json: { error: { code: 'x', message: 'x', request_id: 'qr' } } });
  });
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(4000);
  await page.locator('input[name=email]').fill(role.email);
  await page.locator('input[name=password]').fill(role.password);
  await page.locator('button').filter({ hasText: 'Войти' }).first().click();
  await page.waitForTimeout(5000);
  await ctx.unroute('**/api/v1/auth/refresh');
  console.log('  Logged in:', role.id);
}

async function checkPage(ctx, page, role, vp, url) {
  try {
    await page.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(3000);
  } catch (e) {
    issues.push({ role: role.id, vp, url, type: 'NAV_FAIL', detail: e.message?.substring(0, 80) });
    return;
  }

  const results = await page.evaluate(() => {
    const problems = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // 1. Check for horizontal overflow
    const docWidth = document.documentElement.scrollWidth;
    if (docWidth > vw + 2) {
      problems.push({ type: 'HORIZONTAL_OVERFLOW', detail: `doc=${docWidth}px > vw=${vw}px`, diff: docWidth - vw });
    }

    // 2. Check ALL visible elements for overflow right
    const all = document.querySelectorAll('*');
    for (const el of all) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (el.offsetWidth === 0 && el.offsetHeight === 0) continue;
      
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 && rect.height <= 0) continue;

      if (rect.right > vw + 5) {
        const tag = el.tagName.toLowerCase();
        const cls = el.className?.toString()?.substring(0, 60) || '';
        const id = el.id || '';
        problems.push({
          type: 'ELEMENT_OVERFLOW_RIGHT',
          element: tag + (id ? '#'+id : '') + (cls ? '.'+cls.split(' ')[0] : ''),
          right: Math.round(rect.right),
          vw,
          diff: Math.round(rect.right - vw)
        });
      }

      // Check element below viewport (hidden footer etc)
      if (rect.top > vh + 100) {
        // Skip — not a layout bug
      }

      const tag2 = el.tagName.toLowerCase();
      const cls2 = el.className?.toString()?.substring(0, 60) || '';
      const fontSize = parseFloat(style.fontSize);

      // Check text overflow (text cut off by overflow:hidden)
      if ((style.overflow === 'hidden' || style.textOverflow === 'ellipsis') && 
          el.scrollWidth > el.offsetWidth + 2) {
        problems.push({
          type: 'TEXT_CLIPPED',
          element: tag2 + (cls2 ? '.'+cls2.split(' ')[0] : ''),
          text: el.textContent?.substring(0, 40) || ''
        });
      }

      // Check very small text (<10px)
      if (fontSize > 0 && fontSize < 10) {
        problems.push({
          type: 'TINY_TEXT',
          element: tag2 + (cls2 ? '.'+cls2.split(' ')[0] : ''),
          fontSize,
          text: el.textContent?.substring(0, 30) || ''
        });
      }

      // Check low contrast (simplified heuristic)
      const color = style.color;
      // Skip complex check, just flag rgba(0,0,0,0) text
      if (color === 'rgba(0, 0, 0, 0)' || color === 'transparent') {
        const hasText = el.textContent?.trim();
        if (hasText && hasText.length > 0) {
          problems.push({
            type: 'INVISIBLE_TEXT',
            element: tag2 + (cls2 ? '.'+cls2.split(' ')[0] : ''),
            text: hasText.substring(0, 30)
          });
        }
      }
    }

    // 4. Images without dimensions
    const imgs = document.querySelectorAll('img:not([width]):not([height])');
    if (imgs.length > 0) {
      problems.push({ type: 'IMAGES_NO_DIMENSIONS', count: imgs.length });
    }

    return problems;
  });

  for (const p of results) {
    issues.push({ role: role.id, vp, url, ...p });
  }
}

async function main() {
  const browser = await chromium.launch();
  
  for (const role of roles) {
    console.log('\n===', role.id, '===');
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    await login(ctx, page, role);

    for (const vp of viewports) {
      if (page.isClosed()) break;
      await page.setViewportSize({ width: vp, height: 900 });
      await page.waitForTimeout(400);

      for (const url of role.screens) {
        if (page.isClosed()) break;
        console.log('  Checking:', role.id, vp, url);
        await checkPage(ctx, page, role, vp, url);
      }
    }

    await ctx.close();
  }

  await browser.close();

  // Print report
  console.log('\n' + '='.repeat(70));
  console.log('DOM AUDIT v2 REPORT');
  console.log('='.repeat(70));
  console.log(`Total issues: ${issues.length}\n`);

  // Group by type
  const byType = {};
  for (const i of issues) byType[i.type] = (byType[i.type] || 0) + 1;
  for (const [t, n] of Object.entries(byType)) {
    console.log(`  ${t}: ${n}`);
  }

  // HORIZONTAL_OVERFLOW
  const hOverflow = issues.filter(i => i.type === 'HORIZONTAL_OVERFLOW');
  if (hOverflow.length > 0) {
    console.log('\n=== HORIZONTAL OVERFLOW ===');
    hOverflow.forEach(i => console.log(`  ${i.role} @${i.vp}px ${i.url}: ${i.detail}`));
  }

  // ELEMENT_OVERFLOW_RIGHT
  const eOverflow = issues.filter(i => i.type === 'ELEMENT_OVERFLOW_RIGHT');
  if (eOverflow.length > 0) {
    console.log(`\n=== ELEMENT OVERFLOW (${eOverflow.length} total, first 30) ===`);
    eOverflow.slice(0, 30).forEach(i => console.log(`  ${i.role} @${i.vp}px ${i.url}: ${i.element} right=${i.right} vw=${i.vw} diff=${i.diff}px`));
  }

  // TEXT_CLIPPED
  const clipped = issues.filter(i => i.type === 'TEXT_CLIPPED');
  if (clipped.length > 0) {
    console.log(`\n=== TEXT CLIPPED (${clipped.length} total, first 20) ===`);
    clipped.slice(0, 20).forEach(i => console.log(`  ${i.role} @${i.vp}px ${i.url}: ${i.element} "${i.text}"`));
  }

  // TINY_TEXT
  const tiny = issues.filter(i => i.type === 'TINY_TEXT');
  if (tiny.length > 0) {
    console.log(`\n=== TINY TEXT (${tiny.length} total, first 20) ===`);
    tiny.slice(0, 20).forEach(i => console.log(`  ${i.role} @${i.vp}px ${i.url}: ${i.element} ${i.fontSize}px "${i.text}"`));
  }

  // INVISIBLE_TEXT
  const invis = issues.filter(i => i.type === 'INVISIBLE_TEXT');
  if (invis.length > 0) {
    console.log(`\n=== INVISIBLE TEXT (${invis.length} total, first 20) ===`);
    invis.slice(0, 20).forEach(i => console.log(`  ${i.role} @${i.vp}px ${i.url}: ${i.element} "${i.text}"`));
  }

  // Save
  fs.writeFileSync(path.resolve('../audit-screenshots/audit-report-v2.json'), JSON.stringify(issues, null, 2));
  console.log('\nFull report saved to audit-screenshots/audit-report-v2.json');
}

main().catch(e => { console.error(e); process.exit(1); });
