import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { Alert } from '../components/ui/alert';
import { useSession } from '../features/auth/session-context';
import { PenCanvas } from '../features/pen/pen-canvas';
import { useFeatures } from '../lib/api/context';
import { explainError } from '../lib/api/errors';
import { schoolDatetime } from '../features/schedule/school-dates';

function studentsLabel(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const word =
    mod10 === 1 && mod100 !== 11
      ? 'ученик'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'ученика'
        : 'учеников';
  return `${count} ${word}`;
}

/**
 * Умная ручка: полноэкранная композиция
 * без рельса, верхняя планка со статусом связи и очередью штрихов.
 * Логика выбора урока и ученика прежняя.
 */
export default function PenPage() {
  const { state } = useSession();
  const { pen, schedule } = useFeatures();
  const lessonId = Number(useParams().lessonId);
  const valid = Number.isInteger(lessonId) && lessonId > 0 && lessonId <= 2147483647;
  const teacher = state.status === 'authenticated' && state.user.role === 'teacher';
  const student = state.status === 'authenticated' && state.user.role === 'student';
  const [selected, setSelected] = useState('');
  const students = useQuery({
    queryKey: ['pen-students', lessonId],
    enabled: valid && teacher,
    queryFn: ({ signal }) => pen.listStudents(lessonId, signal),
  });
  // Строка «предмет · дата» в планке — витрина: сбой чтения урока не должен
  // прятать само полотно, поэтому ошибки здесь не показываем.
  const lesson = useQuery({
    queryKey: ['pen-lesson', lessonId],
    enabled: valid && (teacher || student),
    queryFn: ({ signal }) => schedule.getLessonView(lessonId, signal),
    retry: false,
  });
  if (!valid) return <Alert tone="error">Некорректный урок.</Alert>;
  if (!teacher && !student) return <Alert>Ручка доступна ученику и преподавателю.</Alert>;
  const studentId =
    student && state.status === 'authenticated'
      ? state.user.id
      : (students.data?.find((row) => row.id === selected)?.id ?? students.data?.[0]?.id);
  const title = lesson.data
    ? `Умная ручка · ${lesson.data.lesson.subject_name} · ${schoolDatetime(lesson.data.lesson.starts_at)}`
    : 'Умная ручка';
  const picker: ReactNode = teacher ? (
    <section className="pen-picker" aria-label="Состав класса">
      <h2 className="label">Состав класса</h2>
      <p className="pen-picker-note">
        {students.data
          ? students.data.length
            ? `Выберите ученика · ${studentsLabel(students.data.length)}`
            : 'В классе нет учеников'
          : 'Кто пишет на этом уроке'}
      </p>
      <label className="pen-picker-label">
        Ученик{' '}
        <select
          className="input"
          value={studentId ?? ''}
          onChange={(event) => setSelected(event.target.value)}
          disabled={!students.data?.length}
        >
          {!students.data?.length && <option value="">Нет доступных учеников</option>}
          {students.data?.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </select>
      </label>
      {students.isPending && <p role="status">Загружаем состав класса…</p>}
      {students.isError && <Alert tone="error">{explainError(students.error)}</Alert>}
    </section>
  ) : null;
  if (studentId) {
    return (
      <PenCanvas
        key={`${lessonId}:${studentId}`}
        lessonId={lessonId}
        studentId={studentId}
        readonly={teacher}
        title={title}
        aside={picker}
        lessonInfo={lesson.data ? 'available' : lesson.isPending ? 'loading' : 'unavailable'}
      />
    );
  }
  return (
    <div className="pen">
      <header className="pen-top">
        <Link className="link-acc pen-back" to={`/lessons/${lessonId}`}>
          ‹ К уроку
        </Link>
        <span className="label pen-title">{title}</span>
      </header>
      <div className="pen-main">{picker}</div>
    </div>
  );
}
