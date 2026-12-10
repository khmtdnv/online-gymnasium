import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { addSchoolDays, formatSchoolDay } from '../schedule/school-dates';

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
function dateLabel(day: string) {
  return formatSchoolDay(day, { weekday: 'long', year: 'numeric' });
}

export function StudentMiniCalendar({
  today,
  marks,
}: {
  today: string;
  marks: ReadonlySet<string>;
}) {
  const [offset, setOffset] = useState(0);
  const first = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  first.setUTCMonth(first.getUTCMonth() + offset);
  const firstDay = first.toISOString().slice(0, 10);
  const start = (first.getUTCDay() + 6) % 7;
  const size = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const caption = formatSchoolDay(firstDay, { day: undefined, year: 'numeric' });
  return (
    <section className="og-st-panel og-st-calendar" aria-label="Календарь">
      <header>
        <h2>{caption}</h2>
        <div className="og-st-calendar-controls">
          <button
            type="button"
            className="og-st-edge"
            onClick={() => setOffset((n) => n - 1)}
            aria-label="Предыдущий месяц"
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="og-st-edge"
            onClick={() => setOffset((n) => n + 1)}
            aria-label="Следующий месяц"
          >
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="og-st-calendar-grid" aria-label={caption}>
        {weekdays.map((d) => (
          <span className="og-st-weekday" key={d}>
            {d}
          </span>
        ))}
        {Array.from({ length: start }, (_, i) => (
          <span key={`blank-${i}`} aria-hidden="true" />
        ))}
        {Array.from({ length: size }, (_, i) => {
          const day = addSchoolDays(firstDay, i);
          const marked = marks.has(day);
          return (
            <Link
              key={day}
              to={`/schedule?day=${day}`}
              className={marked ? 'og-st-calendar-mark' : undefined}
              aria-current={day === today ? 'date' : undefined}
              aria-label={`${dateLabel(day)}${marked ? ' — есть урок или срок сдачи' : ''}`}
            >
              {i + 1}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
