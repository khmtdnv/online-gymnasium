import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { useSession } from '../features/auth/session-context';
import { LessonOverview } from '../features/schedule/lesson-overview';
import { HomeworkForm } from '../features/homework/homework-form';
import { HomeworkFiles } from '../features/homework/homework-files';
import { displayHomeworkDescription } from '../features/homework/display-description';
import { HomeworkAnswerReview } from '../features/homework/homework-answer-review';
import { LessonRecordForm } from '../features/diary/lesson-record-form';
import { useFeatures } from '../lib/api/context';
import { explainError } from '../lib/api/errors';
import StudentLessonPage from './student-lesson';
import {
  formatSchoolDay,
  schoolDay,
  schoolDatetime,
  schoolTime,
  schoolWeek,
} from '../features/schedule/school-dates';
import { matchPeriod } from '../features/schedule/school-periods';

function studentsLabel(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const word =
    mod10 === 1 && mod100 !== 11
      ? 'ученик'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'ученика'
        : 'учеников';
  return `${count} ${word}`;
}

export default function TeacherLessonPage() {
  const { state } = useSession();
  if (state.status === 'authenticated' && state.user.role === 'student')
    return <StudentLessonPage />;
  if (state.status !== 'authenticated' || state.user.role !== 'teacher')
    return <Alert>Раздел доступен преподавателю.</Alert>;
  return <TeacherLesson />;
}

