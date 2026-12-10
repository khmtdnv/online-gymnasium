import { LogOut, UserRound } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { Alert } from './ui/alert';
import './teacher-v2.css';

const sections = [
  ['/', 'Сегодня'],
  ['/schedule', 'Расписание'],
  ['/homework', 'Проверка'],
  ['/teacher/classes', 'Классы и журнал'],
] as const;

export function TeacherShell({
  children,
  notificationControl,
  onLogout,
}: {
  children: ReactNode;
  notificationControl?: ReactNode;
  onLogout: () => Promise<void>;
}) {
  const { pathname } = useLocation();
  const active = /^\/(?:lessons|pen)\//u.test(pathname) ? '/schedule' : pathname;
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="og-t-theme og-t-shell">
      <header className="og-t-bar">
        <Link to="/" className="og-t-brand">
          <img alt="" src="/v2/book.svg" width="38" height="38" />
          <span>
            Онлайн гимназия<small>Преподавательская</small>
          </span>
        </Link>
        <nav className="og-t-nav" aria-label="Разделы преподавателя">
          {sections.map(([to, label]) => (
            <Link key={to} to={to} aria-current={active === to ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="og-t-tools">
          {notificationControl}
          <Link to="/profile" aria-label="Профиль">
            <UserRound size={19} aria-hidden="true" />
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
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </header>
      <main className="og-t-content">
        {failed && <Alert tone="error">Не удалось выйти. Попробуйте ещё раз.</Alert>}
        {children}
      </main>
    </div>
  );
}
