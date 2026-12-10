import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const user = {
  id: 'a28b23b3-9d1b-4fb2-8d44-4c1ea874a071',
  email: 'admin@example.test',
  role: 'admin',
};
const lesson = {
  id: 901,
  class_id: 21,
  teacher_id: '8df96b7a-7d30-44e7-b577-f6581300e101',
  subject_id: 41,
  starts_at: '2026-10-03T08:00:00Z',
  ends_at: '2026-10-03T08:45:00Z',
  status: 'planned',
  version: 1,
};

async function mockBackend(context: BrowserContext, role = 'admin') {
  let loggedIn = false;
  let logoutFails = false;
  await context.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/login')) {
      loggedIn = true;
      await route.fulfill({ json: { access_token: 'browser-test-token' } });
    } else if (path.endsWith('/refresh')) {
      await route.fulfill(
        loggedIn
          ? { json: { access_token: 'refreshed-test-token' } }
          : {
              status: 401,
              json: {
                error: { code: 'authentication_error', message: 'No session', request_id: 'qa' },
              },
            },
      );
    } else if (path.endsWith('/logout')) {
      if (logoutFails) await route.abort();
      else {
        loggedIn = false;
        await route.fulfill({ status: 204 });
      }
    } else if (path.endsWith('/me')) await route.fulfill({ json: { ...user, role } });
    else if (path.includes('/schedule/lessons')) await route.fulfill({ json: [lesson] });
    else if (path.endsWith('/workload'))
      await route.fulfill({
        json: {
          class_id: 21,
          day: '2026-10-03',
          planned_lessons_count: 1,
          planned_minutes: 45,
          refreshed_at: '2026-10-03T08:00:00',
        },
      });
    else
      await route.fulfill({
        status: 404,
        json: { error: { code: 'not_found', message: 'Missing', request_id: 'qa' } },
      });
  });
  return {
    failLogout: () => {
      logoutFails = true;
    },
  };
}
async function login(page: Page, heading = 'Онлайн-гимназия') {
  await page.goto('/login');
  if (
    process.env.QA_SCREENSHOT_DIR &&
    page.context().browser()?.browserType().name() === 'chromium'
  ) {
    await expect(page.getByRole('heading', { name: 'Вход в портал' })).toBeVisible();
    await page.screenshot({ path: `${process.env.QA_SCREENSHOT_DIR}/login.png`, fullPage: true });
  }
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.getByLabel('Пароль', { exact: true }).fill('synthetic-test-password');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  if (heading === 'student-home') {
    await expect(page.getByRole('navigation', { name: 'Разделы ученика' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Сегодня', exact: true })).toBeVisible();
  } else {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  }
}

async function mockDashboardSchedule(
  context: BrowserContext,
  includeLesson: boolean,
  failedRequests = 0,
  successGate?: Promise<void>,
) {
  let requestCount = 0;
  await context.route('**/api/v1/my-schedule*', async (route) => {
    requestCount++;
    if (requestCount <= failedRequests) {
      await route.fulfill({
        status: 503,
        json: { error: { code: 'temporary', message: 'Temporary failure', request_id: 'qa' } },
      });
      return;
    }
    const requestUrl = new URL(route.request().url());
    const weekStart = requestUrl.searchParams.get('week_start') ?? '2026-09-28';
    const start = new Date(`${weekStart}T12:00:00Z`);
    const dates = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(start);
      date.setUTCDate(date.getUTCDate() + index);
      return date.toISOString().slice(0, 10);
    });
    const lessonDayDate = new Date(`${weekStart}T12:00:00Z`);
    lessonDayDate.setUTCDate(lessonDayDate.getUTCDate() + 5);
    const lessonDay = lessonDayDate.toISOString().slice(0, 10);
    if (successGate) await successGate;
    await route.fulfill({
      json: {
        week_start: weekStart,
        timezone: 'Asia/Yekaterinburg',
        has_class: true,
        days: dates.map((date) => ({
          date,
          lessons:
            includeLesson && date === lessonDay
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
        periods: [{ number: 1, start_at: '09:00', end_at: '09:45' }],
      },
    });
  });
}

async function mockStudentDashboardData(
  context: BrowserContext,
  failedHomeworkRequests = 0,
  successGate?: Promise<void>,
) {
  let homeworkRequestCount = 0;
  await context.route('**/api/v1/my-homework*', async (route) => {
    homeworkRequestCount++;
    if (homeworkRequestCount <= failedHomeworkRequests) {
      await route.fulfill({
        status: 503,
        json: { error: { code: 'temporary', message: 'Temporary failure', request_id: 'qa' } },
      });
      return;
    }
    const requestUrl = new URL(route.request().url());
    if (successGate) await successGate;
    await route.fulfill({
      json: {
        date_from: requestUrl.searchParams.get('date_from') ?? '2026-10-03',
        date_to: requestUrl.searchParams.get('date_to') ?? '2026-11-02',
        timezone: 'Asia/Yekaterinburg',
        total: 0,
        items: [],
      },
    });
  });
  await context.route('**/api/v1/billing/students', async (route) => route.fulfill({ json: [] }));
  await context.route('**/api/v1/notifications/count', async (route) =>
    route.fulfill({ json: { unread: 0 } }),
  );
}

test('UI mock: родитель сохраняет ребёнка при переходе к оплате', async ({ page, context }) => {
  const first = '11111111-1111-4111-8111-111111111111';
  const second = '22222222-2222-4222-8222-222222222222';
  const unknown = '33333333-3333-4333-8333-333333333333';
  const requested: string[] = [];
  await mockBackend(context, 'parent');
  await context.route('**/api/v1/billing/students', (route) =>
    route.fulfill({
      json: [
        { id: first, name: 'Первый ученик' },
        { id: second, name: 'Второй ученик' },
      ],
    }),
  );
  await context.route('**/api/v1/billing/config', (route) =>
    route.fulfill({
      json: {
        configured: true,
        test_only: true,
        price_kopecks: 100000,
        currency: 'RUB',
      },
    }),
  );
  await context.route('**/api/v1/billing/orders*', (route) => {
    const id = new URL(route.request().url()).searchParams.get('student_id') ?? '';
    requested.push(id);
    return route.fulfill({
      json: [
        {
          id: 1,
          student_id: id,
          study_month: '2026-09-01',
          amount_kopecks: 100000,
          currency: 'RUB',
          status: 'unpaid',
          payment: null,
        },
      ],
    });
  });
  await context.route('**/api/v1/notifications*', (route) =>
    route.fulfill({
      json: new URL(route.request().url()).pathname.endsWith('/count') ? { unread: 0 } : [],
    }),
  );
  await login(page, 'Семейный кабинет');
  await page.getByRole('button', { name: 'Второй ученик' }).click();
  await expect.poll(() => requested.includes(second)).toBe(true);
  await page.getByRole('link', { name: 'Перейти к оплате', exact: false }).click();
  await expect(page.getByRole('combobox', { name: 'Ученик' })).toHaveValue(second);
  await expect.poll(() => requested.filter((id) => id === second).length).toBeGreaterThan(0);
  await page.goto(`/billing?student_id=${unknown}`);
  await expect(page.getByRole('combobox', { name: 'Ученик' })).toHaveValue(first);
  expect(requested).not.toContain(unknown);
});

test('UI mock: login/reload/logout и память без persisted JWT', async ({ page, context }) => {
  await mockBackend(context);
  await login(page);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Онлайн-гимназия');
  // React Router может хранить положение прокрутки; проверяем именно секреты,
  // а не запрещаем безопасное состояние интерфейса.
  expect(
    await page.evaluate(() =>
      [localStorage, sessionStorage]
        .flatMap((storage) => Object.values(storage))
        .some((value) =>
          [
            'browser-test-token',
            'refreshed-test-token',
            'synthetic-test-password',
            'admin@example.test',
          ].some((secret) => value.includes(secret)),
        ),
    ),
  ).toBe(false);
  await page.getByRole('button', { name: 'Выйти', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Вход в портал' })).toBeVisible();
});
test('UI mock: демо-вход кнопкой роли учителя', async ({ page, context }) => {
  await mockBackend(context, 'teacher');
  await page.goto('/login');
  await page.getByRole('button', { name: 'Учитель', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Сегодня', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Выйти', exact: true }).first()).toBeVisible();
});
test('UI mock: logout в одной вкладке очищает вторую', async ({ page, context }) => {
  await mockBackend(context);
  await login(page);
  const second = await context.newPage();
  await second.goto('/profile');
  await expect(second.getByRole('heading', { level: 1 })).toHaveText('Личное дело');
  await page.getByRole('button', { name: 'Выйти', exact: true }).first().click();
  await expect(second.getByRole('heading', { name: 'Вход в портал' })).toBeVisible();
});
test('UI mock: ученик видит личное расписание, а не управление расписанием класса', async ({
  page,
  context,
}) => {
  let operationalRequests = 0;
  page.on('request', (request) => {
    if (request.url().includes('/schedule/lessons')) operationalRequests++;
  });
  await mockBackend(context, 'student');
  await login(page, 'student-home');
  await page.goto('/schedule?class_id=21&day=2026-10-03');
  await expect(page.getByRole('heading', { name: 'Моё расписание' })).toBeVisible();
  expect(operationalRequests).toBe(0);
});
test('UI mock: мобильное меню закрывается Escape и возвращает фокус', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await mockBackend(context);
  await login(page);
  const trigger = page.getByRole('button', { name: 'Открыть меню' });
  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('UI mock: статус урока обновляется на открытом экране ученика', async ({ page, context }) => {
  await page.clock.install({ time: new Date('2026-10-03T03:59:30.000Z') });
  await mockBackend(context, 'student');
  await mockDashboardSchedule(context, true);
  await mockStudentDashboardData(context);
  await login(page, 'student-home');
  await expect(page.getByText('Начнётся через 1 минуту')).toBeVisible();
  await page.clock.runFor(30_000);
  await expect(page.getByText('Идёт сейчас', { exact: true })).toBeVisible();
  await expect(page.getByText('Алгебра — до 09:45')).toBeVisible();
});

test('UI mock: средний балл ученика учитывает число оценок по предмету', async ({
  page,
  context,
}) => {
  await mockBackend(context, 'student');
  await mockDashboardSchedule(context, false);
  await mockStudentDashboardData(context);
  await context.route('**/api/v1/diary', (route) =>
    route.fulfill({
      json: {
        week_start: '2026-10-19',
        timezone: 'Asia/Yekaterinburg',
        demo_cutoff: null,
        quarter: 1,
        lessons: [],
        summary: {
          quarter: 1,
          quarter_from: '2026-09-01',
          quarter_to: '2026-10-24',
          absences: [],
          subject_averages: [
            { subject_id: 1, average: 4, grade_count: 3, quarter_grade: 4 },
            { subject_id: 2, average: 5, grade_count: 1, quarter_grade: 5 },
          ],
        },
      },
    }),
  );
  await login(page, 'student-home');
  const progress = page.getByRole('region', { name: 'Мой прогресс', exact: true });
  await expect(progress.getByText('4,25', { exact: true })).toBeVisible();
  await expect(progress.getByText('4 оценки', { exact: true })).toBeVisible();
});

test('UI mock: ученик повторяет загрузку расписания и заданий', async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 844 });
  await mockBackend(context, 'student');
  let releaseScheduleSuccess = () => {};
  const scheduleSuccessGate = new Promise<void>((resolve) => {
    releaseScheduleSuccess = resolve;
  });
  let releaseHomeworkSuccess = () => {};
  const homeworkSuccessGate = new Promise<void>((resolve) => {
    releaseHomeworkSuccess = resolve;
  });
  await mockDashboardSchedule(context, false, 2, scheduleSuccessGate);
  await mockStudentDashboardData(context, 2, homeworkSuccessGate);
  await login(page, 'student-home');

  const scheduleAlert = page
    .getByRole('alert')
    .filter({ hasText: 'Не удалось загрузить расписание.' });
  const homeworkAlert = page
    .getByRole('alert')
    .filter({ hasText: 'Не удалось загрузить задания.' });
  const scheduleRetry = scheduleAlert.getByRole('button', { name: 'Повторить' });
  const homeworkRetry = homeworkAlert.getByRole('button', { name: 'Повторить' });
  await expect(scheduleRetry).toBeVisible();
  await expect(homeworkRetry).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await scheduleRetry.click();
  try {
    await expect(page.getByRole('button', { name: 'Повторяем…' })).toBeDisabled();
  } finally {
    releaseScheduleSuccess();
  }
  await expect(page.getByText('На сегодня уроков нет', { exact: true })).toBeVisible();

  await homeworkRetry.click();
  try {
    await expect(page.getByRole('button', { name: 'Повторяем…' })).toBeDisabled();
  } finally {
    releaseHomeworkSuccess();
  }
  await expect(page.getByText('На ближайшие 30 дней заданий нет.', { exact: true })).toBeVisible();
});

test('UI mock: учитель может открыть следующую страницу очереди', async ({ page, context }) => {
  await mockBackend(context, 'teacher');
  await mockDashboardSchedule(context, false);
  await context.route('**/api/v1/homework/review-queue*', async (route) =>
    route.fulfill({ json: { items: [], next_cursor: 2 } }),
  );
  await context.route('**/api/v1/notifications/count', async (route) =>
    route.fulfill({ json: { unread: 0 } }),
  );
  await login(page, 'Сегодня');
  await expect(
    page.getByText('В первых записях работ на проверке нет. Посмотрите полный список.'),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Вся очередь →' })).toHaveAttribute(
    'href',
    '/homework',
  );
});

test('UI mock: учитель повторяет загрузку расписания и очереди проверки', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 375, height: 844 });
  let scheduleRequests = 0;
  let reviewRequests = 0;
  await mockBackend(context, 'teacher');
  let releaseScheduleSuccess = () => {};
  const scheduleSuccessGate = new Promise<void>((resolve) => {
    releaseScheduleSuccess = resolve;
  });
  let releaseReviewSuccess = () => {};
  const reviewSuccessGate = new Promise<void>((resolve) => {
    releaseReviewSuccess = resolve;
  });
  await context.route('**/api/v1/my-schedule*', async (route) => {
    scheduleRequests++;
    if (scheduleRequests <= 2) {
      await route.fulfill({
        status: 503,
        json: { error: { code: 'temporary', message: 'Temporary failure', request_id: 'qa' } },
      });
      return;
    }
    const requestUrl = new URL(route.request().url());
    const weekStart = requestUrl.searchParams.get('week_start') ?? '2026-09-28';
    const startDate = new Date(`${weekStart}T12:00:00Z`);
    const days = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(startDate);
      date.setUTCDate(date.getUTCDate() + index);
      return { date: date.toISOString().slice(0, 10), lessons: [] };
    });
    await scheduleSuccessGate;
    await route.fulfill({
      json: {
        week_start: weekStart,
        timezone: 'Asia/Yekaterinburg',
        has_class: true,
        days,
        periods: [],
      },
    });
  });
  await context.route('**/api/v1/homework/review-queue*', async (route) => {
    reviewRequests++;
    if (reviewRequests <= 2) {
      await route.fulfill({
        status: 503,
        json: { error: { code: 'temporary', message: 'Temporary failure', request_id: 'qa' } },
      });
      return;
    }
    await reviewSuccessGate;
    await route.fulfill({ json: { items: [], next_cursor: null } });
  });
  await login(page, 'Сегодня');

  const scheduleAlert = page
    .getByRole('alert')
    .filter({ hasText: 'Не удалось загрузить расписание.' });
  const reviewAlert = page.getByRole('alert').filter({ hasText: 'Не удалось загрузить работы.' });
  await expect(scheduleAlert).toContainText('Повторить');
  await expect(reviewAlert).toContainText('Повторить');
  await expect.poll(() => scheduleRequests).toBe(2);
  await expect.poll(() => reviewRequests).toBe(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await scheduleAlert.getByRole('button', { name: 'Повторить' }).click();
  try {
    await expect(page.getByRole('button', { name: 'Повторяем…' })).toBeDisabled();
  } finally {
    releaseScheduleSuccess();
  }
  await expect(page.getByText('На сегодня уроков нет.', { exact: true })).toBeVisible();
  await expect.poll(() => scheduleRequests).toBe(3);

  await reviewAlert.getByRole('button', { name: 'Повторить' }).click();
  try {
    await expect(page.getByRole('button', { name: 'Повторяем…' })).toBeDisabled();
  } finally {
    releaseReviewSuccess();
  }
  await expect(page.getByText('Нет работ на проверке.', { exact: true })).toBeVisible();
  await expect.poll(() => reviewRequests).toBe(3);
});

test('UI mock: ширины 360/768/1440 и reduced motion без горизонтального скролла', async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockBackend(context);
  await login(page);
  if (
    process.env.QA_SCREENSHOT_DIR &&
    page.context().browser()?.browserType().name() === 'chromium'
  )
    await page.screenshot({ path: `${process.env.QA_SCREENSHOT_DIR}/home.png`, fullPage: true });
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/schedule?class_id=21&day=2026-10-03');
    await expect(page.getByRole('heading', { name: 'Расписание', exact: true })).toBeVisible();
    await expect(page.locator('.lesson-time')).toContainText('08:00');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if (
      process.env.QA_SCREENSHOT_DIR &&
      page.context().browser()?.browserType().name() === 'chromium'
    )
      await page.screenshot({
        path: `${process.env.QA_SCREENSHOT_DIR}/schedule-${width}.png`,
        fullPage: true,
      });
  }
});
