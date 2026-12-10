import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { AsyncState } from '../components/async-state';
import { Alert } from '../components/ui/alert';
import { familyPath, useParentFamily } from '../components/parent-family';
import { Button } from '../components/ui/button';
import { NotificationRow, NotificationsEmpty } from '../features/notifications/notification-row';
import { useFeatures } from '../lib/api/context';
import { explainError } from '../lib/api/errors';

const PAGE_SIZE = 50;

/**
 * Полная страница уведомлений:
 * строки с линиями, янтарная точка непрочитанных, отметки и постраничный выбор.
 * Логика запросов, отметок и пагинации прежняя.
 */
export default function NotificationsPage() {
  const { notifications } = useFeatures();
  const family = useParentFamily();
  const [offset, setOffset] = useState(0);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState('');
  const list = useQuery({
    queryKey: ['notifications', offset],
    queryFn: ({ signal }) => notifications.list(offset, signal),
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
  const count = useQuery({
    queryKey: ['notifications-count'],
    queryFn: ({ signal }) => notifications.count(signal),
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
  const refresh = async () => {
    await Promise.all([list.refetch(), count.refetch()]);
  };
  const unreadIds = (list.data ?? []).filter((row) => !row.read_at).map((row) => row.id);
  const markRead = async (id: number) => {
    setPendingId(id);
    setError('');
    try {
      await notifications.markRead(id);
      await refresh();
    } catch (failure) {
      setError(explainError(failure));
    } finally {
      setPendingId(null);
    }
  };
  const markAllShown = async () => {
    setMarkingAll(true);
    setError('');
    try {
      for (const id of unreadIds) await notifications.markRead(id);
      await refresh();
    } catch (failure) {
      setError(explainError(failure));
    } finally {
      setMarkingAll(false);
    }
  };
  const page = Math.floor(offset / PAGE_SIZE) + 1;
  return (
    <div className="notif-page">
      <header className="page-head">
        <div>
          {count.data && (
            <span className="label page-kicker num" role="status">
              Непрочитанных: {count.data.unread}
            </span>
          )}
          <h1 className="page-title">Уведомления</h1>
          {family && <p>Сообщения для вашего аккаунта, независимо от выбранного ребёнка.</p>}
        </div>
        <div className="page-side">
          <button
            type="button"
            className="link-acc notif-mark-all"
            disabled={markingAll || pendingId !== null || !unreadIds.length || list.isFetching}
            onClick={() => {
              void markAllShown();
            }}
          >
            {markingAll ? 'Отмечаем…' : 'Отметить все как прочитанные'}
          </button>
          <span className="page-side-tools">
            <Button
              variant="ghost"
              disabled={list.isFetching || count.isFetching}
              onClick={() => {
                void refresh();
              }}
            >
              Обновить уведомления
            </Button>
            <Link to={familyPath('/', family?.child?.id)} className="notif-back">
              На главную
            </Link>
          </span>
        </div>
      </header>
      {error && <Alert tone="error">{error}</Alert>}
      {count.error && <Alert tone="error">Счётчик недоступен: {explainError(count.error)}</Alert>}
      {list.isPending && <AsyncState state="loading" title="Загружаем уведомления" />}
      {list.error && <Alert tone="error">{explainError(list.error)}</Alert>}
      {list.data?.length === 0 && <NotificationsEmpty />}
      <div className="notif-list">
        {(list.data ?? []).map((row) => (
          <NotificationRow
            key={row.id}
            item={row}
            busy={pendingId !== null || markingAll}
            onMarkRead={(id) => {
              void markRead(id);
            }}
          />
        ))}
      </div>
      <nav className="list-foot notif-pager" aria-label="Постраничный выбор уведомлений">
        <span className="shown num" role="status">
          {list.data && list.data.length > 0
            ? `Показано ${offset + 1}–${offset + list.data.length}`
            : `Страница ${page}`}
        </span>
        <span className="pg">
          <button
            type="button"
            className="pg-btn"
            disabled={offset === 0 || list.isFetching}
            onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          >
            Назад
          </button>
          <span className="pg-cur num" aria-current="page">
            {page}
          </span>
          <button
            type="button"
            className="pg-btn"
            disabled={!list.data || list.data.length < PAGE_SIZE || list.isFetching}
            onClick={() => setOffset(offset + PAGE_SIZE)}
          >
            Дальше
          </button>
        </span>
      </nav>
    </div>
  );
}
