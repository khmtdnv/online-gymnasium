import { Clock3, Pencil, Plus, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import type { Directory, NamedLesson } from './api';
import { schoolTime } from './school-dates';
import type { SchoolPeriod } from './school-periods';
import { splitByPeriods } from './school-periods';
import { utcDateTime } from './utc';

export function LessonList({
  lessons,
  periods,
  directory,
  onEdit,
  onCancel,
  onCreateAtPeriod,
}: {
  lessons: NamedLesson[];
  directory?: Directory;
  periods: SchoolPeriod[];
  onEdit: (lesson: NamedLesson) => void;
  onCancel: (lesson: NamedLesson) => void;
  onCreateAtPeriod?: (period: SchoolPeriod) => void;
}) {
  const sorted = [...lessons].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  // Без справочника периодов (сбой directory) показываем простой список по времени.
  if (!periods.length)
    return (
      <div className="lesson-list">
        {sorted.map((lesson) => (
          <LessonRow
            key={lesson.id}
            lesson={lesson}
            directory={directory}
            onEdit={onEdit}
            onCancel={onCancel}
          />
        ))}
      </div>
    );
  const { byPeriod, offGrid } = splitByPeriods(sorted, periods);
  return (
    <div className="lesson-list">
      {periods.map((period) => {
        const rows = byPeriod.get(period.number) ?? [];
        return (
          <div className="lesson-period" key={period.number} data-period={period.number}>
            <div className="lesson-period-head">
              <strong>{period.number}-й урок</strong>
              <span>
                {period.start_at}–{period.end_at} · школа
              </span>
            </div>
            {rows.map((lesson) => (
              <LessonRow
                key={lesson.id}
                lesson={lesson}
                directory={directory}
                onEdit={onEdit}
                onCancel={onCancel}
              />
            ))}
            {rows.length === 0 && onCreateAtPeriod && (
              <button
                type="button"
                className="lesson-cell-empty"
                aria-label={`Создать урок в периоде ${period.number}`}
                onClick={() => onCreateAtPeriod(period)}
              >
                <Plus size={15} aria-hidden="true" />
                Создать урок
              </button>
            )}
          </div>
        );
      })}
      {offGrid.length > 0 && (
        <div className="lesson-period lesson-period--offgrid">
          <div className="lesson-period-head">
            <strong>Вне сетки</strong>
            <span>время сохранено</span>
          </div>
          {offGrid.map((lesson) => (
            <LessonRow
              key={lesson.id}
              lesson={lesson}
              offGrid
              directory={directory}
              onEdit={onEdit}
              onCancel={onCancel}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function LessonRow({
  lesson,
  directory,
  offGrid = false,
  onEdit,
  onCancel,
}: {
  lesson: NamedLesson;
  directory?: Directory;
  offGrid?: boolean;
  onEdit: (lesson: NamedLesson) => void;
  onCancel: (lesson: NamedLesson) => void;
}) {
  const subject = directory?.subjects.find((row) => row.id === lesson.subject_id)?.name;
  const className = directory?.classes.find((row) => row.id === lesson.class_id)?.name;
  const canceled = lesson.status === 'canceled';
  return (
    <article className={`card lesson-card${offGrid ? ' lesson-card--offgrid' : ''}`}>
      <div className="lesson-time">
        {schoolTime(lesson.starts_at)}
        <small>{schoolTime(lesson.ends_at)}</small>
      </div>
      <div className="lesson-details">
        <h3>{subject ?? 'Предмет не указан в справочнике'}</h3>
        {offGrid && <p className="lesson-offgrid">вне сетки</p>}
        <p>
          {lesson.teacher_name ?? 'Имя преподавателя недоступно'} ·{' '}
          {className ?? 'Класс не указан в справочнике'}
        </p>
        <p>
          <Clock3 size={14} aria-hidden="true" style={{ display: 'inline' }} />{' '}
          {Math.round((Date.parse(lesson.ends_at) - Date.parse(lesson.starts_at)) / 60000)} мин
          {canceled ? ' · Отменён' : ''}
        </p>
        <details>
          <summary>Технические сведения</summary>
          <p>
            UTC: {utcDateTime(lesson.starts_at)} — {utcDateTime(lesson.ends_at)}
          </p>
          <p>
            Урок {lesson.id} · предмет {lesson.subject_id} · класс {lesson.class_id} · версия{' '}
            {lesson.version}
          </p>
          <p>
            Преподаватель: <code>{lesson.teacher_id}</code>
          </p>
        </details>
      </div>
      <div className="lesson-actions">
        <Button
          variant="secondary"
          disabled={canceled}
          onClick={() => onEdit(lesson)}
          aria-label={`Перенести урок ${lesson.id}`}
        >
          <Pencil size={17} aria-hidden="true" />
          Перенести
        </Button>
        <Button
          variant="ghost"
          disabled={canceled}
          onClick={() => onCancel(lesson)}
          aria-label={`Отменить урок ${lesson.id}`}
        >
          <X size={18} aria-hidden="true" />
          Отменить
        </Button>
      </div>
    </article>
  );
}
