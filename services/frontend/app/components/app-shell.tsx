import * as Dialog from '@radix-ui/react-dialog';
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink, Link } from 'react-router';
import type { CurrentUser } from '../lib/api/contracts';
import { applyTheme, currentTheme, type Theme } from '../root';
import { Button } from './ui/button';
import { Alert } from './ui/alert';
import { StudentShell } from './student-shell';
import { ParentShell } from './parent-shell';
import { TeacherShell } from './teacher-shell';
import './admin-v2.css';

export const roleLabels = {
  admin: 'Администратор',
  student: 'Ученик',
  teacher: 'Учитель',
  parent: 'Родитель',
} as const;

/** Общий знак портала; название доступно через текст ссылки. */
export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Онлайн-гимназия">
      <img className="og-a-book-mark" src="/v2/book.svg" width="36" height="36" alt="" />
      <span className="brand-text">Онлайн гимназия</span>
    </Link>
  );
}

/** Переключатель темы: меняет атрибут на <html> и пишет выбор в localStorage. */
export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>(() => currentTheme());
  const dark = theme === 'dark';
  const label = dark
    ? 'Тёмная тема включена. Переключить на светлую'
    : 'Светлая тема включена. Переключить на тёмную';
  return (
    <Button
      variant="ghost"
      className={`icon-button theme-toggle${className ? ` ${className}` : ''}`}
      aria-pressed={dark}
      aria-label={label}
      title={dark ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
      onClick={() => {
        const next: Theme = dark ? 'light' : 'dark';
        applyTheme(next);
        setTheme(next);
      }}
    >
      {dark ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
    </Button>
  );
}

interface SectionLink {
  to: string;
  label: string;
  end?: boolean;
}

const portalLinks: SectionLink[] = [
  { to: '/', label: 'Операции', end: true },
  { to: '/schedule', label: 'Расписание' },
  { to: '/workload', label: 'Нагрузка' },
  { to: '/documents', label: 'Документы' },
];
const backofficeLinks: SectionLink[] = [
  { to: '/admin/', label: 'Администрирование' },
  { to: '/admin/users/', label: 'Пользователи' },
  { to: '/admin/analytics/', label: 'Успеваемость и аудит' },
  { to: '/admin/payments/', label: 'История платежей' },
];

/** Показывает только доступные ссылки; сервер всё равно обязан проверять роль. */
export function AppShell({
  user,
  children,
  onLogout,
  onEnterAdmin,
  notificationControl,
}: {
  user: CurrentUser;
  children: ReactNode;
  onLogout: () => Promise<void>;
  onEnterAdmin?: (target: string) => Promise<void>;
  notificationControl?: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const [adminError, setAdminError] = useState(false);
  async function openAdmin(event: React.MouseEvent<HTMLAnchorElement>, target: string) {
    if (!onEnterAdmin) return;
    event.preventDefault();
    setAdminError(false);
    try {
      await onEnterAdmin(target);
    } catch {
      setAdminError(true);
    }
  }
  async function logout() {
    setLeaving(true);
    try {
      await onLogout();
    } catch {
      setLogoutError(true);
    } finally {
      setLeaving(false);
    }
  }
  if (user.role === 'student') {
    return (
      <StudentShell user={user} onLogout={onLogout} notificationControl={notificationControl}>
        {children}
      </StudentShell>
    );
  }
  if (user.role === 'parent') {
    return (
      <ParentShell onLogout={onLogout} notificationControl={notificationControl}>
        {children}
      </ParentShell>
    );
  }
  if (user.role === 'teacher') {
    return (
      <TeacherShell onLogout={onLogout} notificationControl={notificationControl}>
        {children}
      </TeacherShell>
    );
  }
  const accountName = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email;
  const initials =
    [user.first_name?.[0], user.last_name?.[0]]
      .filter((letter): letter is string => typeof letter === 'string')
      .join('')
      .toUpperCase() || user.email[0].toUpperCase();

  const navigation = (
    <nav aria-label="Основные разделы" className="rail-nav">
      <p className="og-a-chapter">Учебный портал</p>
      {portalLinks.map(({ to, label, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setMenuOpen(false)}
          className={({ isActive }) => `rail-link${isActive ? ' is-on' : ''}`}
        >
          {label}
        </NavLink>
      ))}
      <p className="og-a-chapter">Backoffice · права сотрудника</p>
      {backofficeLinks.map(({ to, label }) => (
        <a key={to} href={to} className="rail-link" onClick={(event) => void openAdmin(event, to)}>
          {label}
        </a>
      ))}
      {adminError && (
        <p role="alert" className="rail-error">
          Общий вход недоступен. <a href="/admin/login/">Войти как сотрудник Django</a>.
        </p>
      )}
    </nav>
  );

  const account = (
    <Link to="/profile" className="rail-account" aria-label="Профиль">
      <span className="rail-avatar" aria-hidden="true">
        {initials}
      </span>
      <span className="rail-account-text">
        <strong title={accountName}>{accountName}</strong>
        <small>{roleLabels[user.role]}</small>
      </span>
    </Link>
  );

  const tools = <div className="rail-tools">{notificationControl}</div>;

  return (
    <div className="shell og-a-theme og-a-shell">
      <a href="#main-content" className="skip-link">
        Перейти к содержимому
      </a>
      <aside className="rail">
        <div className="rail-top">
          <Brand />
        </div>
        {navigation}
        <div className="rail-foot">
          {tools}
          {account}
          <Button variant="ghost" className="rail-logout" onClick={logout} disabled={leaving}>
            <LogOut size={16} aria-hidden="true" />
            Выйти
          </Button>
        </div>
        <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <Dialog.Trigger asChild>
            <Button
              variant="ghost"
              className="icon-button mobile-trigger"
              aria-label="Открыть меню"
            >
              <Menu aria-hidden="true" />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="dialog-overlay" />
            <Dialog.Content
              className="dialog-content mobile-navigation og-a-theme"
              aria-label="Навигация"
            >
              <Dialog.Title className="sr-only">Навигация</Dialog.Title>
              <Brand />
              {navigation}
              <div className="mobile-theme-row">{account}</div>
              <Button variant="ghost" onClick={logout} disabled={leaving}>
                <LogOut size={20} aria-hidden="true" />
                Выйти
              </Button>
              <Dialog.Close asChild>
                <Button
                  variant="ghost"
                  className="icon-button dialog-close"
                  aria-label="Закрыть меню"
                >
                  <X aria-hidden="true" />
                </Button>
              </Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </aside>
      <main id="main-content" className="content" tabIndex={-1}>
        {logoutError && (
          <Alert tone="error">
            Не удалось подтвердить отзыв сессии на сервере. Повторите выход, когда связь
            восстановится.
          </Alert>
        )}
        {children}
        <footer className="site-footer">
          <span>Онлайн-гимназия — единый портал академического сопровождения</span>
          <span className="site-footer-links">
            <Link to="/notifications">Уведомления</Link>
            <Link to="/profile">Профиль</Link>
          </span>
        </footer>
      </main>
    </div>
  );
}
