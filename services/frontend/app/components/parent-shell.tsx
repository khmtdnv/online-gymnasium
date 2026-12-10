import { Check, LogOut, UserRound } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { familyPath, ParentFamily, useParentFamily } from './parent-family';
import './parent-folio.css';

const chapters = [
  { path: '/', title: 'Главная' },
  { path: '/diary', title: 'Дневник' },
  { path: '/diary?view=progress', title: 'Успеваемость' },
  { path: '/billing', title: 'Счета и оплата' },
  { path: '/notifications', title: 'Уведомления' },
];

export function ParentShell(props: {
  children: ReactNode;
  notificationControl?: ReactNode;
  onLogout: () => Promise<void>;
}) {
  return (
    <ParentFamily>
      <Folio {...props} />
    </ParentFamily>
  );
}

function Folio({
  children,
  notificationControl,
  onLogout,
}: {
  children: ReactNode;
  notificationControl?: ReactNode;
  onLogout: () => Promise<void>;
}) {
  const family = useParentFamily()!;
  const { pathname, search } = useLocation();
  const active =
    pathname === '/diary' && new URLSearchParams(search).get('view') === 'progress'
      ? '/diary?view=progress'
      : pathname;
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const path = (url: string) => familyPath(url, family.child?.id);
  return (
    <div className="p-folio-theme p-folio-shell">
      <header className="pf-binding">
        <Link to={path('/')} className="pf-brand">
          <img src="/v2/book.svg" width="40" height="40" alt="" /> Онлайн гимназия
        </Link>
        <div className="pf-tools">
          {notificationControl}
          <Link to={path('/profile')} aria-label="Профиль">
            <UserRound size={20} aria-hidden="true" />
          </Link>
          <button
            type="button"
            aria-label="Выйти"
            disabled={leaving}
            onClick={async () => {
              setLeaving(true);
              setFailed(false);
              try {
                await onLogout();
              } catch {
                setFailed(true);
              } finally {
                setLeaving(false);
              }
            }}
          >
            <LogOut size={19} aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="pf-book">
        <nav className="pf-chapters" aria-label="Разделы родительского кабинета">
          {chapters.map(({ path: url, title }) => (
            <Link key={url} to={path(url)} aria-current={active === url ? 'page' : undefined}>
              {title}
            </Link>
          ))}
        </nav>
        {failed && <Alert tone="error">Не удалось выйти. Попробуйте ещё раз.</Alert>}
        {family.students.isPending && (
          <p className="pf-family" role="status">
            Загружаем список детей…
          </p>
        )}
        {family.students.isError && (
          <Alert tone="error">
            <p>Не удалось загрузить список детей.</p>
            <Button
              variant="secondary"
              disabled={family.students.isFetching}
              onClick={() => void family.students.refetch()}
            >
              Повторить
            </Button>
          </Alert>
        )}
        {family.students.data?.length === 0 && (
          <p className="pf-family">К вашему аккаунту пока не привязаны ученики.</p>
        )}
        {pathname !== '/billing' && family.child && (
          <div className="pf-family" role="group" aria-label="Выбор ребёнка">
            <span className="pf-family-label">Мои дети</span>
            {family.students.data?.map((row, i) => (
              <button
                key={row.id}
                type="button"
                aria-pressed={row.id === family.child?.id}
                onClick={() => family.selectChild(row.id)}
              >
                <span className="pf-initials" data-tone={i % 2} aria-hidden="true">
                  {row.name
                    .trim()
                    .split(/\s+/u)
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join('')
                    .toUpperCase()}
                </span>
                <strong>{row.name}</strong>
                {row.id === family.child?.id && <Check size={16} aria-hidden="true" />}
              </button>
            ))}
          </div>
        )}
        <main className="pf-content">{children}</main>
      </div>
    </div>
  );
}
