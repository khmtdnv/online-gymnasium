import { Link } from 'react-router';
import type { HomeworkListItem } from './api';
import { formatSchoolDay, schoolDay, schoolDatetime } from '../schedule/school-dates';
import { displayHomeworkDescription } from './display-description';

const WEEKDAYS = [
  'Воскресенье',
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
];

export function homeworkStatus(row: HomeworkListItem): string {
  if (row.latest_answer_status === 'graded') return `Проверено · оценка ${row.grade}`;
  if (row.latest_answer_status === 'submitted') return 'На проверке';
  if (row.latest_answer_status === 'returned') return 'Вернули — нужно исправить';
  return 'Нужно выполнить';
}

/** Группировка по школьному дню срока: «Четверг, 23 октября 2026 г.», просроченные — отдельно. */
export function HomeworkList({
  items,
  now = new Date(),
}: {
  items: HomeworkListItem[];
  now?: Date;
}) {
  const today = schoolDay(now);
  const groups = new Map<string, { label: string; today: boolean; rows: HomeworkListItem[] }>();
  for (const row of items) {
    const needsAction =
      row.latest_answer_status === null || row.latest_answer_status === 'returned';
    const overdue =
      needsAction && row.final_due_datetime && Date.parse(row.final_due_datetime) < now.getTime();
    const day = row.final_due_datetime ? schoolDay(new Date(row.final_due_datetime)) : null;
    const key = overdue ? 'overdue' : (day ?? 'unknown');
    const weekday = day ? WEEKDAYS[new Date(day + 'T12:00:00Z').getUTCDay()] : '';
    const label = overdue
      ? 'Просрочено — нужно выполнить'
      : day
        ? `${weekday}, ${formatSchoolDay(day, { year: 'numeric' })}`
        : 'Срок уточняется';
    const group = groups.get(key) ?? { label, today: day === today && !overdue, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  return (
    <div className="groups">
      {[...groups.entries()].map(([key, group]) => (
        <section key={key} className="group">
          <div className="g-date">
            <h2 className="label num">{group.label}</h2>
            {group.today && <span className="chip">Сегодня</span>}
          </div>
          {group.rows.map((row) => {
            const graded = row.latest_answer_status === 'graded';
            const urgent = group.today || key === 'overdue';
            return (
              <Link
                to={`/homework/${row.id}`}
                key={row.id}
                data-subject={row.subject_name}
                className={`hw${graded ? ' is-past' : ''}`}
              >
                <span className="hw-left">
                  <span className="hw-subject">{row.subject_name}</span>
                  <span className="hw-teacher">{row.teacher_name}</span>
                </span>
                <span className="hw-desc">
                  {displayHomeworkDescription(row.description)}
                  {!!row.files.length && (
                    <span className="hw-files num">
                      Файлов: {row.files.length}
                      {row.files.some((f) => f.upload_status === 'pending')
                        ? ' · не все загружены'
                        : ''}
                    </span>
                  )}
                </span>
                <span className="hw-side">
                  <span className={`hw-due num${urgent ? ' urgent' : ''}`}>
                    {row.final_due_datetime
                      ? `Сдать до ${schoolDatetime(row.final_due_datetime)}`
                      : 'Урок срока отменён — ожидайте уточнения'}
                  </span>
                  <span className="chip">{homeworkStatus(row)}</span>
                </span>
              </Link>
            );
          })}
        </section>
      ))}
    </div>
  );
}
