/* Временный скрипт визуальной проверки: рендерит WeeklySchedule в статический
   HTML для локального предпросмотра. Не часть приложения — удаляется после QA. */
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement as h } from 'react';
import { MemoryRouter } from 'react-router';
import { WeeklySchedule } from '../app/features/schedule/weekly-schedule';
import { addSchoolDays } from '../app/features/schedule/school-dates';

const periods = [
  { number: 1, start_at: '09:00', end_at: '09:45' },
  { number: 2, start_at: '09:55', end_at: '10:40' },
  { number: 3, start_at: '11:00', end_at: '11:45' },
  { number: 4, start_at: '11:55', end_at: '12:40' },
  { number: 5, start_at: '13:00', end_at: '13:45' },
  { number: 6, start_at: '13:55', end_at: '14:40' },
  { number: 7, start_at: '15:00', end_at: '15:45' },
];
const base = (n: number) => ({
  id: n,
  class_id: 7,
  subject_id: n,
  teacher_id: `00000000-0000-4000-8000-00000000000${n}`,
  status: 'planned' as const,
  version: 1,
  class_name: '7А',
  teacher_name: 'Иванов Иван Иванович',
});
const lesson = (
  n: number,
  subject: string,
  day: string,
  start: string,
  end: string,
  extra: Record<string, unknown> = {},
) => ({
  ...base(n),
  subject_name: subject,
  starts_at: `${day}T${start}:00Z`,
  ends_at: `${day}T${end}:00Z`,
  ...extra,
});
const monday = [
  lesson(1, 'Математика', '2026-11-30', '04:00', '04:45'),
  lesson(
    2,
    'Основы религиозных культур и светской этики в современной общеобразовательной школе',
    '2026-11-30',
    '10:00',
    '10:45',
  ),
];
const tuesday = [lesson(3, 'История древнего мира', '2026-12-01', '04:20', '05:05')];
const thursday = [lesson(4, 'Русский язык', '2026-12-03', '04:00', '04:45', { status: 'canceled' })];
const days = Array.from({ length: 6 }, (_, i) => ({
  date: addSchoolDays('2026-11-30', i),
  lessons: i === 0 ? monday : i === 1 ? tuesday : i === 3 ? thursday : [],
}));

const html = renderToStaticMarkup(
  h(MemoryRouter, null, h(WeeklySchedule, {
    weekStart: '2026-11-30',
    days,
    periods,
    onWeekChange: () => undefined,
    timezone: 'Asia/Yekaterinburg',
  })),
);
console.log(html);