function TeacherLesson() {
  const { lessonId } = useParams();
  const id = Number(lessonId);
  const valid = Number.isInteger(id) && id > 0 && id <= 2147483647;
  const { homework, pen, schedule, diary } = useFeatures();
  const { state } = useSession();
  const teacherId = state.status === 'authenticated' ? state.user.id : '';
  const query = useQuery({
    queryKey: ['homework', 'teacher-lesson', id],
    enabled: valid,
    queryFn: ({ signal }) => schedule.getLessonView(id, signal),
  });
  // Состав класса — реальный список учеников урока (тот же API, что и ручка);
  // несущая часть страницы от него не зависит.
  const roster = useQuery({
    queryKey: ['pen-students', id],
    enabled: valid && query.isSuccess,
    queryFn: ({ signal }) => pen.listStudents(id, signal),
  });
  // Номер урока по звонкам: периоды недели, к которой относится урок.
  const week = query.data ? schoolWeek(schoolDay(new Date(query.data.lesson.starts_at))) : '';
  const weekSchedule = useQuery({
    queryKey: ['my-schedule', week],
    enabled: !!week,
    queryFn: ({ signal }) => schedule.getMySchedule(week, signal),
  });
  if (!valid) return <Alert tone="error">Некорректный номер урока.</Alert>;
  const lesson = query.data?.lesson;
  const lessonNumber = lesson
    ? matchPeriod(lesson.starts_at, lesson.ends_at, weekSchedule.data?.periods ?? [])?.number
    : undefined;
  return (
    <div className="tlesson og-room">
      <div className="lesson-top">
        <Link className="link-acc" to="/my-schedule">
          ← Моё расписание
        </Link>
        <div className="lesson-top-actions">
          {lesson?.status === 'planned' && (
            <Link className="button button-ghost" to={`/pen/lessons/${id}`}>
              Умная ручка
            </Link>
          )}
          <Button variant="ghost" disabled={query.isFetching} onClick={() => void query.refetch()}>
            Обновить карточку
          </Button>
        </div>
      </div>
      {query.isPending && <p role="status">Загружаем урок…</p>}
      {query.isError && <Alert tone="error">{explainError(query.error)}</Alert>}
      {lesson && (
        <>
          <LessonOverview lesson={lesson} role="teacher" lessonNumber={lessonNumber} />
          <nav className="og-room-jumps" aria-label="Инструменты урока">
            <a className="button button-ghost" href="#lesson-preparation">
              Подготовка
            </a>
            <a className="button button-ghost" href="#lesson-journal">
              Журнал
            </a>
            <a className="button button-ghost" href="#lesson-assignment">
              Задания
            </a>
            {(query.data!.homework_for_lesson.length > 0 ||
              query.data!.homework_from_lesson.length > 0) && (
              <a className="button button-ghost" href="#lesson-review">
                Проверка
              </a>
            )}
          </nav>

          <div className="two-col">
            <div className="tlesson-main">
              <section
                id="lesson-preparation"
                className="sec"
                aria-label="Подготовить к этому уроку"
              >
                <h2 className="label">Подготовить к этому уроку</h2>
                <p className="sec-note">Задания, выданные раньше к этому занятию.</p>
                {!query.data!.homework_for_lesson.length && (
                  <p className="tlesson-empty">
                    Ученикам заранее ничего не задано. Задания с датой вручную смотрите в общем
                    списке ученика.
                  </p>
                )}
                {query.data!.homework_for_lesson.map((row) => (
                  <article className="tlesson-task" key={row.id}>
                    <p className="tlesson-task-text">
                      {displayHomeworkDescription(row.description)}
                    </p>
                    <span className="tlesson-due num">
                      {row.final_due_datetime
                        ? `Сдать до ${schoolDatetime(row.final_due_datetime)}`
                        : 'Срок уточняется'}
                    </span>
                    {row.files.length > 0 && (
                      <div className="tlesson-task-files">
                        <HomeworkFiles files={row.files} api={homework} />
                      </div>
                    )}
                  </article>
                ))}
              </section>

              <section id="lesson-journal" className="sec" aria-label="Посещаемость и оценки">
                <h2 className="label">Посещаемость и оценки</h2>
                <p className="sec-note">
                  Отметьте класс и поставьте оценки за урок — до двух с разными типами на ученика.
                </p>
                {lesson.status !== 'planned' ? (
                  <p className="tlesson-empty">
                    Урок отменён: записи посещаемости и оценок недоступны.
                  </p>
                ) : roster.isError ? (
                  <p role="alert">Состав класса недоступен — записи не открыть.</p>
                ) : roster.isSuccess ? (
                  <LessonRecordForm
                    lessonId={id}
                    teacherId={teacherId}
                    lesson={{
                      class_id: lesson.class_id,
                      subject_id: lesson.subject_id,
                      lesson_date: schoolDay(new Date(lesson.starts_at)),
                    }}
                    roster={roster.data ?? []}
                    api={diary}
                  />
                ) : (
                  <p role="status">Загружаем состав класса…</p>
                )}
              </section>

              <div id="lesson-assignment">
                {lesson.status === 'canceled' && !query.data!.homework_from_lesson.length ? (
                  <Alert>Урок отменён. Выдать новое задание нельзя.</Alert>
                ) : (
                  <HomeworkForm
                    key={id}
                    lessonId={id}
                    nextLesson={query.data!.next_lesson}
                    homework={query.data!.homework_from_lesson[0]}
                    api={homework}
                    onCreated={() => void query.refetch()}
                  />
                )}
                {query.data!.homework_from_lesson.slice(1).map((row) => (
                  <section className="sec" key={row.id} aria-label="Задано на этом уроке">
                    <h2 className="label">Задано на этом уроке</h2>
                    <p className="tlesson-task-text">
                      {displayHomeworkDescription(row.description)}
                    </p>
                    <HomeworkFiles files={row.files} api={homework} />
                  </section>
                ))}
              </div>
              <div id="lesson-review">
                {[
                  ...new Map(
                    [...query.data!.homework_for_lesson, ...query.data!.homework_from_lesson].map(
                      (row) => [row.id, row],
                    ),
                  ).values(),
                ].map((row) => (
                  <section className="sec works" key={row.id} id={`homework-${row.id}`}>
                    <h2 className="label">
                      Проверка: {displayHomeworkDescription(row.description).slice(0, 80)}
                    </h2>
                    <HomeworkAnswerReview homeworkId={row.id} api={homework} />
                  </section>
                ))}
              </div>
            </div>

            <aside className="tlesson-side" aria-label="Сведения об уроке">
              <div className="s-block">
                <span className="label">Урок</span>
                <b>{lesson.subject_name}</b>
                <small className="num">
                  {schoolTime(lesson.starts_at)}–{schoolTime(lesson.ends_at)}
                </small>
              </div>
              <div className="s-block">
                <span className="label">Класс</span>
                <b>{lesson.class_name}</b>
                <small className="num">{studentsLabel(roster.data?.length ?? 0)}</small>
              </div>
              <div className="s-block">
                <span className="label">Преподаватель</span>
                <b>{lesson.teacher_name}</b>
                <small className="num">
                  {formatSchoolDay(schoolDay(new Date(lesson.starts_at)), {
                    weekday: 'long',
                    year: 'numeric',
                  })}
                </small>
              </div>
              {roster.isSuccess && !!roster.data.length && (
                <div className="s-block roster">
                  <span className="label">Состав класса</span>
                  <ul className="tlesson-roster num">
                    {roster.data.map((row, index) => (
                      <li key={row.id}>
                        {String(index + 1).padStart(2, '0')} · {row.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <Link className="link-acc" to="/homework">
                Проверка работ →
              </Link>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
