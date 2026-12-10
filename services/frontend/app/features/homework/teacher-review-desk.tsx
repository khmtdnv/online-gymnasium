import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, History } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { useFeatures } from '../../lib/api/context';
import { explainError } from '../../lib/api/errors';
import { schoolDatetime } from '../schedule/school-dates';
import type { HomeworkAnswer, HomeworkApi } from './api';
import { displayHomeworkDescription } from './display-description';
import { HomeworkAnswerCard } from './homework-answer-form';
import { ReviewForm } from './homework-answer-review';

export const reviewLabels = {
  submitted: 'На проверке',
  graded: 'Проверено',
  returned: 'Возвращено',
};
export const reviewPath = (homework: number, answer: number, history?: boolean) =>
  `/homework?answer=${answer}&homework=${homework}${history ? '&view=history' : ''}`;

type QueueRow = Awaited<ReturnType<HomeworkApi['listTeacherReviews']>>['items'][number];

export function TeacherReviewDesk({
  homeworkId,
  answerId,
  history,
  current,
  next,
}: {
  homeworkId: number;
  answerId: number;
  history: boolean;
  current?: QueueRow;
  next?: QueueRow;
}) {
  const { homework } = useFeatures();
  const query = useQuery({
    queryKey: ['homework', 'answers', homeworkId, 'selected', answerId],
    queryFn: ({ signal }) => homework.getAnswer(homeworkId, answerId, signal),
  });
  const [retrying, setRetrying] = useState(false);
  async function retry() {
    setRetrying(true);
    try {
      await query.refetch();
    } finally {
      setRetrying(false);
    }
  }
  const answer = query.data;
  return (
    <section className="og-t-review" aria-label="Выбранная работа">
      <div className="og-t-breadcrumb">
        <Link to="/homework">
          <ArrowLeft size={16} aria-hidden="true" /> Очередь проверки
        </Link>
      </div>
      <header className="og-t-title">
        <div>
          <p>
            Задание №{homeworkId}
            {current && (
              <>
                {' '}
                · {current.subject_name} · {current.class_name}
              </>
            )}
          </p>
          <h1>{history ? 'История работы' : 'Проверка работы'}</h1>
          {answer && (
            <p>
              <strong>{answer.student_name}</strong> · {reviewLabels[answer.status]}
            </p>
          )}
        </div>
        <div className="og-t-review-links">
          {answer &&
            (history ? (
              <Link className="button button-secondary" to={reviewPath(homeworkId, answerId)}>
                К проверке
              </Link>
            ) : (
              <Link className="button button-secondary" to={reviewPath(homeworkId, answerId, true)}>
                <History size={17} aria-hidden="true" /> История работы
              </Link>
            ))}
          {!history && next && (
            <Link
              className="button button-secondary"
              to={reviewPath(next.homework_id, next.answer_id)}
            >
              Следующая работа <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
      </header>
      {query.isPending && <p role="status">Загружаем работу…</p>}
      {(query.isError || retrying) && (
        <div role={retrying ? 'status' : 'alert'} aria-busy={retrying} className="og-t-recorded">
          <p>
            {retrying
              ? 'Повторно загружаем работу…'
              : `Не удалось открыть работу. ${explainError(query.error)}`}
          </p>
          <Button variant="secondary" disabled={retrying} onClick={() => void retry()}>
            {retrying ? 'Повторяем…' : 'Повторить'}
          </Button>
        </div>
      )}
      {answer &&
        (history ? (
          <AttemptHistory key={answer.student_id} answer={answer} api={homework} />
        ) : (
          <>
            <nav className="og-t-panel-jumps" aria-label="Панели проверки">
              <a href="#review-answer">Ответ</a>
              <a href="#review-mark">Оценка</a>
              <a href="#review-stack">Работы</a>
            </nav>
            <div className="og-t-desk">
              <AssignmentStack key={homeworkId} answer={answer} api={homework} />
              <section
                id="review-answer"
                tabIndex={-1}
                className="og-t-sheet"
                aria-label="Ответ ученика"
              >
                {current && (
                  <details className="og-t-task">
                    <summary>Условие задания</summary>
                    <p>{displayHomeworkDescription(current.description)}</p>
                    <Link
                      className="link-acc"
                      to={`/lessons/${current.lesson_id}#homework-${homeworkId}`}
                    >
                      К уроку
                    </Link>
                  </details>
                )}
                <HomeworkAnswerCard answer={answer} api={homework} />
              </section>
              <section
                id="review-mark"
                tabIndex={-1}
                className="og-t-mark"
                aria-label="Оценка и обратная связь"
              >
                {answer.status === 'submitted' ? (
                  <ReviewForm key={answer.id} answer={answer} api={homework} />
                ) : (
                  <div className="og-t-recorded">
                    <h2>
                      {answer.status === 'graded' ? 'Оценка выставлена' : 'Отправлено на доработку'}
                    </h2>
                    <p>
                      {answer.reviewed_at
                        ? schoolDatetime(answer.reviewed_at)
                        : 'Решение сохранено.'}
                    </p>
                    <p>
                      Изменить решение по этой попытке нельзя. Ответ и комментарий сохранены в
                      истории.
                    </p>
                    <Link className="link-acc" to={reviewPath(homeworkId, answerId, true)}>
                      Открыть историю
                    </Link>
                  </div>
                )}
              </section>
            </div>
          </>
        ))}
    </section>
  );
}

const pageSize = 50;

function AssignmentStack({ answer, api }: { answer: HomeworkAnswer; api: HomeworkApi }) {
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ['homework', 'answers', answer.homework_id, 'desk-stack', offset],
    queryFn: ({ signal }) => api.listAnswers(answer.homework_id, { offset }, signal),
  });
  return (
    <aside id="review-stack" tabIndex={-1} aria-labelledby="teacher-stack" className="og-t-stack">
      <h2 id="teacher-stack">Работы по заданию</h2>
      {query.isPending && <p role="status">Загружаем список…</p>}
      {query.isError && (
        <Alert tone="error">
          <p>Не удалось загрузить список.</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Повторить
          </Button>
        </Alert>
      )}
      {query.data?.length === 0 && <p>На этой странице работ нет.</p>}
      <ul>
        {query.data?.map((row) => (
          <li key={row.id}>
            <Link
              to={reviewPath(row.homework_id, row.id)}
              aria-current={row.id === answer.id ? 'page' : undefined}
            >
              <strong>{row.student_name}</strong>
              <small>{reviewLabels[row.status]}</small>
            </Link>
          </li>
        ))}
      </ul>
      {(offset > 0 || (query.data?.length ?? 0) >= pageSize) && (
        <PageControls
          offset={offset}
          length={query.data?.length}
          busy={query.isFetching}
          change={setOffset}
        />
      )}
    </aside>
  );
}

