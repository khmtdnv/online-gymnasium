import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../../components/ui/button';
import { useFeatures } from '../../lib/api/context';
import { schoolDatetime } from '../schedule/school-dates';
import { HomeworkAnswerCard } from './homework-answer-form';
import { ReviewForm } from './homework-answer-review';

type QueueSort = 'new' | 'old';

/** Выбранная работа: карточка попытки + форма решения рядом. */
function SelectedAnswer({ homeworkId, answerId }: { homeworkId: number; answerId: number }) {
  const { homework } = useFeatures();
  const [retrying, setRetrying] = useState(false);
  const query = useQuery({
    queryKey: ['homework', 'answers', homeworkId, 'selected', answerId],
    queryFn: ({ signal }) => homework.getAnswer(homeworkId, answerId, signal),
  });
  const retry = async () => {
    setRetrying(true);
    try {
      await query.refetch();
    } finally {
      setRetrying(false);
    }
  };
  return (
    <section className="review-open" aria-label="Выбранная работа">
      <Link className="link-acc" to="/homework">
        ← Все работы
      </Link>
      {query.isPending && !retrying && <p role="status">Загружаем работу…</p>}
      {(query.isError || retrying) && (
        <div role={retrying ? 'status' : 'alert'} aria-busy={retrying}>
          <p>{retrying ? 'Повторно загружаем работу…' : 'Не удалось открыть работу.'}</p>
          <Button variant="secondary" disabled={retrying} onClick={() => void retry()}>
            {retrying ? 'Повторяем…' : 'Повторить'}
          </Button>
        </div>
      )}
      {query.data && (
        <div className="review-open-grid">
          <HomeworkAnswerCard answer={query.data} api={homework} />
          <div className="review-open-side">
            {query.data.status === 'submitted' ? (
              <ReviewForm answer={query.data} api={homework} />
            ) : (
              <p className="review-open-note">Работа уже проверена. Повторное решение невозможно.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export function TeacherReviews() {
  const { homework } = useFeatures();
  const [params] = useSearchParams();
  const answerId = Number(params.get('answer'));
  const homeworkId = Number(params.get('homework'));
  const [filter, setFilter] = useState<'submitted' | 'graded' | 'returned' | 'all'>('submitted');
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [sort, setSort] = useState<QueueSort>('new');
  const [search, setSearch] = useState('');
  const query = useInfiniteQuery({
    queryKey: ['teacher-reviews'],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => homework.listTeacherReviews(pageParam, signal),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
  const allItems = query.data?.pages.flatMap((page) => page.items) ?? [];
  const classes = [...new Map(allItems.map((item) => [item.class_id, item.class_name])).entries()];
  const subjects = [
    ...new Map(allItems.map((item) => [item.subject_id, item.subject_name])).entries(),
  ];
  const counts = useMemo(
    () => ({
      submitted: allItems.filter((item) => item.status === 'submitted').length,
      graded: allItems.filter((item) => item.status === 'graded').length,
      returned: allItems.filter((item) => item.status === 'returned').length,
      all: allItems.length,
    }),
    [allItems],
  );
  const needle = search.trim().toLowerCase();
  const items = allItems
    .filter(
      (item) =>
        (filter === 'all' || item.status === filter) &&
        (!classId || item.class_id === Number(classId)) &&
        (!subjectId || item.subject_id === Number(subjectId)) &&
        (!needle ||
          item.student_name.toLowerCase().includes(needle) ||
          item.description.toLowerCase().includes(needle)),
    )
    .sort((a, b) =>
      sort === 'new'
        ? Date.parse(b.submitted_at) - Date.parse(a.submitted_at)
        : Date.parse(a.submitted_at) - Date.parse(b.submitted_at),
    );
  const queueTitle = [
    subjects.map(([, name]) => name).join(', '),
    classes.map(([, name]) => name).join(', '),
  ]
    .filter(Boolean)
    .join(' · ');
  const subjectsLine = queueTitle || 'Работы учеников по вашим заданиям';
  const labels = { submitted: 'На проверке', graded: 'Проверено', returned: 'Возвращено' };
  const openLabel = (status: string) =>
    status === 'submitted' ? 'Проверить →' : 'Открыть →';
  return (
    <div className="reviews-page">
      <header className="page-head">
        <div>
          <span className="label page-kicker">{subjectsLine}</span>
          <h1 className="page-title">Проверка работ</h1>
        </div>
        <div className="page-side">
          <span className="label">На проверке</span>
          <strong className="num">{counts.submitted}</strong>
        </div>
      </header>

      {Number.isSafeInteger(answerId) &&
        answerId > 0 &&
        Number.isSafeInteger(homeworkId) &&
        homeworkId > 0 && <SelectedAnswer answerId={answerId} homeworkId={homeworkId} />}

      <nav className="tabs" aria-label="Состояние работ">
        {(['submitted', 'graded', 'returned', 'all'] as const).map((value) => (
          <button
            key={value}
            className={`tab${filter === value ? ' is-on' : ''}`}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {value === 'all' ? 'Все работы' : labels[value]}
            <span className="num">{counts[value]}</span>
          </button>
        ))}
      </nav>

      <div className="reviews-filters">
        <div className="f-block">
          <span className="label">Класс</span>
          <nav className="f-row" aria-label="Фильтр по классу">
            <button
              type="button"
              className={classId === '' ? 'is-on' : ''}
              onClick={() => setClassId('')}
            >
              Все
            </button>
            {classes.map(([id, name]) => (
              <button
                key={id}
                type="button"
                className={classId === String(id) ? 'is-on' : ''}
                onClick={() => setClassId(String(id))}
              >
                {name}
              </button>
            ))}
          </nav>
        </div>
        <label>
          <span className="label">Предмет</span>
          <select
            className="input"
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
          >
            <option value="">Все предметы</option>
            {subjects.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Порядок</span>
          <select
            className="input"
            value={sort}
            onChange={(event) => setSort(event.target.value as QueueSort)}
            aria-label="Сортировка работ"
          >
            <option value="new">Сначала новые</option>
            <option value="old">Сначала старые</option>
          </select>
        </label>
        <label>
          <span className="label">Поиск ученика</span>
          <input
            className="input"
            type="search"
            placeholder="Фамилия или тема задания…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <Button
          variant="ghost"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Обновить
        </Button>
      </div>

      {query.isPending && <p role="status">Загружаем работы…</p>}
      {query.isError && (
        <p role="alert">
          Не удалось загрузить работы.{' '}
          <button type="button" onClick={() => void query.refetch()}>
            Повторить
          </button>
        </p>
      )}
      {query.isSuccess && !items.length && <p className="reviews-none">В загруженных работах ничего не найдено.</p>}
      {!!items.length && (
        <>
          <p className="result num">
            {items.length} {items.length === 1 ? 'работа' : 'работ'} ·{' '}
            {filter === 'all' ? 'все статусы' : labels[filter]}
            {query.hasNextPage && ' · показаны загруженные'}
          </p>
          <table className="grid review">
            <thead>
              <tr>
                <th className="label">Ученик</th>
                <th className="label">Предмет</th>
                <th className="label">Класс</th>
                <th className="label">Сдано</th>
                <th className="label">Действие</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.answer_id}>
                  <td className="review-student">{item.student_name}</td>
                  <td>{item.subject_name}</td>
                  <td className="review-class num">{item.class_name}</td>
                  <td className="when-cell">
                    <span className="when num">{schoolDatetime(item.submitted_at)}</span>
                    <span className={`chip rchip is-${item.status}`}>{labels[item.status]}</span>
                  </td>
                  <td>
                    <Link
                      className="link-acc"
                      to={`/homework?answer=${item.answer_id}&homework=${item.homework_id}`}
                    >
                      {openLabel(item.status)}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {query.hasNextPage && (
        <Button
          variant="ghost"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Загружаем…' : 'Загрузить ещё'}
        </Button>
      )}
    </div>
  );
}
