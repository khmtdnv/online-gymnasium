import { ArrowRight, BarChart3, CalendarDays, ClipboardList, UserRoundCog } from 'lucide-react';
import { Link } from 'react-router';
import { useSession } from '../features/auth/session-context';
import { StudentDay } from '../features/dashboard/student-day';
import { ParentDay } from '../features/dashboard/parent-day';
import { TeacherDay } from '../features/dashboard/teacher-day';
import type { CurrentUser } from '../lib/api/contracts';

const operations = [
  {
    to: '/schedule',
    name: 'Расписание',
    body: 'Создать урок, перенести время или отменить занятие.',
    Icon: CalendarDays,
  },
  {
    to: '/workload',
    name: 'Нагрузка класса',
    body: 'Сверить число уроков и учебные минуты за день.',
    Icon: BarChart3,
  },
  {
    to: '/documents',
    name: 'Справки об обучении',
    body: 'Подготовить справку и скачать готовый PDF.',
    Icon: ClipboardList,
  },
];

export function HomeContent({ user }: { user: CurrentUser }) {
  const adminName = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return (
    <div className="og-a-workbench">
      <header className="og-a-masthead">
        <div>
          <p>Операционный центр</p>
          <h1>Онлайн-гимназия</h1>
        </div>
        <p>
          {adminName ? `Здравствуйте, ${adminName}. ` : ''}Расписание, нагрузка и справки — здесь.
          Управление учётными записями и классами — в отдельном Backoffice.
        </p>
      </header>
      <div className="og-a-index">
        <section className="og-a-ledger" aria-labelledby="ops-daily">
          <h2 id="ops-daily">Учебные операции</h2>
          <ul>
            {operations.map(({ to, name, body, Icon }) => (
              <li key={to}>
                <Link to={to}>
                  <span className="og-a-op-icon">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span>
                    <strong>{name}</strong>
                    <small>{body}</small>
                  </span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <aside className="og-a-staff" aria-labelledby="ops-staff">
          <UserRoundCog size={24} aria-hidden="true" />
          <h2 id="ops-staff">Django Backoffice</h2>
          <p>Пользователи, зачисление, семейные связи и назначения преподавателей.</p>
          <p>
            Платежи и аналитика требуют прав суперпользователя Django. Роль администратора портала
            этих прав не выдаёт.
          </p>
          <a className="button button-secondary" href="/admin/login/">
            Войти как сотрудник
          </a>
        </aside>
      </div>
    </div>
  );
}

export default function Home() {
  const { state } = useSession();
  if (state.status !== 'authenticated') return null;
  if (state.user.role === 'student') return <StudentDay />;
  if (state.user.role === 'teacher') return <TeacherDay />;
  if (state.user.role === 'parent') return <ParentDay />;
  return <HomeContent user={state.user} />;
}
