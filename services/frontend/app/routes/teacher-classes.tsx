import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { useSession } from '../features/auth/session-context';
import {
  addSchoolDays,
  formatSchoolDay,
  schoolDatetime,
  schoolWeek,
} from '../features/schedule/school-dates';
import { useFeatures } from '../lib/api/context';

export default function TeacherClasses() {
  const { state } = useSession();
  if (state.status !== 'authenticated' || state.user.role !== 'teacher')
    return <Alert>Раздел доступен преподавателю.</Alert>;
  return <ClassRegister />;
}

function ClassRegister() {
  const { schedule, pen } = useFeatures();
  const [week, setWeek] = useState(schoolWeek);
  const [classChoice, setClassChoice] = useState(0);
  const [lessonChoice, setLessonChoice] = useState(0);
  const query = useQuery({
    queryKey: ['my-schedule', week],
    queryFn: ({ signal }) => schedule.getMySchedule(week, signal),
  });
  const all = query.data?.days.flatMap((day) => day.lessons) ?? [];
  const classes = new Map(all.map((row) => [row.class_id, row.class_name]));
  const classId = classes.has(classChoice) ? classChoice : all[0]?.class_id;
  const lessons = all.filter((row) => row.class_id === classId);
  const planned = lessons.filter((row) => row.status !== 'canceled');
  const lesson = planned.find((row) => row.id === lessonChoice) ?? planned[0];
  const roster = useQuery({
    queryKey: ['pen-students', lesson?.id],
    enabled: !!lesson,
    queryFn: ({ signal }) => pen.listStudents(lesson!.id, signal),
  });
  return (
    <div className="og-t-register">
      <header className="og-t-title">
        <div>
          <h1>Классы и журнал</h1>
          <p>Классы из вашего расписания. Состав и записи открываются для выбранного урока.</p>
        </div>
      </header>
      <nav className="og-t-period" aria-label="Неделя журнала">
        <Button variant="ghost" onClick={() => setWeek(addSchoolDays(week, -7))}>
          Предыдущая
        </Button>
        <b>
          {formatSchoolDay(week)} — {formatSchoolDay(addSchoolDays(week, 5))}
        </b>
        <Button variant="ghost" onClick={() => setWeek(addSchoolDays(week, 7))}>
          Следующая
        </Button>
        <Button variant="secondary" onClick={() => setWeek(schoolWeek())}>
          Текущая неделя
        </Button>
      </nav>
      {query.isPending && <p role="status">Загружаем расписание…</p>}
      {query.isError && (
        <Alert tone="error">
          Не удалось загрузить расписание.{' '}
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Повторить
          </Button>
        </Alert>
      )}
      {query.isSuccess && !all.length && (
        <p className="og-t-empty">На этой неделе у вас нет уроков.</p>
      )}
      {!!classes.size && (
        <div className="og-t-register-grid">
          <section aria-labelledby="teacher-register-lessons">
            <h2 id="teacher-register-lessons">Уроки класса</h2>
            <label>
              Класс{' '}
              <select
                className="input"
                value={classId}
                onChange={(event) => {
                  setClassChoice(Number(event.target.value));
                  setLessonChoice(0);
                }}
              >
                {[...classes].map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <ul className="og-t-register-lessons">
              {lessons.map((row) => (
                <li key={row.id}>
                  <div>
                    <Link to={`/lessons/${row.id}`}>{row.subject_name}</Link>
                    <small>
                      {schoolDatetime(row.starts_at)}
                      {row.status === 'canceled' ? ' · Отменён' : ''}
                    </small>
                  </div>
                  {row.status !== 'canceled' && (
                    <Link className="link-acc" to={`/lessons/${row.id}#lesson-journal`}>
                      Открыть журнал
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <aside className="og-t-register-roster" aria-labelledby="teacher-register-roster">
            <h2 id="teacher-register-roster">Состав класса на уроке</h2>
            {lesson ? (
              <>
                <label>
                  Урок{' '}
                  <select
                    className="input"
                    value={lesson.id}
                    onChange={(event) => setLessonChoice(Number(event.target.value))}
                  >
                    {planned.map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.subject_name} · {schoolDatetime(row.starts_at)}
                      </option>
                    ))}
                  </select>
                </label>
                {roster.isPending && <p role="status">Загружаем список…</p>}
                {roster.isError && (
                  <Alert tone="error">
                    Не удалось загрузить состав.{' '}
                    <Button variant="secondary" onClick={() => void roster.refetch()}>
                      Повторить
                    </Button>
                  </Alert>
                )}
                {roster.data?.length === 0 && <p>На уроке нет учеников.</p>}
                {!!roster.data?.length && (
                  <ol>
                    {roster.data.map((row) => (
                      <li key={row.id}>{row.name}</li>
                    ))}
                  </ol>
                )}
              </>
            ) : (
              <p>Нет действующих уроков для выбранного класса и недели.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