function AttemptHistory({ answer, api }: { answer: HomeworkAnswer; api: HomeworkApi }) {
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: [
      'homework',
      'answers',
      answer.homework_id,
      'desk-history',
      answer.student_id,
      offset,
    ],
    queryFn: ({ signal }) =>
      api.listAnswers(answer.homework_id, { studentId: answer.student_id, offset }, signal),
  });
  const rows = query.data?.toSorted((a, b) => b.attempt_number - a.attempt_number);
  return (
    <div className="og-t-history">
      <section className="og-t-stack" aria-labelledby="teacher-versions">
        <h2 id="teacher-versions">Попытки ученика</h2>
        {query.isPending && <p role="status">Загружаем историю…</p>}
        {query.isError && (
          <Alert tone="error">
            <p>Не удалось загрузить историю.</p>
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Повторить
            </Button>
          </Alert>
        )}
        {rows?.length === 0 && <p>На этой странице попыток нет.</p>}
        <ul>
          {rows?.map((row) => (
            <li key={row.id}>
              <Link
                to={reviewPath(row.homework_id, row.id, true)}
                aria-current={row.id === answer.id ? 'page' : undefined}
              >
                <strong>Попытка №{row.attempt_number}</strong>
                <small>
                  {reviewLabels[row.status]} · {schoolDatetime(row.submitted_at)}
                </small>
              </Link>
            </li>
          ))}
        </ul>
        {(offset > 0 || (rows?.length ?? 0) >= pageSize) && (
          <PageControls
            offset={offset}
            length={rows?.length}
            busy={query.isFetching}
            change={setOffset}
          />
        )}
      </section>
      <section className="og-t-sheet" aria-label="Выбранная попытка">
        <HomeworkAnswerCard answer={answer} api={api} />
        {!answer.teacher_comment && (
          <p className="og-t-empty">К этой попытке нет комментария преподавателя.</p>
        )}
        {answer.reviewed_at && (
          <p className="og-t-history-time">Проверено {schoolDatetime(answer.reviewed_at)}</p>
        )}
      </section>
    </div>
  );
}

function PageControls({
  offset,
  length,
  busy,
  change,
}: {
  offset: number;
  length?: number;
  busy: boolean;
  change: (offset: number) => void;
}) {
  return (
    <nav className="og-t-pagination" aria-label="Страницы работ">
      <Button
        variant="ghost"
        disabled={!offset || busy}
        onClick={() => change(Math.max(0, offset - pageSize))}
      >
        Назад
      </Button>
      <Button
        variant="ghost"
        disabled={(length ?? 0) < pageSize || busy}
        onClick={() => change(offset + pageSize)}
      >
        Далее
      </Button>
    </nav>
  );
}
