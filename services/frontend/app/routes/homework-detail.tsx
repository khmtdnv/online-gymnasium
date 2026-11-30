import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { useSession } from '../features/auth/session-context';
import { HomeworkFiles } from '../features/homework/homework-files';
import { displayHomeworkDescription } from '../features/homework/display-description';
import { HomeworkAnswerForm } from '../features/homework/homework-answer-form';
import { useFeatures } from '../lib/api/context';
import { explainError } from '../lib/api/errors';
import {
  formatSchoolDay,
  schoolDay,
  schoolDatetime,
  schoolTime,
} from '../features/schedule/school-dates';

/** Краткое условие в заголовок: первая строка, без обрыва слов на середине. */
function briefHomeworkTitle(description: string): string {
  const firstLine = description.split('\n')[0]?.trim() ?? '';
  if (firstLine.length <= 90) return firstLine;
  const cut = firstLine.slice(0, 90);
  const space = cut.lastIndexOf(' ');
  return `${(space > 60 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export default function HomeworkDetailPage() {
  const { state } = useSession();
  if (state.status !== 'authenticated' || state.user.role !== 'student')
    return <Alert>Раздел доступен ученику.</Alert>;
  return <StudentHomeworkDetail />;
}

function StudentHomeworkDetail() {
  const { homeworkId } = useParams();
  const id = Number(homeworkId);
  const valid = Number.isInteger(id) && id > 0 && id <= 2147483647;
  const { homework, schedule } = useFeatures();
  const query = useQuery({
    queryKey: ['homework', 'student-detail', id],
    enabled: valid,
    queryFn: ({ signal }) => homework.getHomework(id, signal),
  });
  const lesson = useQuery({
    queryKey: ['student-lesson', query.data?.issued_lesson_id],
    enabled: !!query.data,
    queryFn: ({ signal }) => schedule.getLessonView(query.data!.issued_lesson_id, signal),
  });
  // Тот же ключ, что и у формы ответа: статус последней попытки для чипа в шапке.
  const answers = useQuery({
    queryKey: ['homework', 'answers', id, 'latest'],
    enabled: valid && !!query.data,
    queryFn: ({ signal }) => homework.listAnswers(id, {}, signal),
  });
  if (!valid) return <Alert tone="error">Некорректный номер задания.</Alert>;
  const task = query.data;
  const overdue = !!task?.final_due_datetime && Date.parse(task.final_due_datetime) < Date.now();
  const latest = answers.data?.[0];
  const subject = lesson.data?.lesson.subject_name ?? 'Домашнее задание';
  const dueKicker = task?.final_due_datetime
    ? `сдать до ${schoolDatetime(task.final_due_datetime)}`
    : 'срок уточняется';
  const statusChip =
    task && answers.isSuccess ? (
      latest?.status === 'submitted' ? (
        <span className="chip live">Отправлено</span>
      ) : latest?.status === 'returned' ? (
        <span className="chip">Возвращено</span>
      ) : latest?.status === 'graded' ? (
        <span className="chip">Проверено</span>
      ) : (
        <span className="chip">Ожидает сдачи</span>
      )
    ) : null;
  return (
    <div className="hw-detail">
      {query.isPending && <p role="status">Загружаем задание…</p>}
      {query.isError && <Alert tone="error">{explainError(query.error)}</Alert>}
      {task && (
        <>
          <Link className="link-acc hw-back" to="/homework">
            ← Все задания
          </Link>
          <header className="page-head">
            <div>
              <span className="label page-kicker num">
                {subject} · {dueKicker}
              </span>
              <h1 className="page-title">{briefHomeworkTitle(displayHomeworkDescription(task.description))}</h1>
            </div>
            <div className="page-side">
              {statusChip}
              <Button
                variant="secondary"
                className="hw-refresh"
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Обновить
              </Button>
            </div>
          </header>

          <div className="detail-grid">
            <div className="work-col">
              <section className="sec" aria-label="Условие">
                <h2 className="label">Условие</h2>
                <div className="task-text">
                  <p>{displayHomeworkDescription(task.description)}</p>
                </div>
                {!task.final_due_datetime && (
                  <p className="hw-due-note">Урок срока отменён — ожидайте уточнения</p>
                )}
                {!!task.files.length && (
                  <div className="materials">
                    <h2 className="label">Материалы учителя</h2>
                    <HomeworkFiles files={task.files} api={homework} />
                  </div>
                )}
              </section>
              <HomeworkAnswerForm key={id} homeworkId={id} api={homework} />
            </div>

            <aside className="side-col" aria-label="Сведения о задании">
              {lesson.data && (
                <div className="s-block">
                  <h2 className="label">Урок, на котором задано</h2>
                  <b>{lesson.data.lesson.subject_name}</b>
                  <small className="num">
                    {formatSchoolDay(schoolDay(new Date(lesson.data.lesson.starts_at)), {
                      weekday: 'long',
                      year: 'numeric',
                    })}{' '}
                    · {schoolTime(lesson.data.lesson.starts_at)}–
                    {schoolTime(lesson.data.lesson.ends_at)}
                  </small>
                  <small>{lesson.data.lesson.teacher_name}</small>
                </div>
              )}
              {lesson.isError && (
                <Alert>Не удалось уточнить название урока. Само задание доступно ниже.</Alert>
              )}
              <div className="s-block">
                <h2 className="label">Срок</h2>
                {task.final_due_datetime ? (
                  <b className={`num${overdue ? ' due' : ''}`}>
                    до {schoolDatetime(task.final_due_datetime)}
                  </b>
                ) : (
                  <b>уточняется</b>
                )}
                {!task.final_due_datetime && (
                  <small>Урок срока отменён — ожидайте уточнения</small>
                )}
              </div>
              <Link className="link-acc" to={`/lessons/${task.issued_lesson_id}`}>
                К уроку →
              </Link>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
