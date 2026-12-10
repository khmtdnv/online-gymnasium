import * as Dialog from '@radix-ui/react-dialog';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  CreditCard,
  Grid2X2,
  House,
  Layers3,
  LogOut,
  UserRound,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { CurrentUser } from '../lib/api/contracts';
import './student-v2.css';

const sections = [
  { id: 'home', title: 'Главная', to: '/', Icon: House },
  { id: 'schedule', title: 'Расписание', to: '/schedule', Icon: CalendarDays },
  { id: 'diary', title: 'Дневник', to: '/diary', Icon: BookOpen },
  { id: 'homework', title: 'Задания', to: '/homework', Icon: Layers3 },
  { id: 'progress', title: 'Прогресс', to: '/diary?view=progress', Icon: ChartNoAxesColumn },
] as const;
const extra = [
  { title: 'Уведомления', to: '/notifications', Icon: Bell },
  { title: 'Оплата и биллинг', to: '/billing', Icon: CreditCard },
  { title: 'Профиль', to: '/profile', Icon: UserRound },
] as const;

export function StudentShell({
  user,
  children,
  onLogout,
  notificationControl,
}: {
  user: CurrentUser;
  children: ReactNode;
  onLogout: () => Promise<void>;
  notificationControl?: ReactNode;
}) {
  const { pathname, search } = useLocation();
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const focused = /^\/(lessons|pen\/lessons)\//.test(pathname);
  const active =
    pathname === '/'
      ? 'home'
      : pathname === '/schedule' || pathname === '/my-schedule'
        ? 'schedule'
        : pathname === '/diary'
          ? new URLSearchParams(search).get('view') === 'progress'
            ? 'progress'
            : 'diary'
          : /^\/homework(\/|$)/.test(pathname)
            ? 'homework'
            : 'more';
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email;
  async function logout() {
    setLeaving(true);
    setFailed(false);
    try {
      await onLogout();
    } catch {
      setFailed(true);
    } finally {
      setLeaving(false);
    }
  }
  return (
    <div className={`og-st-theme og-st-shell${focused ? ' og-st-focused' : ''}`}>
      <a href="#main-content" className="skip-link">
        Перейти к содержимому
      </a>
      <header className="og-st-header">
        <Link to="/" className="og-st-brand" aria-label="Онлайн гимназия — главная">
          <img width="45" height="42" src="/v2/book.svg" alt="" />
          <span>Онлайн гимназия</span>
        </Link>
        <div className="og-st-header-tools">
          {notificationControl}
          <Link className="og-st-avatar" to="/profile" aria-label="Профиль" title={name}>
            {[user.first_name?.[0], user.last_name?.[0]].filter(Boolean).join('').toUpperCase() ||
              name.charAt(0).toUpperCase()}
          </Link>
          {focused && (
            <button
              className="og-st-edge"
              type="button"
              onClick={() => void logout()}
              disabled={leaving}
              aria-label="Выйти"
            >
              <LogOut size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>
      <main
        id="main-content"
        className={`og-st-main${pathname === '/' ? ' og-st-main-home' : ''}`}
        tabIndex={-1}
      >
        {failed && <p role="alert">Не удалось подтвердить выход. Попробуйте ещё раз.</p>}
        {children}
      </main>
      {!focused && (
        <Dialog.Root>
          <nav className="og-st-dock" aria-label="Разделы ученика">
            {sections.map(({ id, title, to, Icon }) => (
              <Link key={id} to={to} aria-current={active === id ? 'page' : undefined}>
                <Icon size={22} aria-hidden="true" />
                <span>{title}</span>
              </Link>
            ))}
            <Dialog.Trigger
              type="button"
              className={active === 'more' ? 'og-st-more-current' : undefined}
            >
              <Grid2X2 size={22} aria-hidden="true" />
              <span>Ещё</span>
            </Dialog.Trigger>
          </nav>
          <Dialog.Portal>
            <Dialog.Overlay className="og-st-overlay" />
            <Dialog.Content className="og-st-theme og-st-dialog" aria-describedby={undefined}>
              <Dialog.Title>Другие разделы</Dialog.Title>
              <Dialog.Close className="og-st-edge og-st-close" type="button" aria-label="Закрыть">
                <X size={21} aria-hidden="true" />
              </Dialog.Close>
              {extra.map(({ title, to, Icon }) => (
                <Dialog.Close asChild key={to}>
                  <Link className="og-st-dialog-link" to={to}>
                    <Icon size={20} aria-hidden="true" />
                    {title}
                  </Link>
                </Dialog.Close>
              ))}
              <button
                className="og-st-dialog-link"
                type="button"
                onClick={() => void logout()}
                disabled={leaving}
              >
                <LogOut size={20} aria-hidden="true" />
                {leaving ? 'Выходим…' : 'Выйти'}
              </button>
              {failed && <p role="alert">Выход не подтверждён. Повторите попытку.</p>}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  );
}
