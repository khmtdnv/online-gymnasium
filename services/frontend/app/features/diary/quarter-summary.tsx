import { Link } from 'react-router';
import { familyPath, useParentFamily } from '../../components/parent-family';
import { formatSchoolDay } from '../schedule/school-dates';
import type { DiarySummary } from './api';
import { absenceReasonLabel } from './labels';

const QUARTERS = [1, 2, 3, 4] as const;

/** Средний балл четверти: взвешенное среднее предметных средних. */
function quarterAverage(summary: DiarySummary): number | null {
  const grades = summary.subject_averages.reduce((sum, subject) => sum + subject.grade_count, 0);
  if (grades === 0) return null;
  return (
    summary.subject_averages.reduce(
      (sum, subject) => sum + subject.average * subject.grade_count,
      0,
    ) / grades
  );
}

/** Крупная цифра сводки: запятая, без лишних нулей («4,5», «4,25»). */
const formatAverage = (value: number) =>
  value
    .toFixed(2)
    .replace(/\.?0+$/, '')
    .replace('.', ',');

/**
 * Сводка четверти дневника: средний балл и легенда четвертных оценок,
 * средние по предметам («предварительно» для текущей четверти — среднее
 * вместо округления), пропуски с причинами. Прочерк вместо данных, нулей нет.
 */
export function QuarterSummary({
  summary,
  isCurrentQuarter,
}: {
  summary: DiarySummary;
  isCurrentQuarter: boolean;
}) {
  const average = quarterAverage(summary);
  const gradeCounts = [5, 4, 3].map(
    (grade) => summary.subject_averages.filter((subject) => subject.quarter_grade === grade).length,
  );
  const family = useParentFamily();
  const excused = summary.absences.filter((absence) => absence.reason === 'excused').length;
  return (
    <div className="diary-summary summary" data-testid="diary-summary">
      <h3 className="summary-quarter">
        Четверть {summary.quarter} (
        {formatSchoolDay(summary.quarter_from, { day: 'numeric', month: 'short' })} —{' '}
        {formatSchoolDay(summary.quarter_to, { day: 'numeric', month: 'short' })})
        {isCurrentQuarter && ' — текущая'}
      </h3>
      <div className="avg">
        <span className="label">Средний балл</span>
        <b className="num">{average === null ? '—' : formatAverage(average)}</b>
      </div>
      {summary.subject_averages.length > 0 ? (
        <>
          <ul className="legend">
            <li>
              <span>Отлично</span>
              <b className="num">{gradeCounts[0]}</b>
            </li>
            <li>
              <span>Хорошо</span>
              <b className="num">{gradeCounts[1]}</b>
            </li>
            <li>
              <span>Удовлетворительно</span>
              <b className="num">{gradeCounts[2]}</b>
            </li>
          </ul>
          <div className="diary-table-wrap">
            <table className="diary-summary-table">
              <thead>
                <tr>
                  <th scope="col">Предмет</th>
                  <th scope="col">Средняя</th>
                  <th scope="col">Четвертная</th>
                  <th scope="col">Оценок</th>
                </tr>
              </thead>
              <tbody>
                {summary.subject_averages.map((subject) => (
                  <tr key={subject.subject_id}>
                    <th scope="row">Предмет {subject.subject_id}</th>
                    <td>{subject.average.toFixed(2)}</td>
                    <td className={`quarter-grade-${subject.quarter_grade}`}>
                      {isCurrentQuarter ? (
                        <>
                          {subject.average.toFixed(2)} <small>(предварительно)</small>
                        </>
                      ) : (
                        subject.quarter_grade
                      )}
                    </td>
                    <td>{subject.grade_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p>Нет оценок за эту четверть. Это не нулевая успеваемость.</p>
      )}
      <p className="misses">
        Пропуски: <b className="num">{summary.absences.length}</b>
        {excused > 0 && (
          <>
            {' '}
            (уважительная <b className="num">{excused}</b>)
          </>
        )}
      </p>
      {summary.absences.length > 0 && (
        <div className="diary-absences">
          <h4>Пропуски с причинами</h4>
          <ul>
            {summary.absences.map((absence, index) => (
              <li key={index}>
                {formatSchoolDay(absence.lesson_date, { day: 'numeric', month: 'short' })} —{' '}
                {absenceReasonLabel[absence.reason] ?? absence.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Link className="link-acc" to={familyPath('/billing', family?.child?.id)}>
        Оплата и биллинг →
      </Link>
    </div>
  );
}

/** «Динамика»: средние всех четвертей рядом, по одной строке на предмет. */
export function DynamicsTable({ dynamics }: { dynamics: DiarySummary[] }) {
  const subjects = new Set<number>();
  for (const quarter of dynamics) {
    for (const subject of quarter.subject_averages) subjects.add(subject.subject_id);
  }
  const rows = [...subjects].map((subjectId) => ({
    subjectId,
    cells: QUARTERS.map((_, index) => {
      const subject = dynamics[index]?.subject_averages.find((row) => row.subject_id === subjectId);
      return subject ? subject.average.toFixed(2) : '—';
    }),
  }));
  return (
    <div className="diary-dynamics" data-testid="diary-dynamics">
      <h4>Динамика средних по четвертям</h4>
      {rows.length > 0 ? (
        <div className="diary-table-wrap">
          <table className="diary-summary-table diary-dynamics-table">
            <thead>
              <tr>
                <th scope="col">Предмет</th>
                {QUARTERS.map((quarter) => (
                  <th key={quarter} scope="col">
                    {quarter} четв.
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.subjectId}>
                  <th scope="row">Предмет {row.subjectId}</th>
                  {row.cells.map((cell, index) => (
                    <td key={index}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Оценок за учебный год пока нет.</p>
      )}
    </div>
  );
}
