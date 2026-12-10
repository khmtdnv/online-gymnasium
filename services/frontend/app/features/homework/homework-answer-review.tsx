import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { explainError } from '../../lib/api/errors';
import type { HomeworkAnswer, HomeworkApi } from './api';
import { HomeworkAnswerCard } from './homework-answer-form';

/** Последние работы класса и полная история выбранного ученика. */
export function HomeworkAnswerReview({
  homeworkId,
  api,
}: {
  homeworkId: number;
  api: HomeworkApi;
}) {
  const [studentId, setStudentId] = useState<string | undefined>();
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ['homework', 'answers', homeworkId, 'teacher', studentId, offset],
    queryFn: ({ signal }) => api.listAnswers(homeworkId, { studentId, offset }, signal),
  });
  return (
    <section className="works" aria-label="Работы учеников">
      <div className="sec-head">
        <h2 className="label">Работы учеников</h2>
        <div className="works-actions">
          <Button variant="ghost" disabled={query.isFetching} onClick={() => void query.refetch()}>
            Обновить работы
          </Button>{' '}
          {studentId && (
            <Button
              variant="ghost"
              onClick={() => {
                setStudentId(undefined);
                setOffset(0);
              }}
            >
              Все ученики
            </Button>
          )}
        </div>
      </div>
      {query.isPending && <p role="status">Загружаем работы…</p>}
      {query.isError && <Alert tone="error">{explainError(query.error)}</Alert>}
      {query.isSuccess && !query.data.length && (
        <p className="works-none">Сданных работ пока нет.</p>
      )}
      {(query.data ?? []).map((answer) => (
        <HomeworkAnswerCard key={answer.id} answer={answer} api={api}>
          {!studentId && (
            <Button
              variant="ghost"
              className="hw-history"
              onClick={() => {
                setStudentId(answer.student_id);
                setOffset(0);
              }}
            >
              История: {answer.student_name}
            </Button>
          )}
          {answer.status === 'submitted' && <ReviewForm answer={answer} api={api} />}
        </HomeworkAnswerCard>
      ))}
      {query.isSuccess && (
        <div className="hw-pager">
          <Button
            variant="ghost"
            disabled={!offset}
            onClick={() => setOffset(Math.max(0, offset - 50))}
          >
            Предыдущие
          </Button>{' '}
          <Button
            variant="ghost"
            disabled={query.data.length < 50}
            onClick={() => setOffset(offset + 50)}
          >
            Следующие
          </Button>
        </div>
      )}
    </section>
  );
}

export function ReviewForm({ answer, api }: { answer: HomeworkAnswer; api: HomeworkApi }) {
  const cache = useQueryClient();
  const [grade, setGrade] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const validGrade = ['2', '3', '4', '5'].includes(grade);
  const pending = answer.files.some((file) => file.upload_status === 'pending');
  const commentInput = useRef<HTMLTextAreaElement>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function review(event: FormEvent, status: 'graded' | 'returned') {
    event.preventDefault();
    if (active.current || (status === 'graded' && (!validGrade || pending))) return;
    if (status === 'returned' && !comment.trim()) {
      setError('При возврате напишите, что нужно исправить.');
      commentInput.current?.focus();
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError(null);
    try {
      const result = await api.reviewAnswer(
        answer.homework_id,
        answer.id,
        {
          status,
          grade: status === 'graded' ? Number(grade) : null,
          teacher_comment: comment.trim(),
        },
        controller.signal,
      );
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['homework', 'answers', answer.homework_id] }),
        cache.invalidateQueries({ queryKey: ['teacher-reviews'] }),
        cache.invalidateQueries({ queryKey: ['teacher-reviews-preview'] }),
      ]);
      cache.setQueryData(
        ['homework', 'answers', answer.homework_id, 'selected', answer.id],
        result,
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        setError(explainError(error));
        await cache.invalidateQueries({ queryKey: ['homework', 'answers', answer.homework_id] });
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <form className="review-form" onSubmit={(event) => void review(event, 'graded')}>
      <div className="review-form-head">
        <h3>Оценка и рецензия</h3>
        <span className="review-form-code num">Работа №{answer.id}</span>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <label className="issue-field">
        <span className="label">Оценка</span>
        <select
          className="input"
          value={grade}
          disabled={busy}
          onChange={(event) => {
            setGrade(event.target.value);
            setError(null);
          }}
        >
          <option value="" disabled>
            Выберите оценку
          </option>
          {[2, 3, 4, 5].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <label className="issue-field">
        <span className="label">Комментарий преподавателя</span>
        <textarea
          ref={commentInput}
          className="textarea"
          maxLength={10000}
          value={comment}
          disabled={busy}
          onChange={(event) => setComment(event.target.value)}
        />
      </label>
      <span className="review-form-counter" aria-hidden="true">
        {comment.length} / 10000 симв.
      </span>
      {pending && (
        <p>Не все файлы загружены. Оценить пока нельзя; можно вернуть работу с комментарием.</p>
      )}
      <div className="review-form-actions">
        <Button type="submit" disabled={busy || pending || !validGrade}>
          Поставить оценку
        </Button>{' '}
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={(event) => void review(event, 'returned')}
        >
          Вернуть на исправление
        </Button>
      </div>
      <p className="review-form-note">
        Оценка сразу видна ученику; для новых правок верните работу на доработку.
      </p>
    </form>
  );
}
