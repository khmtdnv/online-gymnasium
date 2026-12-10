import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { useSession } from '../features/auth/session-context';
import { addSchoolDays, formatSchoolDay } from '../features/schedule/school-dates';
import type { DiarySummary } from '../features/diary/api';
import { DynamicsTable, QuarterSummary } from '../features/diary/quarter-summary';
import { WeekGrid } from '../features/diary/week-grid';
import { useFeatures } from '../lib/api/context';
import { explainError } from '../lib/api/errors';

const QUARTERS = [1, 2, 3, 4] as const;
const QUARTER_ROMAN = ['', 'I', 'II', 'III', 'IV'] as const;

export default function DiaryPage() {
  const { state } = useSession();
  if (state.status !== 'authenticated') return null;
  const { role } = state.user;
  if (role !== 'student' && role !== 'parent')
    return <Alert>Дневник доступен ученикам и родителям.</Alert>;
  return <Diary role={role} />;
}

/** Режимы: ученик читает свои данные, родитель — выбранного ребёнка. */
function Diary({ role }: { role: 'student' | 'parent' }) {
  const { diary, billing } = useFeatures();
  const [searchParams, setSearchParams] = useSearchParams();
  const progress = role === 'student' && searchParams.get('view') === 'progress';
  const [childSelection, setChildSelection] = useState(searchParams.get('student_id') ?? '');
  const [week, setWeek] = useState<string | undefined>(undefined);
  const [quarterOverride, setQuarterOverride] = useState<number | null>(null);

  const children = useQuery({
    queryKey: ['diary-children'],
    enabled: role === 'parent',
    queryFn: ({ signal }) => billing.students(signal),
  });
  const studentId =
    role === 'parent'
      ? children.data?.some((child) => child.id === childSelection)
        ? childSelection
        : children.data?.[0]?.id || ''
      : undefined;

  const weekQuery = useQuery({
    queryKey: ['diary', week, studentId],
    // Родителю нужен student_id: ждём список детей, чтобы не слать запрос без него.
    enabled: role !== 'parent' || studentId !== '',
    queryFn: ({ signal }) => diary.getDiaryWeek(week, studentId || undefined, signal),
  });

  // Четверть дефолтной (якорной) недели — опорная «текущая» четверть страницы:
  // «предварительно» помечается только она, навигация по неделям метку не сдвигает.
  const [currentQuarter, setCurrentQuarter] = useState<number | null>(null);
  useEffect(() => {
    if (week === undefined && weekQuery.data) setCurrentQuarter(weekQuery.data.quarter);
  }, [week, weekQuery.data]);

  // Динамика: средние всех четвертей учебного года рядом (спецификация дневника).
  const summaries = useQuery({
    queryKey: ['diary-summaries', studentId],
    enabled: currentQuarter !== null,
    queryFn: async ({ signal }) => {
      const list = await Promise.all(
        QUARTERS.map((quarter) => diary.getDiarySummary(quarter, studentId || undefined, signal)),
      );
      return Object.fromEntries(QUARTERS.map((quarter, index) => [quarter, list[index]])) as Record<
        number,
        DiarySummary
      >;
    },
  });

  const data = weekQuery.data;
  const selectedQuarter = quarterOverride ?? data?.quarter ?? null;
  const summary =
    selectedQuarter === data?.quarter
      ? data?.summary
      : selectedQuarter !== null
        ? summaries.data?.[selectedQuarter]
        : undefined;

  function switchChild(childId: string) {
    setChildSelection(childId);
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('student_id', childId);
        return next;
      },
      { replace: true },
    );
    setWeek(undefined);
    setQuarterOverride(null);
  }

  return (
    <div className="diary-page">
      <header className="page-head">
        <div>
          {data && (
            <span className="label page-kicker num">{QUARTER_ROMAN[data.quarter]} четверть</span>
          )}
          <h1 className="page-title">{progress ? 'Мой прогресс' : 'Дневник'}</h1>
          {progress && (
            <Link className="link-acc" to="/diary">
              К учебной неделе
            </Link>
          )}
        </div>
        {data && !progress && (
          <div className="page-side">
            <WeekNavigation weekStart={data.week_start} onChange={setWeek} />
          </div>
        )}
      </header>
      {role === 'parent' && (
        <div className="diary-parent-bar">
          {children.isPending && <p role="status">Загружаем список детей…</p>}
          {children.isError && (
            <Alert tone="error">
              Не удалось загрузить список детей.{' '}
              <Button
                variant="secondary"
                disabled={children.isFetching}
                onClick={() => void children.refetch()}
              >
                Повторить
              </Button>
            </Alert>
          )}
          {children.data?.length === 0 && <Alert>Нет связанных учеников.</Alert>}
          {(children.data?.length ?? 0) > 1 && (
            <div className="day-child-switch" role="group" aria-label="Выбор ребёнка">
              {children.data?.map((child) => (
                <button
                  type="button"
                  key={child.id}
                  aria-pressed={child.id === studentId}
                  className={`day-child-tab${child.id === studentId ? ' is-active' : ''}`}
                  onClick={() => switchChild(child.id)}
                >
                  <span className="day-child-dot" aria-hidden="true" />
                  {child.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {weekQuery.isPending && <p role="status">Загружаем дневник…</p>}
      {weekQuery.isError && (
        <Alert tone="error">
          {explainError(weekQuery.error)}{' '}
          <Button
            variant="secondary"
            disabled={weekQuery.isFetching}
            onClick={() => void weekQuery.refetch()}
          >
            Повторить
          </Button>
        </Alert>
      )}
      {data && (
        <>
          {data.demo_cutoff && (
            <p className="diary-cutoff" role="note">
              Демо-срез на дату {formatSchoolDay(data.demo_cutoff)}
            </p>
          )}
          <div className="diary-grid" data-testid="diary-grid">
            <div className="days-col">
              {!progress && (
                <section className="days" aria-label="Учебная неделя">
                  <WeekGrid week={data} />
                </section>
              )}
              {progress && summaries.isPending && <p role="status">Загружаем динамику…</p>}
              {progress && summaries.isError && (
                <Alert tone="error">
                  Не удалось загрузить динамику.{' '}
                  <Button type="button" onClick={() => void summaries.refetch()}>
                    Повторить
                  </Button>
                </Alert>
              )}
              {summary && summaries.data && (
                <DynamicsTable dynamics={QUARTERS.map((quarter) => summaries.data![quarter])} />
              )}
            </div>
            <aside className="side-col" aria-label="Сводка четверти">
              <h2 className="summary-title">Сводка четверти</h2>
              <div className="diary-summary-bar">
                <label className="diary-quarter-select">
                  Четверть сводки
                  <select
                    value={selectedQuarter ?? data.quarter}
                    onChange={(event) => setQuarterOverride(Number(event.target.value))}
                  >
                    {QUARTERS.map((quarter) => (
                      <option key={quarter} value={quarter}>
                        {quarter}
                        {quarter === currentQuarter ? ' (текущая)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {summary ? (
                <QuarterSummary
                  summary={summary}
                  isCurrentQuarter={selectedQuarter === currentQuarter}
                />
              ) : summaries.isError ? (
                <Alert tone="error">
                  Не удалось загрузить сводку четверти.{' '}
                  <Button
                    variant="secondary"
                    disabled={summaries.isFetching}
                    onClick={() => void summaries.refetch()}
                  >
                    Повторить
                  </Button>
                </Alert>
              ) : (
                <p role="status">Загружаем сводку…</p>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function WeekNavigation({
  weekStart,
  onChange,
}: {
  weekStart: string;
  onChange: (week: string | undefined) => void;
}) {
  const shortDate = (day: string) => formatSchoolDay(day, { day: '2-digit', month: '2-digit' });
  return (
    <nav className="week-switch diary-nav" aria-label="Переключение недели">
      <button
        type="button"
        className="week-switch-arrow"
        aria-label="Предыдущая неделя"
        onClick={() => onChange(addSchoolDays(weekStart, -7))}
      >
        ‹
      </button>
      <span className="week-range num">
        {shortDate(weekStart)} — {shortDate(addSchoolDays(weekStart, 6))}
      </span>
      <button
        type="button"
        className="week-switch-arrow"
        aria-label="Следующая неделя"
        onClick={() => onChange(addSchoolDays(weekStart, 7))}
      >
        ›
      </button>
      <button type="button" className="week-switch-today" onClick={() => onChange(undefined)}>
        Последняя заполненная
      </button>
    </nav>
  );
}
