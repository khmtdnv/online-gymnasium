import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { useSession } from '../features/auth/session-context';
import { HomeworkList } from '../features/homework/homework-list';
import { TeacherReviews } from '../features/homework/teacher-reviews';
import type { HomeworkState } from '../features/homework/api';
import { addSchoolDays, formatSchoolDay, schoolWeek } from '../features/schedule/school-dates';
import { useFeatures } from '../lib/api/context';
import { explainError } from '../lib/api/errors';

const STATES: { value: HomeworkState; label: string }[] = [
  { value: 'all', label: 'Все задания' },
  { value: 'needs_action', label: 'Нужно выполнить' },
  { value: 'submitted', label: 'На проверке' },
  { value: 'returned', label: 'Вернули' },
  { value: 'graded', label: 'Проверено' },
];

/** Человекочитаемое число для кикера шапки; данные те же, что в счётчике периода. */
function tasksLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} задание`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} задания`;
  return `${count} заданий`;
}

export default function HomeworkPage() {
  const { state } = useSession();
  if (state.status !== 'authenticated') return null;
  if (state.user.role === 'teacher') return <TeacherReviews />;
  if (state.user.role !== 'student') return <Alert>Домашние задания доступны ученикам.</Alert>;
  return <StudentHomework />;
}

function StudentHomework() {
  const { homework } = useFeatures();
  const [from, setFrom] = useState(() => addSchoolDays(schoolWeek(), -7));
  const [until, setUntil] = useState(() => addSchoolDays(schoolWeek(), 20));
  const [state, setState] = useState<HomeworkState>('all');
  const [offset, setOffset] = useState(0);
  const distance = (Date.parse(until) - Date.parse(from)) / 86400000;
  const valid = Number.isFinite(distance) && distance >= 0 && distance < 31;
  const query = useQuery({
    queryKey: ['my-homework', from, until, state, offset],
    enabled: valid,
    queryFn: ({ signal }) =>
      homework.listMyHomework(
        from,
        until,
        state,
        offset,
        AbortSignal.any([signal, AbortSignal.timeout(15000)]),
      ),
    retry: false,
  });
  const total = query.data?.total;
  const shown =
    query.data && query.data.items.length
      ? `Показано ${offset + 1}–${offset + query.data.items.length} из ${query.data.total}`
      : null;
  const page = Math.floor(offset / 50) + 1;
  const hasNext = !!query.data && offset + query.data.items.length < query.data.total;
  return (
    <div className="hw-page">
      <header className="page-head">
        <div>
          <span className="label page-kicker num">
            {total !== undefined ? `По срокам сдачи · ${tasksLabel(total)}` : 'По срокам сдачи'}
          </span>
          <h1 className="page-title">Домашние задания</h1>
        </div>
      </header>

      <nav className="tabs" aria-label="Статус заданий">
        {STATES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={`tab${state === value ? ' is-on' : ''}`}
            aria-pressed={state === value}
            onClick={() => {
              setState(value);
              setOffset(0);
            }}
          >
            {label}
            {state === value && total !== undefined && <span className="num">{total}</span>}
          </button>
        ))}
      </nav>

      <div className="hw-range">
        <label>
          Срок с
          <Input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setOffset(0);
            }}
          />
        </label>
        <label>
          Срок по
          <Input
            type="date"
            value={until}
            onChange={(e) => {
              setUntil(e.target.value);
              setOffset(0);
            }}
          />
        </label>
        <Button
          variant="secondary"
          disabled={!valid || query.isFetching}
          onClick={() => void query.refetch()}
        >
          Обновить
        </Button>
      </div>

      {!valid && <Alert tone="error">Выберите период от 1 до 31 дня.</Alert>}
      {valid && (
        <p className="calendar-timezone">
          Сроки с {formatSchoolDay(from)} по {formatSchoolDay(until)} · время школы UTC+5
        </p>
      )}
      {valid && query.isLoading && <p role="status">Загружаем задания…</p>}
      {valid && query.isPending && query.isPaused && (
        <Alert>Нет подключения. Задания загрузятся, когда связь восстановится.</Alert>
      )}
      {valid && query.isError && (
        <div>
          <Alert tone="error">{explainError(query.error)}</Alert>
          <Button
            variant="secondary"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Повторить загрузку
          </Button>
        </div>
      )}
      {valid && query.data && (
        <>
          <HomeworkList items={query.data.items} />
          {!!query.data.items.length && (
            <div className="list-foot">
              {shown && <span className="shown num">{shown}</span>}
              <nav className="pg" aria-label="Страницы заданий">
                <button
                  type="button"
                  className="pg-btn"
                  aria-label="Предыдущая страница"
                  disabled={offset === 0 || query.isFetching}
                  onClick={() => setOffset((value) => Math.max(0, value - 50))}
                >
                  ←
                </button>
                <span className="pg-cur num" aria-current="page">
                  {page}
                </span>
                {hasNext && (
                  <button
                    type="button"
                    className="pg-btn num"
                    disabled={query.isFetching}
                    onClick={() => setOffset(offset + 50)}
                  >
                    {page + 1}
                  </button>
                )}
                <button
                  type="button"
                  className="pg-btn"
                  aria-label="Следующая страница"
                  disabled={!hasNext || query.isFetching}
                  onClick={() => setOffset((value) => value + 50)}
                >
                  →
                </button>
              </nav>
            </div>
          )}
          {!query.data.items.length && (
            <div className="empty">
              <p>Подходящих заданий нет</p>
              <p>Попробуйте другой период или выберите «Все задания».</p>
              <Link className="link-acc" to="/schedule">
                Открыть расписание →
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
