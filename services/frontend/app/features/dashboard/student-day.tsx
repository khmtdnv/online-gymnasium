import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { PenLine } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Link } from 'react-router';
import { useFeatures } from '../../lib/api/context';
import { displayHomeworkDescription } from '../homework/display-description';
import {
  addSchoolDays,
  formatSchoolDay,
  schoolDay,
  schoolDatetime,
  schoolTime,
  schoolWeek,
} from '../schedule/school-dates';
import { matchPeriod } from '../schedule/school-periods';

/** Русская плюрализация счётчиков дня: «5 занятий», «1 минута». */
export function pluralRu(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${count} ${few}`;
  return `${count} ${many}`;
}

/** «Понедельник, 23 ноября 2026 года» — заголовок дня с большой буквы. */
export function dayTitle(day: string): string {
  const text = formatSchoolDay(day, { weekday: 'long', year: 'numeric' }).replace(
    / г\.$/u,
    ' года',
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface DayLessonSlot {
  id: number;
  starts_at: string;
  ends_at: string;
  status: string;
}

/** Первый неотменённый урок дня, который ещё не закончился. */
export function nearestLesson<T extends DayLessonSlot>(
  lessons: T[],
  now = Date.now(),
): T | undefined {
  return [...lessons]
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .find((lesson) => lesson.status !== 'canceled' && Date.parse(lesson.ends_at) > now);
}

export function isLessonRunning(lesson: DayLessonSlot, now = Date.now()): boolean {
  return Date.parse(lesson.starts_at) <= now && now < Date.parse(lesson.ends_at);
}

/** Подпись периода фокус-урока: «Идёт сейчас» / «Начнётся через N минут». */
export function lessonCountdown(lesson: DayLessonSlot, now = Date.now()): string {
  if (isLessonRunning(lesson, now)) return 'Идёт сейчас';
  const minutes = Math.ceil((Date.parse(lesson.starts_at) - now) / 60000);
  if (minutes > 59) return `Начало в ${schoolTime(lesson.starts_at)}`;
  if (minutes <= 0) return 'Начинается';
  return `Начнётся через ${pluralRu(minutes, 'минуту', 'минуты', 'минут')}`;
}

/** «Сегодня, 08:45» / «22 нояб, 21:10» по школьному времени. */
export function shortSchoolStamp(instant: string): string {
  const day = schoolDay(new Date(instant));
  const time = schoolTime(instant);
  if (day === schoolDay()) return `Сегодня, ${time}`;
  return `${formatSchoolDay(day, { month: 'short' }).replace(/\./g, '')}, ${time}`;
}

/** Сумма счёта: копейки Billing → «9 000,00 ₽». */
export function rubles(kopecks: number): string {
  return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' }).format(
    kopecks / 100,
  );
}

/** Учебный период счёта теми же подписями, что и на странице оплаты. */
export function studyPeriodLabel(month: string, period: 'month' | 'quarter'): string {
  const monthName = new Date(`${month}T12:00:00Z`).toLocaleDateString('ru-RU', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  if (period !== 'quarter') return `Месяц: ${monthName}`;
  const year = month.slice(0, 4);
  const names: Record<string, string> = {
    '09': `1-я четверть · сентябрь — октябрь ${year}`,
    '11': `2-я четверть · ноябрь — декабрь ${year}`,
    '01': `3-я четверть · январь — март ${year}`,
    '04': `4-я четверть · апрель — май ${year}`,
  };
  return names[month.slice(5, 7)] ?? `Четверть · ${monthName}`;
}

export function StudentDay() {
  const { schedule, homework, billing } = useFeatures();
  const [now, setNow] = useState(() => Date.now());
  const [retryingLessons, setRetryingLessons] = useState(false);
  const [retryingTasks, setRetryingTasks] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const nowDate = new Date(now);
  const today = schoolDay(nowDate);
  const week = schoolWeek(today);
  const lessons = useQuery({
    queryKey: ['my-schedule', week],
    queryFn: ({ signal }) => schedule.getMySchedule(week, signal),
  });
  const tasks = useQuery({
    queryKey: ['student-day-homework', today],
    queryFn: ({ signal }) =>
      homework.listMyHomework(today, addSchoolDays(today, 30), 'needs_action', 0, signal),
  });
  const retryLessons = async () => {
    setRetryingLessons(true);
    try {
      await lessons.refetch();
    } finally {
      setRetryingLessons(false);
    }
  };
  const retryTasks = async () => {
    setRetryingTasks(true);
    try {
      await tasks.refetch();
    } finally {
      setRetryingTasks(false);
    }
  };
  const todayLessons = lessons.data?.days.find((day) => day.date === today)?.lessons ?? [];
  const periods = lessons.data?.periods ?? [];
  const focus = nearestLesson(todayLessons);
  const focusTask = focus ? tasks.data?.items.find((task) => task.due_lesson_id === focus.id) : undefined;

  // Оплата: карточка появляется только при реальном неоплаченном счёте.
  const students = useQuery({
    queryKey: ['day-billing-students'],
    queryFn: ({ signal }) => billing.students(signal),
  });
  const payerId = students.data?.[0]?.id ?? '';
  const orders = useQuery({
    queryKey: ['day-billing-orders', payerId],
    enabled: payerId !== '',
    queryFn: ({ signal }) => billing.orders(payerId, 0, signal),
  });
  const unpaidOrder = orders.data?.find((order) => order.status === 'unpaid');

  const lessonNumber = (lesson: { starts_at: string; ends_at: string }) =>
    matchPeriod(lesson.starts_at, lesson.ends_at, periods)?.number;
  const taskFor = (lessonId: number) =>
    tasks.data?.items.find((task) => task.due_lesson_id === lessonId);

  // Обновляем состояние уроков по таймеру, пока экран остаётся открытым.
  const focusRunning = focus ? isLessonRunning(focus, now) : false;
  const next = [...todayLessons]
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .find(
      (lesson) => lesson.status !== 'canceled' && Date.parse(lesson.starts_at) > now,
    );
  const canceledCount = todayLessons.filter((lesson) => lesson.status === 'canceled').length;
  const hwLessons = todayLessons.filter((lesson) => taskFor(lesson.id));
  const dayNote = [
    pluralRu(todayLessons.length, 'запись', 'записи', 'записей'),
    canceledCount ? pluralRu(canceledCount, 'отмена', 'отмены', 'отмен') : '',
    hwLessons.length === 1 && lessonNumber(hwLessons[0])
      ? `домашнее задание к уроку ${lessonNumber(hwLessons[0])}`
      : hwLessons.length > 0
        ? pluralRu(hwLessons.length, 'домашнее задание', 'домашних задания', 'домашних заданий')
        : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <header className="head" aria-label="Сегодня">
        <h1 className="sr-only">Сегодня</h1>
        <div className="clock">
          <b className="num">{schoolTime(nowDate.toISOString())}</b>
          <div className="clock-info">
            {(focusRunning || next) && (
              <>
                <span className="label">Сейчас</span>
                <strong>
                  {focusRunning && focus ? (
                    <>
                      {focus.subject_name}{' '}
                      <span className="hl">— до {schoolTime(focus.ends_at)}</span>
                    </>
                  ) : (
                    next && (
                      <>
                        Дальше: {next.subject_name} · {schoolTime(next.starts_at)}
                      </>
                    )
                  )}
                </strong>
              </>
            )}
            <small className="num">{dayTitle(today)} · UTC+5 (Екатеринбург)</small>
          </div>
        </div>
        {next && (
          <div className="head-side">
            <span className="label">Ближайший урок</span>
            <strong className="num">
              {next.subject_name} · {schoolTime(next.starts_at)}
            </strong>
          </div>
        )}
      </header>

      {focus && (
        <section className="focus" aria-label="Ближайший урок">
          <div className="focus-time">
            <b>{schoolTime(focus.starts_at)}</b>
            <span>
              — {schoolTime(focus.ends_at)}
              {lessonNumber(focus) ? ` · урок ${lessonNumber(focus)}` : ''}
            </span>
          </div>
          <div className="focus-body">
            <div className="focus-top">
              <span className="label">Ближайший урок</span>
              <span className="note num">{lessonCountdown(focus, now)}</span>
            </div>
            <div className="focus-subject">{focus.subject_name}</div>
            <div className="focus-meta">
              {focus.teacher_name && (
                <span>
                  Преподаватель <b>{focus.teacher_name}</b>
                </span>
              )}
              {focus.class_name && (
                <span>
                  Класс <b>{focus.class_name}</b>
                </span>
              )}
            </div>
            {focusTask && (
              <div className="focus-hw">
                <span className="label">Подготовить</span>
                <span className="txt">
                  <u>{displayHomeworkDescription(focusTask.description)}</u>
                  <small>
                    {focusTask.final_due_datetime
                      ? ` · Сдать до ${schoolDatetime(focusTask.final_due_datetime)}`
                      : ' · Срок уточняется'}
                  </small>
                </span>
                <Link className="link-acc" to={`/homework/${focusTask.id}`}>
                  Сдать работу →
                </Link>
              </div>
            )}
            <div className="focus-actions">
              <Link className="button button-primary" to={`/lessons/${focus.id}`}>
                Открыть урок
              </Link>
              <Link className="button button-secondary" to={`/pen/lessons/${focus.id}`}>
                <PenLine size={16} aria-hidden="true" />
                Умная ручка
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="day-grid">
        <section aria-label="Уроки сегодня">
          {lessons.isPending && !retryingLessons && (
            <div className="sec">
              <span className="label">Уроки сегодня</span>
              <p role="status">Загружаем расписание…</p>
            </div>
          )}
          {(lessons.isError || retryingLessons) && (
            <div className="sec">
              <span className="label">Уроки сегодня</span>
              <p role={retryingLessons ? 'status' : 'alert'} aria-busy={retryingLessons}>
                {retryingLessons
                  ? 'Повторяем загрузку расписания…'
                  : 'Не удалось загрузить расписание.'}{' '}
                <Link to="/schedule">Открыть расписание</Link>{' '}
                <Button
                  variant="secondary"
                  onClick={() => void retryLessons()}
                  disabled={retryingLessons}
                >
                  {retryingLessons ? 'Повторяем…' : 'Повторить'}
                </Button>
              </p>
            </div>
          )}
          {lessons.data && !lessons.data.has_class && (
            <div className="sec">
              <span className="label">Уроки сегодня</span>
              <p>Вы пока не зачислены в класс. Обратитесь к сотруднику школы.</p>
            </div>
          )}
          {lessons.data?.has_class && !todayLessons.length && (
            <div className="empty-day">
              <span className="label">Уроки сегодня</span>
              <p className="empty-msg">На сегодня уроков нет</p>
              <p className="empty-sub">Посмотрите расписание на другие дни.</p>
              <Link className="link-acc" to="/schedule">
                Открыть расписание →
              </Link>
            </div>
          )}
          {lessons.data?.has_class && todayLessons.length > 0 && (
            <>
              <table className="grid schedule">
                <thead>
                  <tr>
                    <th className="label">№</th>
                    <th className="label">Время</th>
                    <th className="label">Предмет</th>
                    <th className="label">Преподаватель</th>
                    <th className="label sched-col-hw">К уроку</th>
                    <th className="label">Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {todayLessons.map((lesson, index) => {
                    const number = lessonNumber(lesson);
                    const task = taskFor(lesson.id);
                    const canceled = lesson.status === 'canceled';
                    const past = Date.parse(lesson.ends_at) <= now;
                    const running = !canceled && isLessonRunning(lesson, now);
                    return (
                      <tr
                        key={lesson.id}
                        className={[
                          past ? 'is-past' : '',
                          canceled ? 'is-canceled' : '',
                          focus && lesson.id === focus.id ? 'is-focus' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <td className="pnum num">{String(number ?? index + 1).padStart(2, '0')}</td>
                        <td className="time num">
                          {schoolTime(lesson.starts_at)}–{schoolTime(lesson.ends_at)}
                        </td>
                        <td className="subject">
                          {canceled ? (
                            lesson.subject_name
                          ) : (
                            <Link to={`/lessons/${lesson.id}`}>{lesson.subject_name}</Link>
                          )}
                        </td>
                        <td className="teacher">{lesson.teacher_name}</td>
                        <td className="hw-cell sched-col-hw">
                          {task ? (
                            <>
                              <u>{displayHomeworkDescription(task.description)}</u>
                              {task.final_due_datetime
                                ? ` · до ${schoolTime(task.final_due_datetime)}`
                                : ''}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          {canceled ? (
                            <span className="chip">Отменён</span>
                          ) : running ? (
                            <span className="chip live">Сейчас</span>
                          ) : (
                            <Link className="open" to={`/lessons/${lesson.id}`}>
                              {focus && lesson.id === focus.id ? 'К уроку →' : 'Открыть →'}
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="day-note num">{dayNote}</p>
            </>
          )}
        </section>

        <div className="day-sidecol">
          {unpaidOrder && (
            <section className="focus day-billing" aria-label="Учебный доступ">
              <div className="focus-body">
                <div className="focus-top">
                  <span className="label">Учебный доступ</span>
                  <span className="chip">Счёт выставлен</span>
                </div>
                <strong className="day-billing-amount num">
                  {rubles(unpaidOrder.amount_kopecks)}
                </strong>
                <p className="day-billing-period">
                  {studyPeriodLabel(unpaidOrder.study_month, unpaidOrder.period_type)}
                </p>
                <div className="focus-actions">
                  {unpaidOrder.payment?.status === 'pending' &&
                  unpaidOrder.payment.confirmation_url ? (
                    <a
                      className="button button-primary"
                      href={unpaidOrder.payment.confirmation_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Продолжить оплату в ЮKassa
                    </a>
                  ) : (
                    <Link className="button button-primary" to="/billing">
                      Перейти к оплате
                    </Link>
                  )}
                </div>
                <Link className="link-acc" to="/billing">
                  История платежей →
                </Link>
              </div>
            </section>
          )}

          <aside className="deadlines" aria-label="Ближайшие дедлайны">
            <h2>Ближайшие дедлайны</h2>
            <p className="sub">По несданным заданиям</p>
            {tasks.isPending && !retryingTasks && <p role="status">Загружаем задания…</p>}
            {(tasks.isError || retryingTasks) && (
              <p role={retryingTasks ? 'status' : 'alert'} aria-busy={retryingTasks}>
                {retryingTasks ? 'Повторяем загрузку заданий…' : 'Не удалось загрузить задания.'}{' '}
                <Button
                  variant="secondary"
                  onClick={() => void retryTasks()}
                  disabled={retryingTasks}
                >
                  {retryingTasks ? 'Повторяем…' : 'Повторить'}
                </Button>
              </p>
            )}
            {tasks.data && !tasks.data.items.length && (
              <p>На ближайшие 30 дней заданий нет.</p>
            )}
            {tasks.data?.items.slice(0, 3).map((task) => {
              const urgent =
                !!task.final_due_datetime &&
                schoolDay(new Date(task.final_due_datetime)) === today;
              return (
                <Link className="deadline" key={task.id} to={`/homework/${task.id}`}>
                  <span className={`d-eyebrow num${urgent ? ' urgent' : ''}`}>
                    {task.final_due_datetime
                      ? `Сдать до ${schoolDatetime(task.final_due_datetime)}`
                      : 'Срок уточняется'}
                  </span>
                  <span className="d-subject">{task.subject_name}</span>
                  <span className="d-desc">{displayHomeworkDescription(task.description)}</span>
                  <span className="d-when">
                    {task.latest_answer_status === 'returned'
                      ? 'Возвращено — нужно доработать'
                      : 'Ожидает сдачи'}
                  </span>
                </Link>
              );
            })}
            <Link className="link-acc" to="/homework">
              Все задания →
            </Link>
          </aside>
        </div>
      </div>
    </>
  );
}
