import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../../components/ui/button';
import { useFeatures } from '../../lib/api/context';
import { schoolDatetime } from '../schedule/school-dates';
import { reviewLabels as labels, reviewPath, TeacherReviewDesk } from './teacher-review-desk';

type QueueSort = 'new' | 'old';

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
  const valid = (value: number) => Number.isSafeInteger(value) && value > 0 && value <= 2147483647;
  if (params.has('answer') || params.has('homework')) {
    if (!valid(answerId) || !valid(homeworkId))
      return (
        <section>
          <h1>Некорректный номер работы</h1>
          <Link to="/homework">К очереди проверки</Link>
        </section>
      );
    const current = allItems.find(
      (row) => row.answer_id === answerId && row.homework_id === homeworkId,
    );
    const next =
      allItems.find(
        (row) =>
          row.answer_id !== answerId &&
          row.status === 'submitted' &&
          row.homework_id === homeworkId,
      ) ?? allItems.find((row) => row.answer_id !== answerId && row.status === 'submitted');
    return (
      <TeacherReviewDesk
        homeworkId={homeworkId}
        answerId={answerId}
        current={current}
        next={next}
        history={params.get('view') === 'history'}
      />
    );
  }
  const openLabel = (status: string) => (status === 'submitted' ? 'Проверить →' : 'Открыть →');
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
        <Button variant="ghost" disabled={query.isFetching} onClick={() => void query.refetch()}>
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
      {query.isSuccess && !items.length && (
        <p className="reviews-none">В загруженных работах ничего не найдено.</p>
      )}
      {!!items.length && (
        <>
          <p className="result num">
            {items.length} {items.length === 1 ? 'работа' : 'работ'} ·{' '}
            {filter === 'all' ? 'все статусы' : labels[filter]}
            {query.hasNextPage && ' · показаны загруженные'}
          </p>
          <div className="og-t-queue-scroll" role="region" aria-label="Реестр работ" tabIndex={0}>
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
                      <Link className="link-acc" to={reviewPath(item.homework_id, item.answer_id)}>
                        {openLabel(item.status)}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
