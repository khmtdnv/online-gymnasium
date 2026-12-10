import { Fragment, useState } from 'react';
import type { ScheduleDay } from './my-schedule-api';
import { LessonCard } from './lesson-card';
import type { SchoolPeriod } from './school-periods';
import { splitByPeriods } from './school-periods';
import { addSchoolDays, formatSchoolDay, schoolDay, schoolWeek } from './school-dates';

export function WeeklySchedule({
  weekStart,
  initialDay,
  days,
  periods,
  onWeekChange,
  timezone,
  loading = false,
  failed = false,
}: {
  weekStart: string;
  initialDay?: string;
  days: ScheduleDay[];
  periods: SchoolPeriod[];
  onWeekChange: (day: string) => void;
  timezone: string;
  loading?: boolean;
  failed?: boolean;
}) {
  const today = schoolDay();
  const initial = days.some((day) => day.date === today) ? today : weekStart;
  const [selected, setSelected] = useState(initialDay ?? initial);
  const selectedDay = days.some((day) => day.date === selected) ? selected : initial;
  return (
    <section className="weekly-schedule" aria-label="Расписание на неделю" aria-busy={loading}>
      {/* Переключатель недель: ‹ 30.11 — 05.12 › и возврат к текущей. */}
      <div className="week-switch num">
        <button
          type="button"
          className="week-switch-arrow"
          aria-label="Предыдущая неделя"
          onClick={() => onWeekChange(addSchoolDays(weekStart, -7))}
        >
          ‹
        </button>
        <span>
          {shortWeekDay(weekStart)} — {shortWeekDay(addSchoolDays(weekStart, 5))}
        </span>
        <button
          type="button"
          className="week-switch-arrow"
          aria-label="Следующая неделя"
          onClick={() => onWeekChange(addSchoolDays(weekStart, 7))}
        >
          ›
        </button>
        <button
          type="button"
          className="week-switch-today"
          onClick={() => onWeekChange(schoolWeek(today))}
        >
          Сегодня
        </button>
      </div>
      <p className="week-note num">Время школы · {timezone} (UTC+5)</p>

      {/* Мобильный вариант: выбор дня и вертикальный список. */}
      <div className="week-day-tabs" role="tablist" aria-label="Дни недели">
        {days.map((day, index) => (
          <button
            type="button"
            key={day.date}
            role="tab"
            aria-selected={selectedDay === day.date}
            aria-controls={`calendar-${day.date}`}
            tabIndex={selectedDay === day.date ? 0 : -1}
            data-day={day.date}
            onClick={() => setSelected(day.date)}
            onKeyDown={(event) => {
              let next: number | undefined;
              if (event.key === 'ArrowRight') next = (index + 1) % days.length;
              if (event.key === 'ArrowLeft') next = (index + days.length - 1) % days.length;
              if (event.key === 'Home') next = 0;
              if (event.key === 'End') next = days.length - 1;
              if (next === undefined) return;
              event.preventDefault();
              setSelected(days[next].date);
              event.currentTarget.parentElement
                ?.querySelector<HTMLButtonElement>(`[data-day="${days[next].date}"]`)
                ?.focus();
            }}
          >
            <span>
              {formatSchoolDay(day.date, { weekday: 'short', month: undefined, day: undefined })}
            </span>
            <strong>{Number(day.date.slice(-2))}</strong>
          </button>
        ))}
      </div>

      {!loading && !failed && (
        <>
          {/* Недельная сетка: строки — дни, столбцы — периоды.
              Ориентация зафиксирована контрактами тестов (week-sheet-row = день);
              первый столбец — день урока. */}
          <div className="week-scroll">
            <table className="grid week week-sheet">
              <thead className="week-sheet-head">
                <tr>
                  <th className="label">День / время</th>
                  {periods.map((period) => (
                    <th className="num week-sheet-hour" key={period.number}>
                      <b className="num">{period.number}</b>
                      <span className="num">
                        {period.start_at}–{period.end_at}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((day) => {
                  const { byPeriod, offGrid } = splitByPeriods(day.lessons, periods);
                  return (
                    <Fragment key={day.date}>
                      <tr
                        className={`week-sheet-row${day.date === today ? ' is-today' : ''}`}
                        data-selected={initialDay === day.date || undefined}
                      >
                        <td className="period week-sheet-day">
                          <strong>
                            {formatSchoolDay(day.date, {
                              weekday: 'long',
                              month: undefined,
                              day: undefined,
                            })}
                          </strong>
                          <span className="num">
                            {formatSchoolDay(day.date, { month: '2-digit' })}
                          </span>
                          <span className="week-sheet-count num">
                            {day.lessons.length
                              ? `${day.lessons.length} ${plural(day.lessons.length)}`
                              : 'Уроков нет'}
                          </span>
                          {day.date === today && <span className="week-today-label">Сегодня</span>}
                        </td>
                        {periods.map((period) => {
                          const lessons = byPeriod.get(period.number) ?? [];
                          return lessons.length > 0 ? (
                            <td key={period.number} className="week-sheet-cell">
                              {lessons.map((lesson) => (
                                <LessonCard key={lesson.id} lesson={lesson} compact />
                              ))}
                            </td>
                          ) : (
                            <td key={period.number} className="week-sheet-cell is-empty">
                              —
                            </td>
                          );
                        })}
                      </tr>
                      {offGrid.length > 0 && (
                        <tr className="week-sheet-row week-sheet-row--offgrid">
                          <td className="period week-sheet-day week-sheet-offgrid-label">
                            <strong>Вне сетки</strong>
                            <span>время сохранено</span>
                          </td>
                          <td colSpan={periods.length || 1}>
                            <div className="week-sheet-offgrid">
                              {offGrid.map((lesson) => (
                                <LessonCard key={lesson.id} lesson={lesson} compact offGrid />
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Мобильный список выбранного дня по тем же периодам. */}
          <div className="week-mobile-day">
            {days
              .filter((day) => day.date === selectedDay)
              .map((day) => {
                const { byPeriod, offGrid } = splitByPeriods(day.lessons, periods);
                return (
                  <section
                    id={`calendar-${day.date}`}
                    key={day.date}
                    className={`week-day${day.date === today ? ' is-today' : ''}`}
                    aria-labelledby={`heading-${day.date}`}
                  >
                    <header>
                      <h2 id={`heading-${day.date}`}>
                        {formatSchoolDay(day.date, {
                          weekday: 'long',
                          month: undefined,
                          day: undefined,
                        })}
                      </h2>
                      <span className="num">{formatSchoolDay(day.date, { month: '2-digit' })}</span>
                      {day.date === today && <span className="week-today-label">Сегодня</span>}
                    </header>
                    <div className="day-lessons">
                      {periods.map((period) =>
                        (byPeriod.get(period.number) ?? []).map((lesson) => (
                          <LessonCard key={lesson.id} lesson={lesson} />
                        )),
                      )}
                      {!day.lessons.length && <p className="empty-school-day">Уроков нет</p>}
                    </div>
                    {offGrid.length > 0 && (
                      <div className="day-lessons day-lessons--offgrid">
                        <h3 className="label">Вне сетки</h3>
                        {offGrid.map((lesson) => (
                          <LessonCard key={lesson.id} lesson={lesson} offGrid />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
          </div>

          {/* Легенда сетки: под таблицей на столе, под днём на
              телефоне (мобильный блок на столе скрыт). */}
          <p className="week-legend num">
            <span>
              <i aria-hidden="true">·</i>подсвечено — «сегодня»
            </span>
            <span>
              <i aria-hidden="true">·</i>«Сейчас» — урок идёт
            </span>
            <span>зачёркнуто — урок отменён</span>
            <span>«—» — урока нет</span>
          </p>
        </>
      )}
    </section>
  );
}

/** Короткая подпись даты недели: 30.11. */
function shortWeekDay(day: string) {
  return `${day.slice(8, 10)}.${day.slice(5, 7)}`;
}

function plural(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'урок';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'урока';
  return 'уроков';
}
