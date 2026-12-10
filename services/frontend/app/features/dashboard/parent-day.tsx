import { useQuery } from '@tanstack/react-query';
import { ArrowDownRight, ArrowRight, Bell, ReceiptText } from 'lucide-react';
import { Link } from 'react-router';
import { familyPath, useParentFamily } from '../../components/parent-family';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { useFeatures } from '../../lib/api/context';
import { formatNotificationTime } from '../notifications/notification-row';
import { addSchoolDays, formatSchoolDay } from '../schedule/school-dates';
import { FolioArtwork } from './parent-cover';
import { rubles, studyPeriodLabel } from './student-day';

export function ParentDay() {
  const family = useParentFamily()!;
  const studentId = family.child?.id;
  const path = (url: string) => familyPath(url, studentId);
  const { billing, diary, notifications } = useFeatures();
  const week = useQuery({
    queryKey: ['diary', undefined, studentId],
    enabled: !!studentId,
    queryFn: ({ signal }) => diary.getDiaryWeek(undefined, studentId, signal),
  });
  const orders = useQuery({
    queryKey: ['billing-orders', studentId, 0],
    enabled: !!studentId,
    queryFn: ({ signal }) => billing.orders(studentId!, 0, signal),
  });
  const notices = useQuery({
    queryKey: ['notifications', 0],
    queryFn: ({ signal }) => notifications.list(0, signal),
  });
  const count = useQuery({
    queryKey: ['notifications-count'],
    queryFn: ({ signal }) => notifications.count(signal),
  });
  const unpaid = orders.data?.find((order) => order.status === 'unpaid');
  const entries =
    week.data?.lessons
      .filter((row) => row.status !== 'canceled' && row.grades.length > 0)
      .toSorted((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))
      .slice(0, 4) ?? [];
  const summaries = week.data?.summary.subject_averages ?? [];
  const gradeCount = summaries.reduce((sum, item) => sum + item.grade_count, 0);
  const average =
    gradeCount > 0
      ? summaries.reduce((sum, item) => sum + item.average * item.grade_count, 0) / gradeCount
      : null;
  return (
    <div className="pf-home">
      <header className="pf-cover">
        <div className="pf-cover-copy">
          <h1>Семейный кабинет</h1>
          <p>
            Оценки, итоги четвертей и счета за обучение
            {family.child ? ` · ${family.child.name}` : ''}
          </p>
          {family.child && (
            <Link className="button button-primary" to={path('/diary')}>
              Открыть дневник <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
        <FolioArtwork />
      </header>
      <div className="pf-home-body">
        <section className="pf-ledger" aria-labelledby="pf-ledger-heading">
          <div className="pf-section-head">
            <div>
              <h2 id="pf-ledger-heading">Дневник недели</h2>
              {week.data && (
                <p>
                  {formatSchoolDay(week.data.week_start, { day: 'numeric', month: 'long' })} —{' '}
                  {formatSchoolDay(addSchoolDays(week.data.week_start, 6), {
                    day: 'numeric',
                    month: 'long',
                  })}
                </p>
              )}
            </div>
            {family.child && (
              <Link className="link-acc" to={path('/diary')}>
                Вся неделя <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </div>
          {!family.child && family.students.isSuccess && (
            <p>После привязки ребёнка здесь появится его дневник.</p>
          )}
          {studentId && week.isPending && <p role="status">Загружаем дневник…</p>}
          {week.isError && (
            <Alert tone="error">
              <p>Не удалось загрузить дневник.</p>
              <Button
                variant="secondary"
                disabled={week.isFetching}
                onClick={() => void week.refetch()}
              >
                Повторить
              </Button>
            </Alert>
          )}
          {week.data && entries.length === 0 && <p>За эту неделю пока нет оценок.</p>}
          {entries.length > 0 && (
            <ul className="pf-grades" aria-label="Недавние оценки">
              {entries.map((row) => (
                <li key={row.lesson_id}>
                  <div>
                    <strong>{row.subject_name ?? `Предмет №${row.subject_id}`}</strong>
                    <small>{formatSchoolDay(row.date, { day: 'numeric', month: 'long' })}</small>
                  </div>
                  <span className="pf-marks">
                    {row.grades.map(([grade, kind]) => (
                      <b key={kind}>{grade}</b>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {week.data && (
            <div className="pf-progress">
              <div>
                <strong>
                  {average === null
                    ? '—'
                    : new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(average)}
                </strong>
                <span>Средний балл за {week.data.quarter}-ю четверть</span>
              </div>
              <Link className="link-acc" to={path('/diary?view=progress')}>
                Сравнить четверти <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>
        <aside className="pf-correspondence" aria-labelledby="pf-correspondence-heading">
          <h2 id="pf-correspondence-heading">Для родителей</h2>
          {studentId && orders.isPending && <p role="status">Загружаем счета…</p>}
          {orders.isError && (
            <Alert tone="error">
              <p>Не удалось загрузить счета.</p>
              <Button
                variant="secondary"
                disabled={orders.isFetching}
                onClick={() => void orders.refetch()}
              >
                Повторить
              </Button>
            </Alert>
          )}
          <Link className="pf-letter" to={path('/billing')}>
            <span className="pf-letter-icon">
              <ReceiptText size={22} aria-hidden="true" />
            </span>
            <span>
              <strong>
                {unpaid
                  ? rubles(unpaid.amount_kopecks)
                  : orders.data
                    ? 'Счетов к оплате нет'
                    : 'Счета и оплата'}
              </strong>
              <small>
                {unpaid ? (
                  <>Перейти к оплате · {studyPeriodLabel(unpaid.study_month, unpaid.period_type)}</>
                ) : (
                  'Счета и история платежей'
                )}
              </small>
            </span>
            <ArrowDownRight size={17} aria-hidden="true" />
          </Link>
          <Link className="pf-letter" to={path('/notifications')}>
            <span className="pf-letter-icon">
              <Bell size={22} aria-hidden="true" />
            </span>
            <span>
              <strong>Уведомления</strong>
              <small>
                {count.data
                  ? `Непрочитанных: ${count.data.unread}`
                  : 'Сообщения для вашего аккаунта'}
              </small>
            </span>
            <ArrowDownRight size={17} aria-hidden="true" />
          </Link>
          {notices.isPending && <p role="status">Загружаем уведомления…</p>}
          {notices.isError && (
            <Alert tone="error">
              <p>Не удалось загрузить уведомления.</p>
              <Button
                variant="secondary"
                disabled={notices.isFetching}
                onClick={() => void notices.refetch()}
              >
                Повторить
              </Button>
            </Alert>
          )}
          {notices.data?.slice(0, 3).map((item) => (
            <article className="pf-note" key={item.id}>
              <time dateTime={item.created_at}>{formatNotificationTime(item.created_at)}</time>
              <strong>{item.title}</strong>
              <p>{item.body}</p>
            </article>
          ))}
        </aside>
      </div>
    </div>
  );
}
