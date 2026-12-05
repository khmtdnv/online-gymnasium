import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { useSession } from '../features/auth/session-context';
import { StudentDay, dayTitle, rubles, studyPeriodLabel } from '../features/dashboard/student-day';
import { TeacherDay } from '../features/dashboard/teacher-day';
import {
  formatNotificationTime,
  notificationCategory,
} from '../features/notifications/notification-row';
import { schoolDay } from '../features/schedule/school-dates';
import { useFeatures } from '../lib/api/context';
import type { CurrentUser } from '../lib/api/contracts';

/** Экран администратора: макета в архиве нет — действующий вид в общем стиле. */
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
            {adminName ? `Здравствуйте, ${adminName}. ` : ''}Спокойный ритм. Ясные задачи — расписание,
            расчёты и документы в работающих сервисах.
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

/**
 * Экран родителя по макету p01: выбор ребёнка, оплата и уведомления.
 * Куратор, справки, расписание и ДЗ ребёнка опущены — для них нет контракта API.
 */
function ParentDay() {
  const { billing, notifications } = useFeatures();
  const today = schoolDay();
  const students = useQuery({
    queryKey: ['parent-day-students'],
    queryFn: ({ signal }) => billing.students(signal),
  });
  const [selection, setSelection] = useState('');
  const studentId = selection || students.data?.[0]?.id || '';
  const billingLink = studentId ? `/billing?student_id=${encodeURIComponent(studentId)}` : '/billing';
  const orders = useQuery({
    queryKey: ['parent-day-orders', studentId],
    enabled: studentId !== '',
    queryFn: ({ signal }) => billing.orders(studentId, 0, signal),
  });
  const unpaid = orders.data?.find((order) => order.status === 'unpaid');
  const notifs = useQuery({
    queryKey: ['parent-day-notifications'],
    queryFn: ({ signal }) => notifications.list(0, signal),
  });

  return (
    <div className="parent-day">
      <header className="head">
        <div className="clock-info">
          <span className="label">Родительский контроль</span>
          <h1 className="page-title">Личный кабинет родителя</h1>
          <small>{dayTitle(today)}</small>
        </div>
        {(students.data?.length ?? 0) > 1 && (
          <div className="day-child-switch" role="group" aria-label="Выбор ребёнка">
            {students.data?.map((child) => (
              <button
                type="button"
                key={child.id}
                aria-pressed={child.id === studentId}
                className={`day-child-tab${child.id === studentId ? ' is-active' : ''}`}
                onClick={() => setSelection(child.id)}
              >
                <span className="day-child-dot" aria-hidden="true" />
                {child.name}
              </button>
            ))}
          </div>
        )}
      </header>
      {students.isError && (
        <Alert tone="error">
          <p>Не удалось загрузить список детей. Раздел оплаты открывается напрямую.</p>
          <Button
            variant="secondary"
            disabled={students.isFetching}
            onClick={() => void students.refetch()}
          >
            {students.isFetching ? 'Загружаем…' : 'Повторить'}
          </Button>
        </Alert>
      )}
      {students.data?.length === 0 && <Alert>Нет связанных учеников для оплаты.</Alert>}
      {orders.isError && (
        <Alert tone="error">
          <p>
            Не удалось загрузить счета. <Link to={billingLink}>Открыть раздел оплаты</Link>
          </p>
          <Button
            variant="secondary"
            disabled={orders.isFetching}
            onClick={() => void orders.refetch()}
          >
            {orders.isFetching ? 'Загружаем…' : 'Повторить'}
          </Button>
        </Alert>
      )}
      <div className="day-grid parent-grid">
        <div className="parent-main">
          {orders.data &&
            (unpaid ? (
              <section className="focus parent-invoice" aria-labelledby="day-invoice-heading">
                <div className="focus-top">
                  <span className="label">Счёт выставлен к оплате</span>
                  <span className="chip">{studyPeriodLabel(unpaid.study_month, unpaid.period_type)}</span>
                </div>
                <h2 className="focus-strong" id="day-invoice-heading">
                  {rubles(unpaid.amount_kopecks)}
                </h2>
                <p className="focus-note">
                  Оплата обучения проходит через защищённый шлюз ЮKassa. Статус платежа, чек и
                  история — в разделе «Оплата и биллинг».
                </p>
                <div className="focus-actions">
                  {unpaid.payment?.status === 'pending' && unpaid.payment.confirmation_url ? (
                    <a
                      className="button button-primary"
                      href={unpaid.payment.confirmation_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Продолжить оплату в ЮKassa
                    </a>
                  ) : (
                    <Link className="button button-primary" to={billingLink}>
                      Перейти к оплате
                    </Link>
                  )}
                  <Link className="link-acc" to={billingLink}>
                    История платежей →
                  </Link>
                </div>
              </section>
            ) : (
              <section className="focus parent-invoice" aria-labelledby="day-invoice-heading">
                <span className="label">Оплата обучения</span>
                <h2 className="focus-strong" id="day-invoice-heading">
                  Счетов к оплате нет
                </h2>
                <p className="focus-note">
                  Новых счетов нет. История платежей и квитанции — в разделе оплаты.
                </p>
                <div className="focus-actions">
                  <Link className="link-acc" to={billingLink}>
                    История платежей →
                  </Link>
                </div>
              </section>
            ))}
          <section className="sec day-notifications" aria-labelledby="day-notif-heading">
            <h2 className="label" id="day-notif-heading">Уведомления</h2>
            <div className="sec-head-right">
              <Link to="/notifications" className="link-acc">
                Все уведомления →
              </Link>
            </div>
            {notifs.isPending && <p role="status">Загружаем уведомления…</p>}
            {notifs.isError && (
              <Alert tone="error">
                <p>Не удалось загрузить уведомления.</p>
                <Button
                  variant="secondary"
                  disabled={notifs.isFetching}
                  onClick={() => void notifs.refetch()}
                >
                  {notifs.isFetching ? 'Загружаем…' : 'Повторить'}
                </Button>
              </Alert>
            )}
            {notifs.data && !notifs.data.length && <p className="sec-note">Новых уведомлений нет.</p>}
            <div className="day-notif-list">
              {notifs.data?.slice(0, 3).map((item) => (
                <article className="day-notif" key={item.id}>
                  <div className="day-notif-meta">
                    <span className="chip">{notificationCategory(item.link)}</span>
                    <time dateTime={item.created_at} className="num">
                      {formatNotificationTime(item.created_at)}
                    </time>
                  </div>
                  <strong>{item.title}</strong>
                  <p>{item.body}</p>
                  <Link className="link-acc" to={item.link}>
                    Открыть →
                  </Link>
                </article>
              ))}
            </div>
          </section>
        </div>
        <aside className="day-sidecol">
          <section className="day-diary s-block" aria-labelledby="day-diary-heading">
            <span className="label" id="day-diary-heading">Дневник ребёнка</span>
            <p>Оценки за уроки, посещаемость и сводка по четвертям.</p>
            <Link
              to={{
                pathname: '/diary',
                search: studentId ? `?student_id=${encodeURIComponent(studentId)}` : '',
              }}
              className="link-acc"
            >
              Открыть
            </Link>
          </section>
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
