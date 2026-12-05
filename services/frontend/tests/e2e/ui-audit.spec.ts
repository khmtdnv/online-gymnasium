import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const viewports = [320, 375, 425, 768, 1024, 1280, 1440, 1920];

const user = {
  id: 'a28b23b3-9d1b-4fb2-8d44-4c1ea874a071',
  email: 'admin@demo.og.test',
  role: 'admin',
};

const roles = ['admin', 'teacher', 'student', 'parent'] as const;

type Role = (typeof roles)[number];

const roleConfig: Record<Role, { email: string; screens: { path: string; label: string }[] }> = {
  admin: {
    email: 'admin@demo.og.test',
    screens: [
      { path: '/', label: 'home' },
      { path: '/profile', label: 'profile' },
      { path: '/billing', label: 'billing' },
      { path: '/notifications', label: 'notifications' },
      { path: '/schedule', label: 'schedule' },
      { path: '/diary', label: 'diary' },
      { path: '/homework', label: 'homework' },
      { path: '/analytics', label: 'analytics' },
      { path: '/workload', label: 'workload' },
      { path: '/documents', label: 'documents' },
      // homework detail
      { path: '/homework/78', label: 'homework-detail' },
      // document job
      { path: '/documents/fake-job', label: 'document-job' },
      // 404
      { path: '/nonexistent-page', label: 'not-found' },
    ],
  },
  teacher: {
    email: 'teacher01@demo.og.test',
    screens: [
      { path: '/', label: 'home' },
      { path: '/profile', label: 'profile' },
      { path: '/notifications', label: 'notifications' },
      { path: '/schedule', label: 'schedule' },
      { path: '/diary', label: 'diary' },
      { path: '/homework', label: 'homework' },
      { path: '/lessons/111', label: 'teacher-lesson' },
      { path: '/homework/78', label: 'homework-detail' },
      { path: '/nonexistent-page', label: 'not-found' },
    ],
  },
  student: {
    email: 'student01.1@demo.og.test',
    screens: [
      { path: '/', label: 'home' },
      { path: '/profile', label: 'profile' },
      { path: '/notifications', label: 'notifications' },
      { path: '/schedule', label: 'schedule' },
      { path: '/diary', label: 'diary' },
      { path: '/homework', label: 'homework' },
      { path: '/pen/lessons/1', label: 'pen' },
      { path: '/homework/78', label: 'homework-detail' },
      { path: '/nonexistent-page', label: 'not-found' },
    ],
  },
  parent: {
    email: 'parent@example.test',
    screens: [
      { path: '/', label: 'home' },
      { path: '/profile', label: 'profile' },
    ],
  },
};

