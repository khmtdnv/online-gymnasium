import { addSchoolDays, formatSchoolDay, schoolDay } from '../schedule/school-dates';
import type { DiaryLessonSlot, DiaryWeek } from './api';
import { absenceReasonLabel, gradeKindLabel, homeworkStatusLabel } from './labels';

const WEEKDAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] as const;

/** Сетка недели дневника: шесть школьных дней от понедельника week_start. */
export function WeekGrid({ week }: { week: DiaryWeek }) {
  const days = Array.from({ length: 6 }, (_, index) => {
    const date = addSchoolDays(week.week_start, index);
    return {
      date,
      weekday: WEEKDAY_NAMES[index],
      lessons: week.lessons.filter((lesson) => lesson.date === date),
    };
  });
  return (
    <>
      {days.map((day) => (
        <DayBlock key={day.date} date={day.date} weekday={day.weekday} lessons={day.lessons} />
      ))}
    </>
  );
}

/** День недели блоком: заголовок с датой и строки уроков (макет diary.html). */
function DayBlock({
  date,
  weekday,
  lessons,
}: {
  date: string;
  weekday: string;
  lessons: DiaryLessonSlot[];
}) {
  const isToday = date === schoolDay();
  return (
    <section className="day-block" data-date={date}>
      <div className="day-head">
        <span className="label num">
          {weekday} {formatSchoolDay(date)}
        </span>
        {isToday && (
          <span className="day-today">
            <i aria-hidden="true" />
            Сегодня
          </span>
        )}
      </div>
      {lessons.length === 0 && <p className="no-lessons">Нет уроков</p>}
      {lessons.map((lesson) => (
        <LessonRow key={lesson.lesson_id} lesson={lesson} />
      ))}
    </section>
  );
}

/** Урок строкой: предмет, домашнее задание и отметка справа. */
function LessonRow({ lesson }: { lesson: DiaryLessonSlot }) {
  const subjectName = lesson.subject_name ?? `Предмет ${lesson.subject_id}`;
  if (lesson.status === 'canceled') {
    return (
      <div className="day-lesson is-canceled" data-testid={`lesson-${lesson.lesson_id}`}>
        <span className="l-subject">{subjectName}</span>
        <span className="l-hw">—</span>
        <span className="l-mark">
          <span className="chip">Урок отменён</span>
        </span>
      </div>
    );
  }
  return (
    <div className="day-lesson" data-testid={`lesson-${lesson.lesson_id}`}>
      <span className="l-subject">{subjectName}</span>
      <span className="l-notes">
        <span className="l-hw">
          {lesson.homework_status
            ? `${homeworkStatusLabel[lesson.homework_status]}${
                lesson.homework_grade != null ? ` — ${lesson.homework_grade}` : ''
              }`
            : '—'}
        </span>
        {lesson.attendance !== 'present' && (
          <span className="l-att">
            {lesson.attendance === 'absent' ? 'не был' : 'не отмечено'}
            {lesson.absence_reason && ` (${absenceReasonLabel[lesson.absence_reason]})`}
          </span>
        )}
      </span>
      <span className="l-mark">
        {lesson.attendance === 'absent' ? (
          <b className="na num">н</b>
        ) : (
          lesson.grades.length > 0 && (
            <span className="marks">
              {lesson.grades.map(([grade, kind], index) => (
                <span key={index} className="mark">
                  <b className="num">{grade}</b>
                  <small>({gradeKindLabel[kind]})</small>
                </span>
              ))}
            </span>
          )
        )}
      </span>
    </div>
  );
}
