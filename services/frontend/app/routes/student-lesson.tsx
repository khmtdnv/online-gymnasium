import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { Button } from '../components/ui/button';
import { useFeatures } from '../lib/api/context';
import { displayHomeworkDescription } from '../features/homework/display-description';
import { HomeworkFiles } from '../features/homework/homework-files';
import { explainError } from '../lib/api/errors';
import {
  formatSchoolDay,
  schoolDay,
  schoolDatetime,
  schoolTime,
} from '../features/schedule/school-dates';
import { Alert } from '../components/ui/alert';

export default function StudentLessonPage() {
  const id = Number(useParams().lessonId);
  const valid = Number.isInteger(id) && id > 0 && id <= 2147483647;
  const { schedule, homework } = useFeatures();
  const query = useQuery({
    queryKey: ['student-lesson', id],
    enabled: valid,
    queryFn: ({ signal }) => schedule.getLessonView(id, signal),
  });
  if (!valid) return <Alert tone="error">Некорректный номер урока.</Alert>;
  const lesson = query.data?.lesson;
  return (
    <div className="tlesson">
      <div className="lesson-top">
        <Link className="link-acc" to="/schedule">
          ← Моё расписание
        </Link>
        <div className="lesson-top-actions">
          <Link className="button button-ghost" to={`/pen/lessons/${id}`}>
            Умная ручка
          </Link>
          <Button variant="ghost" disabled={query.isFetching} onClick={() => void query.refetch()}>
            Обновить
          </Button>
        </div>
      </div>
      <header className="page-head">
        <div>
          <span className="label page-kicker">
            {lesson
              ? `${schoolTime(lesson.starts_at)}–${schoolTime(lesson.ends_at)} · ${formatSchoolDay(schoolDay(new Date(lesson.starts_at)), { weekday: 'long', day: 'numeric', month: 'long' })}`
              : 'Информация об уроке'}
          </span>
          <h1 className="page-title">{lesson?.subject_name ?? 'Урок и домашние задания'}</h1>
          {lesson && <span className="chip">{lesson.class_name}</span>}
          {lesson?.status === 'canceled' && <span className="chip rchip">Урок отменён</span>}
        </div>
      </header>
      {query.isPending && <p role="status">Загружаем урок…</p>}
      {query.isError && <Alert tone="error">{explainError(query.error)}</Alert>}
      {query.data && (
        <div className="two-col">
          <div className="tlesson-main">
            {/* У ученика есть только подготовка: секции «Задано на этом уроке» у него нет. */}
            <section className="sec" aria-label="Подготовить к этому уроку">
              <h2 className="label">Подготовить к этому уроку</h2>
              <p className="sec-note">Задания, которые нужно было выполнить к этому занятию.</p>
              {!query.data.homework_for_lesson.length && (
                <p className="tlesson-empty">
                  Заданий нет — здесь появятся задания, связанные с уроком.
                </p>
              )}
              {query.data.homework_for_lesson.map((task) => (
                <article className="tlesson-task" key={task.id}>
                  <p className="tlesson-task-text">{displayHomeworkDescription(task.description)}</p>
                  <span className="tlesson-due">
                    {task.final_due_datetime
                      ? `Сдать до ${schoolDatetime(task.final_due_datetime)}`
                      : 'Срок уточняется'}
                  </span>
                  {task.files.length > 0 && (
                    <div className="tlesson-task-files">
                      <HomeworkFiles files={task.files} api={homework} />
                    </div>
                  )}
                  <div className="tlesson-task-actions">
                    <Link className="link-acc" to={`/homework/${task.id}`}>
                      Открыть задание
                    </Link>
                  </div>
                </article>
              ))}
            </section>
          </div>
          <aside className="tlesson-side" aria-label="Об уроке">
            <div className="s-block">
              <span className="label">Урок</span>
              <b>{lesson?.subject_name}</b>
              <small>
                {lesson
                  ? `${schoolTime(lesson.starts_at)}–${schoolTime(lesson.ends_at)} · ${lesson.class_name}`
                  : ''}
              </small>
            </div>
            <div className="s-block">
              <span className="label">Дата</span>
              <b>
                {lesson
                  ? formatSchoolDay(schoolDay(new Date(lesson.starts_at)), {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })
                  : ''}
              </b>
            </div>
            <div className="s-block">
              <span className="label">Преподаватель</span>
              <b>{lesson?.teacher_name}</b>
            </div>
            <Link className="link-acc" to="/homework">
              Все домашние задания →
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
