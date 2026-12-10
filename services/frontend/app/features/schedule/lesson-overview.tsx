import { BookOpen, CalendarDays, Clock3, VideoOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LessonCardData } from './my-schedule-api';
import { formatSchoolDay, schoolDay, schoolTime } from './school-dates';
import './lesson-workspace.css';

function scheduledStage(lesson: LessonCardData, now: number) {
  if (lesson.status === 'canceled') return 'Урок отменён';
  if (now < Date.parse(lesson.starts_at)) return 'Предстоит по расписанию';
  if (now < Date.parse(lesson.ends_at)) return 'Текущее время урока по расписанию';
  return 'Время урока прошло';
}

export function LessonOverview({
  lesson,
  role,
  lessonNumber,
}: {
  lesson: LessonCardData;
  role: 'student' | 'teacher';
  lessonNumber?: number;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const day = formatSchoolDay(schoolDay(new Date(lesson.starts_at)), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const time = `${schoolTime(lesson.starts_at)}–${schoolTime(lesson.ends_at)}`;
  return (
    <header className="og-room-overview">
      <div className="og-room-board">
        <p className="og-room-context">
          <BookOpen size={17} aria-hidden="true" />
          {role === 'teacher' ? 'Пульт преподавателя' : 'Учебная аудитория'}
          {lessonNumber ? ` / урок ${lessonNumber}` : ''}
        </p>
        <h1>{lesson.subject_name}</h1>
        <span className="og-room-stage" data-canceled={lesson.status === 'canceled'}>
          {scheduledStage(lesson, now)}
        </span>
      </div>
      <div className="og-room-facts">
        <dl>
          <div>
            <dt>
              <CalendarDays size={16} aria-hidden="true" /> Дата
            </dt>
            <dd>{day}</dd>
          </div>
          <div>
            <dt>
              <Clock3 size={16} aria-hidden="true" /> Время класса
            </dt>
            <dd>{time} (Екатеринбург)</dd>
          </div>
          <div>
            <dt>Класс</dt>
            <dd>{lesson.class_name}</dd>
          </div>
          {role === 'student' && (
            <div>
              <dt>Преподаватель</dt>
              <dd>{lesson.teacher_name}</dd>
            </div>
          )}
        </dl>
        <p className="og-room-availability">
          <VideoOff size={17} aria-hidden="true" />
          Видеосвязь, чат и общая доска не подключены.
        </p>
      </div>
    </header>
  );
}
