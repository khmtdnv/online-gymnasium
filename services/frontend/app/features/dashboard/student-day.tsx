import { useQuery } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ArrowRight,
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CodeXml,
  PenLine,
  Radical,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useSession } from '../auth/session-context';
import { StudentMiniCalendar } from './student-mini-calendar';
import './student-home.css';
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

interface PersonalGoal {
  id: string;
  title: string;
  done: boolean;
}
const goalLimit = 12;
function readGoals(key: string): PersonalGoal[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(stored)) return [];
    return stored
      .filter(
        (g): g is PersonalGoal =>
          g &&
          typeof g.id === 'string' &&
          typeof g.title === 'string' &&
          g.title.length > 0 &&
          g.title.length <= 70 &&
          typeof g.done === 'boolean',
      )
      .slice(0, goalLimit);
  } catch {
    return [];
  }
}
function Goals({ account }: { account: string }) {
  const key = `og-student-goals.v2.${account}`;
  const [goals, setGoals] = useState(() => readGoals(key));
  const [title, setTitle] = useState('');
  const [saveError, setSaveError] = useState(false);
  const done = goals.filter((g) => g.done).length;
  function update(rows: PersonalGoal[]) {
    setGoals(rows);
    try {
      localStorage.setItem(key, JSON.stringify(rows));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }
  function list(rows: PersonalGoal[]) {
    return rows.map((g) => (
      <label key={g.id} className="og-st-goal">
        <input
          type="checkbox"
          checked={g.done}
          onChange={() =>
            update(goals.map((row) => (row.id === g.id ? { ...row, done: !row.done } : row)))
          }
        />
        <span>{g.title}</span>
      </label>
    ));
  }
  return (
    <Dialog.Root>
      <section className="og-st-goals" aria-label="Прогресс личных целей">
        <div className="og-st-goal-meter">
          <svg viewBox="0 0 84 84" aria-hidden="true">
            <circle cx="42" cy="42" r="34" fill="none" stroke="#e1d5f9" strokeWidth="9" />
            <circle
              cx="42"
              cy="42"
              r="34"
              fill="none"
              stroke="#7943eb"
              strokeWidth="9"
              pathLength="100"
              strokeDasharray={`${goals.length ? (done / goals.length) * 100 : 0} 100`}
              transform="rotate(-90 42 42)"
            />
          </svg>
          <b>
            {done}/{goals.length}
          </b>
        </div>
        <div>
          <Dialog.Trigger className="og-st-goals-trigger" type="button">
            <Sparkles size={16} aria-hidden="true" /> Мои цели{' '}
            <ChevronRight size={17} aria-hidden="true" />
          </Dialog.Trigger>
          {goals.length ? list(goals.slice(0, 3)) : <p>Добавьте свою первую учебную цель.</p>}
          {saveError && <p role="status">Браузер не сохранил изменения.</p>}
        </div>
      </section>
      <Dialog.Portal>
        <Dialog.Overlay className="og-st-overlay" />
        <Dialog.Content className="og-st-theme og-st-dialog">
          <Dialog.Title>Мои цели</Dialog.Title>
          <Dialog.Description>
            Цели хранятся только в этом браузере и не меняют оценки или задания.
          </Dialog.Description>
          <Dialog.Close className="og-st-edge og-st-close" type="button" aria-label="Закрыть">
            <X size={21} aria-hidden="true" />
          </Dialog.Close>
          <ul className="og-st-goal-list">
            {goals.map((g) => (
              <li key={g.id}>
                {list([g])}
                <button
                  className="og-st-edge"
                  type="button"
                  aria-label={`Удалить цель «${g.title}»`}
                  onClick={() => update(goals.filter((row) => row.id !== g.id))}
                >
                  <X size={17} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {saveError && <p role="status">Браузер не сохранил изменения.</p>}
          {goals.length < goalLimit ? (
            <form
              className="og-st-goal-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!title.trim()) return;
                update([...goals, { id: crypto.randomUUID(), title: title.trim(), done: false }]);
                setTitle('');
              }}
            >
              <label>
                Новая цель
                <input
                  required
                  maxLength={70}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </label>
              <button type="submit" className="og-st-action">
                Добавить цель
              </button>
            </form>
          ) : (
            <p>Можно хранить до {goalLimit} целей.</p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Panel({ title, to, children }: { title: string; to: string; children: ReactNode }) {
  return (
    <section className="og-st-panel" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <Link to={to} aria-label={`Открыть: ${title}`}>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </header>
      {children}
    </section>
  );
}

function Retry({ busy, message, action }: { busy: boolean; message: string; action: () => void }) {
  return (
    <div role={busy ? 'status' : 'alert'} aria-busy={busy}>
      <p>{message}</p>
      <button className="og-st-action" type="button" disabled={busy} onClick={action}>
        {busy ? 'Повторяем…' : 'Повторить'}
      </button>
    </div>
  );
}

function SubjectIcon({ name, size = 25 }: { name: string; size?: number }) {
  const Icon = /матема|алгеб|геометр|физик/i.test(name)
    ? Radical
    : /информа/i.test(name)
      ? CodeXml
      : BookOpen;
  return <Icon size={size} aria-hidden="true" />;
}

export function StudentDay() {
  const { schedule, homework, billing, diary, notifications } = useFeatures();
  const { state } = useSession();
  const user = state.status === 'authenticated' ? state.user : null;
  const [now, setNow] = useState(Date.now);
  const [retryingLessons, setRetryingLessons] = useState(false);
  const [retryingTasks, setRetryingTasks] = useState(false);
  const [ribbon, setRibbon] = useState<HTMLDivElement | null>(null);
  const [ribbonEdges, setRibbonEdges] = useState({ before: false, after: false });
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const today = schoolDay(new Date(now));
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
  const grades = useQuery({
    queryKey: ['diary', undefined, undefined],
    queryFn: ({ signal }) => diary.getDiaryWeek(undefined, undefined, signal),
    retry: false,
  });
  const notices = useQuery({
    queryKey: ['notifications', 0],
    queryFn: ({ signal }) => notifications.list(0, signal),
    retry: false,
  });
  const students = useQuery({
    queryKey: ['day-billing-students'],
    queryFn: ({ signal }) => billing.students(signal),
  });
  const payerId = students.data?.[0]?.id ?? '';
  const orders = useQuery({
    queryKey: ['day-billing-orders', payerId],
    enabled: !!payerId,
    queryFn: ({ signal }) => billing.orders(payerId, 0, signal),
  });
  const todayLessons = lessons.data?.days.find((day) => day.date === today)?.lessons ?? [];
  const updateRibbon = useCallback(() => {
    if (!ribbon) return;
    const before = ribbon.scrollLeft > 2;
    const after = ribbon.scrollLeft + ribbon.clientWidth + 2 < ribbon.scrollWidth;
    setRibbonEdges((current) =>
      current.before === before && current.after === after ? current : { before, after },
    );
  }, [ribbon]);
  useEffect(() => {
    if (!ribbon) return;
    const observer = new ResizeObserver(updateRibbon);
    observer.observe(ribbon);
    updateRibbon();
    return () => observer.disconnect();
  }, [ribbon, todayLessons.length, updateRibbon]);
  const className = lessons.data?.days.find((day) => day.lessons.length)?.lessons[0]?.class_name;
  const focus = nearestLesson(todayLessons, now);
  const running = !!focus && isLessonRunning(focus, now);
  const unread = (notices.data ?? []).filter((n) => n.read_at === null).slice(0, 2);
  const invoice = orders.data?.find((o) => o.status === 'unpaid');
  const averages = grades.data?.summary.subject_averages ?? [];
  const gradeCount = averages.reduce((n, s) => n + s.grade_count, 0);
  const average = gradeCount
    ? averages.reduce((n, s) => n + s.grade_count * s.average, 0) / gradeCount
    : null;
  const marks = new Set(lessons.data?.days.filter((d) => d.lessons.length > 0).map((d) => d.date));
  for (const task of tasks.data?.items ?? [])
    if (task.final_due_datetime) marks.add(schoolDay(new Date(task.final_due_datetime)));
  const hour = Number(schoolTime(new Date(now).toISOString()).split(':')[0]);
  const greeting =
    hour < 5
      ? 'Доброй ночи'
      : hour < 12
        ? 'Доброе утро'
        : hour < 18
          ? 'Добрый день'
          : 'Добрый вечер';
  function shift(direction: number) {
    ribbon?.scrollBy({
      left: direction * 260,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  return (
    <div className="og-st-home">
      <section className="og-st-opening" aria-label="Начало учебного дня">
        <img className="og-st-window" src="/v2/study-window.webp" alt="" decoding="async" />
        <div className="og-st-greeting">
          <p className="og-st-pill">Ученик{className ? ` · ${className}` : ''}</p>
          <h1>
            {greeting}
            {user?.first_name ? (
              <>
                ,<br />
                {user.first_name}
              </>
            ) : (
              ''
            )}
          </h1>
          <p>Здесь уроки на сегодня, задания и оценки.</p>
        </div>
        {user && <Goals key={user.id} account={user.id} />}
      </section>
      <section className="og-st-today" aria-labelledby="og-st-today-title">
        <header>
          <h2 id="og-st-today-title">Сегодня</h2>
          <p>{dayTitle(today)}</p>
        </header>
        <div className="og-st-lesson-lane">
          {focus && (
            <div className="og-st-lesson-now">
              <span>{lessonCountdown(focus, now)}</span>
              {running && (
                <span>
                  {focus.subject_name} — до {schoolTime(focus.ends_at)}
                </span>
              )}
              <Link to={`/lessons/${focus.id}`}>Открыть урок</Link>
              <Link to={`/pen/lessons/${focus.id}`}>
                <PenLine size={16} aria-hidden="true" /> Умная ручка
              </Link>
            </div>
          )}
          {lessons.isPending && !retryingLessons && <p role="status">Загружаем расписание…</p>}
          {(lessons.isError || retryingLessons) && (
            <Retry
              busy={retryingLessons}
              message="Не удалось загрузить расписание."
              action={() => {
                setRetryingLessons(true);
                void lessons.refetch().finally(() => setRetryingLessons(false));
              }}
            />
          )}
          {lessons.data && !lessons.data.has_class && (
            <p>Вы пока не зачислены в класс. Обратитесь к сотруднику школы.</p>
          )}
          {lessons.data?.has_class && !todayLessons.length && <p>На сегодня уроков нет</p>}
          {todayLessons.length > 0 && (
            <div
              className="og-st-ribbon"
              ref={setRibbon}
              onScroll={updateRibbon}
              tabIndex={0}
              role="region"
              aria-label="Уроки сегодня"
            >
              {todayLessons.map((lesson) => (
                <Link
                  className="og-st-ribbon-card"
                  key={lesson.id}
                  to={`/lessons/${lesson.id}`}
                  data-current={lesson.id === focus?.id}
                >
                  <span>
                    {schoolTime(lesson.starts_at)}–{schoolTime(lesson.ends_at)}
                  </span>
                  <b>{lesson.subject_name}</b>
                  {lesson.status === 'canceled' && <small>Отменён</small>}
                  <span className="og-st-subject-art">
                    <SubjectIcon name={lesson.subject_name} size={38} />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="og-st-ribbon-tools">
          {(ribbonEdges.before || ribbonEdges.after) && (
            <>
              <button
                type="button"
                className="og-st-edge"
                disabled={!ribbonEdges.before}
                onClick={() => shift(-1)}
                aria-label="Предыдущие уроки"
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="og-st-edge"
                disabled={!ribbonEdges.after}
                onClick={() => shift(1)}
                aria-label="Следующие уроки"
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </>
          )}
          <Link to="/schedule" className="og-st-action">
            Расписание
          </Link>
        </div>
      </section>
      <svg
        className="og-st-horizon"
        viewBox="0 0 1440 60"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="og-st-wave">
            <stop stopColor="#b1acff" stopOpacity=".6" />
            <stop offset=".52" stopColor="#e5cfff" stopOpacity=".21" />
            <stop offset="1" stopColor="#a98bf1" stopOpacity=".55" />
          </linearGradient>
        </defs>
        <path
          d="M0 24C190 -21 291 68 440 48 652 18 741 4 931 24c230 25 314 22 509-18v54H0Z"
          fill="url(#og-st-wave)"
          stroke="#b79ce3"
          strokeOpacity=".5"
        />
      </svg>
      <div className="og-st-daily-grid">
        <Panel title="Домашние задания" to="/homework">
          {tasks.isPending && !retryingTasks && <p role="status">Загружаем задания…</p>}
          {(tasks.isError || retryingTasks) && (
            <Retry
              busy={retryingTasks}
              message="Не удалось загрузить задания."
              action={() => {
                setRetryingTasks(true);
                void tasks.refetch().finally(() => setRetryingTasks(false));
              }}
            />
          )}
          {tasks.data && !tasks.data.items.length && <p>На ближайшие 30 дней заданий нет.</p>}
          {tasks.data?.items.slice(0, 3).map((task) => (
            <Link className="og-st-data-row" to={`/homework/${task.id}`} key={task.id}>
              <span className="og-st-row-icon">
                <SubjectIcon name={task.subject_name} size={20} />
              </span>
              <span>
                <b>{task.subject_name}</b>
                <small>{displayHomeworkDescription(task.description)}</small>
                <small>
                  {task.final_due_datetime
                    ? `До ${schoolDatetime(task.final_due_datetime)}`
                    : 'Срок уточняется'}
                  {task.latest_answer_status === 'returned' ? ' · на доработку' : ''}
                </small>
              </span>
            </Link>
          ))}
        </Panel>
        <Panel title="Мой прогресс" to="/diary?view=progress">
          <svg className="og-st-summit" viewBox="0 0 170 82" aria-hidden="true">
            <path d="M6 80 38 57 53 62 89 18l21 32 13-9 40 39Z" fill="#d3befb" />
            <path d="M6 80 51 71 89 18 80 64l19 16Z" fill="#9d78ea" />
            <path d="m99 80 11-30 13-9 40 39Z" fill="#b899ef" />
            <path d="M89 19V5l23 5-23 6" fill="#7437d8" stroke="#7437d8" strokeWidth="2" />
          </svg>
          {grades.isPending ? (
            <p role="status">Загружаем оценки…</p>
          ) : grades.isError ? (
            <p>Оценки недоступны. Откройте дневник.</p>
          ) : average !== null ? (
            <div className="og-st-score">
              <span>Средний балл за {grades.data?.summary.quarter}-ю четверть</span>
              <strong>
                {new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(average)}
              </strong>
              <small>
                {gradeCount} {pluralRu(gradeCount, 'оценка', 'оценки', 'оценок')}
              </small>
            </div>
          ) : (
            <p>Оценок за четверть пока нет.</p>
          )}
        </Panel>
        <Panel title="Важное" to="/notifications">
          {notices.isPending && <p role="status">Загружаем уведомления…</p>}
          {notices.isError && <p>Не удалось загрузить уведомления.</p>}
          {notices.data && !unread.length && <p>Новых уведомлений нет.</p>}
          {unread.map((n) => (
            <Link className="og-st-data-row" to="/notifications" key={n.id}>
              <span className="og-st-row-icon">
                <Bell size={18} aria-hidden="true" />
              </span>
              <span>
                <b>{n.title}</b>
                <small>{shortSchoolStamp(n.created_at)}</small>
              </span>
            </Link>
          ))}
          {invoice && (
            <Link className="og-st-data-row" to="/billing">
              <span className="og-st-row-icon">
                <Clock3 size={19} aria-hidden="true" />
              </span>
              <span>
                <b>Перейти к оплате</b>
                <small>{studyPeriodLabel(invoice.study_month, invoice.period_type)}</small>
                <small>{rubles(invoice.amount_kopecks)}</small>
              </span>
            </Link>
          )}
        </Panel>
        <StudentMiniCalendar today={today} marks={marks} />
      </div>
    </div>
  );
}