async function mockBackend(context: BrowserContext, role: Role) {
  let loggedIn = false;

  await context.route('**/api/v1/**', async (route) => {
    const requestUrl = new URL(route.request().url());
    const path = requestUrl.pathname;

    if (path.endsWith('/login')) {
      loggedIn = true;
      await route.fulfill({ json: { access_token: 'audit-token' } });
    } else if (path.endsWith('/refresh')) {
      await route.fulfill(
        loggedIn
          ? { json: { access_token: 'refreshed-token' } }
          : { status: 401, json: { error: { code: 'auth_error', message: 'No session', request_id: 'qa' } } },
      );
    } else if (path.endsWith('/logout')) {
      loggedIn = false;
      await route.fulfill({ status: 204 });
    } else if (path.endsWith('/me')) {
      await route.fulfill({
        json: {
          id: user.id,
          email: roleConfig[role].email,
          role,
          name:
            role === 'teacher'
              ? 'Мария Ивановна'
              : role === 'student'
                ? 'Артём Петров'
                : role === 'parent'
                  ? 'Елена Петрова'
                  : 'Администратор',
        },
      });
    } else if (path === '/api/v1/my-schedule') {
      const weekStart = requestUrl.searchParams.get('week_start') ?? '2026-11-30';
      const weekStartDate = new Date(`${weekStart}T12:00:00Z`);
      const dates = Array.from({ length: 6 }, (_, index) => {
        const date = new Date(weekStartDate);
        date.setUTCDate(date.getUTCDate() + index);
        return date.toISOString().slice(0, 10);
      });
      const today = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Yekaterinburg',
      }).format(new Date());
      await route.fulfill({
        json: {
          week_start: weekStart,
          timezone: 'Asia/Yekaterinburg',
          has_class: true,
          days: dates.map((date) => ({
            date,
            lessons:
              date === today
                ? [
                    {
                      id: 901,
                      class_id: 21,
                      class_name: '5А',
                      teacher_id: '8df96b7a-7d30-44e7-b577-f6581300e101',
                      teacher_name: 'Мария Ивановна',
                      subject_id: 41,
                      subject_name: 'Алгебра',
                      starts_at: `${date}T04:00:00Z`,
                      ends_at: `${date}T04:45:00Z`,
                      status: 'planned',
                      version: 1,
                    },
                  ]
                : [],
          })),
          periods: [
            { number: 1, start_at: '09:00', end_at: '09:45' },
            { number: 2, start_at: '09:55', end_at: '10:40' },
            { number: 3, start_at: '10:50', end_at: '11:35' },
            { number: 4, start_at: '11:55', end_at: '12:40' },
            { number: 5, start_at: '12:50', end_at: '13:35' },
            { number: 6, start_at: '13:45', end_at: '14:30' },
            { number: 7, start_at: '14:40', end_at: '15:25' },
          ],
        },
      });
    } else if (path === '/api/v1/my-homework') {
      await route.fulfill({
        json: {
          date_from: requestUrl.searchParams.get('date_from'),
          date_to: requestUrl.searchParams.get('date_to'),
          timezone: 'Asia/Yekaterinburg',
          total: 0,
          items: [],
        },
      });
    } else if (path === '/api/v1/homework/review-queue') {
      await route.fulfill({ json: { items: [], next_cursor: null } });
    } else if (path === '/api/v1/notifications/count') {
      await route.fulfill({ json: { unread: 0 } });
    } else if (path === '/api/v1/notifications') {
      await route.fulfill({ json: [] });
    } else if (path === '/api/v1/billing/students') {
      await route.fulfill({
        json:
          role === 'parent'
            ? [
                { id: '75ef34f4-2588-41b1-b41e-cbd058c6025c', name: 'Иван Петров' },
                { id: '95ef34f4-2588-41b1-b41e-cbd058c6025c', name: 'Мария Петрова' },
              ]
            : [],
      });
    } else if (path === '/api/v1/billing/orders') {
      await route.fulfill({ json: [] });
    } else if (path.includes('/schedule/lessons')) {
      await route.fulfill({
        json: [
          {
            id: 901,
            class_id: 21,
            teacher_id: '8df96b7a-7d30-44e7-b577-f6581300e101',
            subject_id: 41,
            starts_at: '2026-10-03T08:00:00Z',
            ends_at: '2026-10-03T08:45:00Z',
            status: 'planned',
            version: 1,
          },
        ],
      });
    } else if (path.endsWith('/workload')) {
      await route.fulfill({
        json: { class_id: 21, day: '2026-10-03', planned_lessons_count: 1, planned_minutes: 45 },
      });
    } else {
      await route.fulfill({
        status: 404,
        json: { error: { code: 'not_found', message: 'Stub', request_id: 'qa' } },
      });
    }
  });

  return { context };
}

async function login(page: Page, email: string) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill('DemoSchool2026!');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 8000 });
}

for (const role of roles) {
  for (const vp of viewports) {
    test.describe(`${role} @ ${vp}px`, () => {
      test.use({ viewport: { width: vp, height: 900 } });

      for (const screen of roleConfig[role].screens) {
        test(`${screen.label}`, async ({ page, context }) => {
          const dir = process.env.QA_SCREENSHOT_DIR;
          if (!dir) {
            test.skip(true, 'Set QA_SCREENSHOT_DIR to capture role/viewport screenshots');
            return;
          }

          await mockBackend(context, role);
          await login(page, roleConfig[role].email);

          await page.goto(screen.path, { waitUntil: 'networkidle' });

          if (vp <= 860) {
            const railHeight = await page
              .locator('.rail')
              .evaluate((rail) => rail.getBoundingClientRect().height);
            expect(railHeight, `${role} mobile rail should not stretch to fill the page`).toBeLessThan(120);
          }

          // Use the theme attribute consumed by tokens.css (not only a .dark class).
          const initialTheme = await page.evaluate(
            () => document.documentElement.dataset.theme ?? 'dark',
          );
          await page.evaluate(() => {
            document.documentElement.dataset.theme = 'light';
            document.documentElement.classList.remove('dark');
          });
          await page.waitForTimeout(150);

          const lightPath = `${dir}/${role}/${vp}/${screen.label}-light.png`;
          await page.screenshot({ path: lightPath, fullPage: true });

          await page.evaluate(() => {
            document.documentElement.dataset.theme = 'dark';
            document.documentElement.classList.add('dark');
          });
          await page.waitForTimeout(150);

          const darkPath = `${dir}/${vp}/${screen.label}-dark.png`;
          await page.screenshot({ path: darkPath, fullPage: true });

          await page.evaluate((theme) => {
            document.documentElement.dataset.theme = theme;
            document.documentElement.classList.toggle('dark', theme === 'dark');
          }, initialTheme);
        });
      }
    });
  }
}
