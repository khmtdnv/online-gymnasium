import { Link } from 'react-router';
import type { LessonCardData } from './my-schedule-api';
import { schoolTime } from './school-dates';

/** Урок идёт сейчас — отметка «Сейчас» из макета «Графита» (только вёрстка). */
function isLive(lesson: { starts_at: string; ends_at: string }) {
  const now = Date.now();
  return Date.parse(lesson.starts_at) <= now && now < Date.parse(lesson.ends_at);
}

export function LessonCard({
  lesson,
  compact = false,
  offGrid = false,
}: {
  lesson: LessonCardData;
  compact?: boolean;
  offGrid?: boolean;
}) {
  const canceled = lesson.status === 'canceled';
  return (
    <Link
      to={`/lessons/${lesson.id}`}
      className={`lesson-link${compact ? ' lesson-link--cell' : ' lesson-link--card'}${
        canceled ? ' is-canceled' : ''
      }${offGrid ? ' is-offgrid' : ''}`}
    >
      {/* В сетке время несёт столбец периода; реальное время — только вне сетки
          и в мобильном списке, где колонок нет. */}
      {(offGrid || !compact) && (
        <span className="cell-time num">
          {schoolTime(lesson.starts_at)}–{schoolTime(lesson.ends_at)}
        </span>
      )}
      <span className="cell-subj">{lesson.subject_name}</span>
      <span className="cell-teacher">
        {lesson.teacher_name} · {lesson.class_name}
      </span>
      {!canceled && isLive(lesson) && <span className="cell-live">Сейчас</span>}
      {canceled && <span className="cell-status">Отменён</span>}
    </Link>
  );
}
