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

export const roleLabels = {
  admin: 'Администратор',
  student: 'Ученик',
  teacher: 'Учитель',
  parent: 'Родитель',
} as const;

/** Знак «Графита»: янтарная плашка-штрих и слово без рамок. */
export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Онлайн-гимназия">
      <span className="brand-mark" aria-hidden="true" />
      <span className="brand-text">Онлайн-гимназия</span>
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
  external?: boolean;
}

/** Разделы рельса по ролям; у ученика расписание «моё» — как в навигации портала. */
function sectionLinks(role: CurrentUser['role']): SectionLink[] {
  switch (role) {
    case 'student':
      return [
        { to: '/', label: 'Сегодня', end: true },
        { to: '/schedule', label: 'Моё расписание' },
        { to: '/homework', label: 'Домашние задания' },
        { to: '/diary', label: 'Дневник' },
        { to: '/billing', label: 'Оплата и биллинг' },
      ];
    case 'teacher':
      return [
        { to: '/', label: 'Сегодня', end: true },
        { to: '/schedule', label: 'Расписание' },
        { to: '/homework', label: 'Уроки и проверка ДЗ' },
      ];
    case 'parent':
      return [
        { to: '/', label: 'Сегодня', end: true },
        { to: '/diary', label: 'Дневник' },
        { to: '/billing', label: 'Оплата и биллинг' },
      ];
    case 'admin':
      return [
        { to: '/', label: 'Сегодня', end: true },
        { to: '/schedule', label: 'Расписание' },
        { to: '/workload', label: 'Нагрузка' },
        { to: '/documents', label: 'Документы' },
        { to: '/admin/analytics/', label: 'Успеваемость и аудит', external: true },
        { to: '/admin/payments/', label: 'История платежей', external: true },
        { to: '/admin/', label: 'Администрирование', external: true },
      ];
  }
}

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
  const links = sectionLinks(user.role);
  const accountName = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email;
  const initials =
    [user.first_name?.[0], user.last_name?.[0]]
      .filter((letter): letter is string => typeof letter === 'string')
      .join('')
      .toUpperCase() || user.email[0].toUpperCase();

  const navigation = (
    <nav aria-label="Основные разделы" className="rail-nav">
      {links.map(({ to, label, end, external }, index) =>
        external ? (
          <a
            key={to}
            href={to}
            className="rail-link"
            onClick={(event) => void openAdmin(event, to)}
          >
            <span className="idx" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            {label}
          </a>
        ) : (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) => `rail-link${isActive ? ' is-on' : ''}`}
          >
            <span className="idx" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            {label}
          </NavLink>
        ),
      )}
      {adminError && (
        <p role="alert" className="rail-error">
          Не удалось войти в админку. Проверьте права и соединение.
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

  const tools = (
    <div className="rail-tools">
      {notificationControl}
      <ThemeToggle />
    </div>
  );

  return (
    <div className="shell">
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
            <Dialog.Content className="dialog-content mobile-navigation" aria-label="Навигация">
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
