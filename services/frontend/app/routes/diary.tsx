import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { familyPath, useParentFamily } from '../components/parent-family';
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
  const family = useParentFamily();
  if (state.status !== 'authenticated') return null;
  const { role } = state.user;
  if (role !== 'student' && role !== 'parent')
    return <Alert>Дневник доступен ученикам и родителям.</Alert>;
  if (role === 'parent' && !family?.child) {
    return (
      <header className="page-head">
        <h1 className="page-title">Дневник</h1>
      </header>
    );
  }
  return <Diary key={family?.child?.id ?? 'student'} studentId={family?.child?.id} />;
}

function Diary({ studentId }: { studentId?: string }) {
  const { diary } = useFeatures();
  const [searchParams] = useSearchParams();
  const progress = searchParams.get('view') === 'progress';
  const [week, setWeek] = useState<string | undefined>(undefined);
  const [quarterOverride, setQuarterOverride] = useState<number | null>(null);

  const weekQuery = useQuery({
    queryKey: ['diary', week, studentId],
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

  return (
    <div className="diary-page">
      <header className="page-head">
        <div>
          {data && (
            <span className="label page-kicker num">{QUARTER_ROMAN[data.quarter]} четверть</span>
          )}
          <h1 className="page-title">
            {progress ? (studentId ? 'Успеваемость' : 'Мой прогресс') : 'Дневник'}
          </h1>
          {progress && (
            <Link className="link-acc" to={familyPath('/diary', studentId)}>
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
