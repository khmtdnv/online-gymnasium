import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { PenLine } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/button';
import { useSession } from '../auth/session-context';
import { useFeatures } from '../../lib/api/context';
import { displayHomeworkDescription } from '../homework/display-description';
import { schoolDay, schoolTime, schoolWeek } from '../schedule/school-dates';
import { matchPeriod } from '../schedule/school-periods';
import {
  dayTitle,
  isLessonRunning,
  nearestLesson,
  pluralRu,
  shortSchoolStamp,
} from './student-day';

export function TeacherDay() {
  const { state } = useSession();
  const { schedule, homework } = useFeatures();
  const [now, setNow] = useState(() => Date.now());
  const [retryingLessons, setRetryingLessons] = useState(false);
  const [retryingReviews, setRetryingReviews] = useState(false);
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
  const reviews = useQuery({
    queryKey: ['teacher-reviews-preview'],
    queryFn: ({ signal }) => homework.listTeacherReviews(0, signal),
  });
  const retryLessons = async () => {
    setRetryingLessons(true);
    try {
      await lessons.refetch();
    } finally {
      setRetryingLessons(false);
    }
  };
  const retryReviews = async () => {
    setRetryingReviews(true);
    try {
      await reviews.refetch();
    } finally {
      setRetryingReviews(false);
    }
  };
  const todayLessons = lessons.data?.days.find((day) => day.date === today)?.lessons ?? [];
  const periods = lessons.data?.periods ?? [];
  const active = nearestLesson(todayLessons, now);
  const activeRunning = active ? isLessonRunning(active, now) : false;
  const submitted = reviews.data?.items.filter((item) => item.status === 'submitted') ?? [];
  const plannedCount = todayLessons.filter((lesson) => lesson.status !== 'canceled').length;
  const user = state.status === 'authenticated' ? state.user : null;
  const teacherName = [user?.first_name, user?.middle_name].filter(Boolean).join(' ');

  const lessonNumber = (lesson: { starts_at: string; ends_at: string }) =>
    matchPeriod(lesson.starts_at, lesson.ends_at, periods)?.number;

  // Текущий статус и ближайший урок обновляются, пока экран остаётся открытым.
  const next = [...todayLessons]
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .find((lesson) => lesson.status !== 'canceled' && Date.parse(lesson.starts_at) > now);
  const canceledCount = todayLessons.filter((lesson) => lesson.status === 'canceled').length;
  const dayNote = [
    pluralRu(plannedCount, 'урок', 'урока', 'уроков'),
    canceledCount ? pluralRu(canceledCount, 'отмена', 'отмены', 'отмен') : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const queueSubjects = [...new Set((reviews.data?.items ?? []).map((item) => item.subject_name))];
  const queueClasses = [...new Set((reviews.data?.items ?? []).map((item) => item.class_name))];
  const queueSub = [queueSubjects.join(', '), queueClasses.join(', ')].filter(Boolean).join(' · ');

  return (
    <div className="og-t-agenda">
      <header className="head og-t-agenda-title" aria-label="Сегодня">
        <h1>Сегодня</h1>
        <div className="clock">
          <b className="num">{schoolTime(nowDate.toISOString())}</b>
          <div className="clock-info">
            {(activeRunning || next) && (
              <>
                <span className="label">Сейчас</span>
                <strong>
                  {active && activeRunning ? (
                    <>
                      {active.subject_name}, <span className="hl">{active.class_name}</span> — до{' '}
                      {schoolTime(active.ends_at)}
                    </>
                  ) : (
                    next && (
                      <>
                        Дальше: {next.subject_name} · {next.class_name} ·{' '}
                        {schoolTime(next.starts_at)}
                      </>
                    )
                  )}
                </strong>
              </>
            )}
            <small className="num">
              {teacherName && <>Здравствуйте, {teacherName} · </>}
              {dayTitle(today)} · UTC+5 (Екатеринбург)
            </small>
          </div>
        </div>
        {next && (
          <div className="head-side">
            <span className="label">Следующий урок</span>
            <strong className="num">
              {next.subject_name} · {next.class_name} · {schoolTime(next.starts_at)}
            </strong>
          </div>
        )}
      </header>

      {active && activeRunning && (
        <section className="focus" aria-label="Текущий урок">
          <div className="focus-time">
            <b>{schoolTime(active.starts_at)}</b>
            <span>
              — {schoolTime(active.ends_at)}
              {lessonNumber(active) ? ` · урок ${lessonNumber(active)}` : ''}
            </span>
          </div>
          <div className="focus-body">
            <div className="focus-top">
              <span className="label">Текущий урок</span>
              <span className="chip live">Сейчас</span>
            </div>
            <div className="focus-subject">{active.subject_name}</div>
            <div className="focus-meta">
              <span>
                Класс <b>{active.class_name}</b>
              </span>
            </div>
            <div className="focus-actions">
              <Link className="button button-primary" to={`/lessons/${active.id}`}>
                Войти в урок
              </Link>
              <Link className="button button-secondary" to={`/pen/lessons/${active.id}`}>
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
                <Button
                  type="button"
                  variant="secondary"
                  disabled={retryingLessons}
                  onClick={() => void retryLessons()}
                >
                  {retryingLessons ? 'Повторяем…' : 'Повторить'}
                </Button>
              </p>
            </div>
          )}
          {lessons.data && !todayLessons.length && (
            <div className="empty-day">
              <span className="label">Уроки сегодня</span>
              <p className="empty-msg">На сегодня уроков нет.</p>
            </div>
          )}
          {lessons.data && todayLessons.length > 0 && (
            <>
              <table className="grid lessons">
                <thead>
                  <tr>
                    <th className="label">№</th>
                    <th className="label">Время</th>
                    <th className="label">Предмет</th>
                    <th className="label">Класс</th>
                    <th className="label">Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {todayLessons.map((lesson, index) => {
                    const number = lessonNumber(lesson);
                    const canceled = lesson.status === 'canceled';
                    const past = Date.parse(lesson.ends_at) <= now;
                    const running = !canceled && isLessonRunning(lesson, now);
                    return (
                      <tr
                        key={lesson.id}
                        className={[
                          past ? 'is-past' : '',
                          canceled ? 'is-canceled' : '',
                          active && lesson.id === active.id ? 'is-focus' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <td className="pnum num">{String(number ?? index + 1).padStart(2, '0')}</td>
                        <td className="time num">
                          {schoolTime(lesson.starts_at)}–{schoolTime(lesson.ends_at)}
                        </td>
                        <td className="subject">
                          <Link to={`/lessons/${lesson.id}`}>{lesson.subject_name}</Link>
                        </td>
                        <td className="klass">{lesson.class_name}</td>
                        <td>
                          {canceled ? (
                            <span className="chip">Отменён</span>
                          ) : running ? (
                            <span className="chip live">Сейчас</span>
                          ) : (
                            <Link className="open" to={`/lessons/${lesson.id}`}>
                              Открыть →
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

        <aside className="deadlines" aria-label="Очередь проверки">
          <h2>Очередь проверки</h2>
          {queueSub && <p className="sub">{queueSub}</p>}
          {reviews.isPending && !retryingReviews && <p role="status">Загружаем работы…</p>}
          {(reviews.isError || retryingReviews) && (
            <p role={retryingReviews ? 'status' : 'alert'} aria-busy={retryingReviews}>
              {retryingReviews ? 'Повторяем загрузку работ…' : 'Не удалось загрузить работы.'}{' '}
              <Button
                type="button"
                variant="secondary"
                disabled={retryingReviews}
                onClick={() => void retryReviews()}
              >
                {retryingReviews ? 'Повторяем…' : 'Повторить'}
              </Button>
            </p>
          )}
          {reviews.data && !submitted.length && (
            <>
              <p className="empty-queue">
                {reviews.data.next_cursor
                  ? 'В первых записях работ на проверке нет. Посмотрите полный список.'
                  : 'Нет работ на проверке.'}
              </p>
              {reviews.data.next_cursor && (
                <Link className="link-acc" to="/homework">
                  Вся очередь →
                </Link>
              )}
            </>
          )}
          {submitted.length > 0 && (
            <>
              <div className="queue-sum">
                <b className="num" aria-hidden="true">
                  {submitted.length}
                </b>
                <span
                  className="queue-cap"
                  aria-label={pluralRu(
                    submitted.length,
                    'работа ждёт проверки',
                    'работы ждут проверки',
                    'работ ждут проверки',
                  )}
                >
                  {pluralRu(
                    submitted.length,
                    'работа ждёт проверки',
                    'работы ждут проверки',
                    'работ ждут проверки',
                  ).replace(/^\d+ /u, '')}
                </span>
              </div>
              {submitted.slice(0, 4).map((item) => (
                <Link
                  className="deadline"
                  key={item.answer_id}
                  to={`/homework?answer=${item.answer_id}&homework=${item.homework_id}`}
                >
                  <span className="d-subject">{item.student_name}</span>
                  <span className="d-desc">
                    {item.class_name} · {item.subject_name} ·{' '}
                    {displayHomeworkDescription(item.description)}
                  </span>
                  <span className="d-when num">{shortSchoolStamp(item.submitted_at)}</span>
                </Link>
              ))}
              <Link className="link-acc" to="/homework">
                Вся очередь →
              </Link>
            </>
          )}
          {reviews.data?.next_cursor && submitted.length > 0 && (
            <p className="queue-note">
              Показаны первые работы. Остальные — по ссылке «Все работы».
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
