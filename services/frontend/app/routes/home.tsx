import { Link } from 'react-router';
import { useSession } from '../features/auth/session-context';
import { StudentDay } from '../features/dashboard/student-day';
import { ParentDay } from '../features/dashboard/parent-day';
import { TeacherDay } from '../features/dashboard/teacher-day';
import type { CurrentUser } from '../lib/api/contracts';

/** Экран администратора: действующий вид в общем стиле. */
export function HomeContent({ user }: { user: CurrentUser }) {
  const adminName = [user.first_name, user.last_name].filter(Boolean).join(' ');
  const cards = [
    {
      to: '/schedule',
      title: 'Расписание',
      description: 'Планируйте уроки, переносите время и отменяйте занятия.',
      action: 'Открыть день →',
    },
    {
      to: '/workload',
      title: 'Нагрузка класса',
      description: 'Плановые уроки и минуты за выбранный день.',
      action: 'Посмотреть расчёт →',
    },
    {
      to: '/documents',
      title: 'Справки об обучении',
      description: 'Подготовьте справку и скачайте готовый PDF.',
      action: 'Создать справку →',
    },
    {
      to: '/profile',
      title: 'Ваш профиль',
      description: 'Учётная запись, текущая роль и ID пользователя.',
      action: 'Открыть профиль →',
    },
  ];
  return (
    <div className="admin-home">
      <header className="page-head">
        <div>
          <span className="label page-kicker">Операционный центр</span>
          <h1 className="page-title">Онлайн-гимназия</h1>
          <p className="page-sub">
            {adminName ? `Здравствуйте, ${adminName}. ` : ''}Спокойный ритм. Ясные задачи —
            расписание, расчёты и документы в работающих сервисах.
          </p>
        </div>
      </header>
      <h2 className="label admin-section">Что сделаем сегодня?</h2>
      <div className="admin-grid">
        {cards.map(({ to, title, description, action }) => (
          <Link className="admin-card" to={to} key={to}>
            <span className="label">{title}</span>
            <p>{description}</p>
            <b className="link-acc">{action}</b>
          </Link>
        ))}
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
