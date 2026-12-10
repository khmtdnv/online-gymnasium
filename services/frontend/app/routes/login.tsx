import { ArrowUpRight, BookOpen, CalendarDays, NotebookPen } from 'lucide-react';
import { Navigate } from 'react-router';
import { AsyncState } from '../components/async-state';
import { Brand, ThemeToggle } from '../components/app-shell';
import { LoginForm } from '../features/auth/login-form';
import { useSession } from '../features/auth/session-context';
import './login-v2.css';

const loadPreviewDemo =
  import.meta.env.VITE_OG_PREVIEW_DEMO === '1'
    ? () => import('../features/auth/demo-accounts')
    : undefined;

const guide = [
  {
    icon: CalendarDays,
    title: 'Уроки и расписание',
    text: 'Откройте план занятий и перейдите к нужному уроку.',
  },
  {
    icon: NotebookPen,
    title: 'Задания и тетрадь',
    text: 'Сдавайте работы, открывайте материалы и сохраняйте записи.',
  },
  {
    icon: BookOpen,
    title: 'Дневник и успеваемость',
    text: 'Смотрите оценки и комментарии к работам.',
  },
];

export default function Login() {
  const { state, session } = useSession();
  if (state.status === 'authenticated') return <Navigate to="/" replace />;
  return (
    <main className="portal-entry">
      <header className="portal-entry-header">
        <Brand />
        <ThemeToggle />
      </header>
      <div className="portal-entry-layout">
        <section className="portal-entry-panel" aria-labelledby="entry-title">
          <h1 id="entry-title">Вход в портал</h1>
          <p className="portal-entry-intro">Используйте email и пароль, выданные гимназией.</p>
          {state.status === 'checking' && <AsyncState state="loading" title="Проверяем сессию" />}
          {state.status === 'unavailable' && (
            <AsyncState
              state="error"
              title="Не удалось проверить вход"
              message={state.message}
              onRetry={() => void session?.bootstrap()}
            />
          )}
          {state.status === 'anonymous' && (
            <>
              {state.reason === 'expired' && (
                <p className="portal-entry-banner" role="status">
                  Сессия истекла. Войдите снова, чтобы продолжить.
                </p>
              )}
              {state.message && (
                <div className="portal-entry-banner" role="status">
                  <p>{state.message}</p>
                  <button
                    type="button"
                    className="portal-entry-link"
                    onClick={() => void session?.logout().catch(() => undefined)}
                  >
                    Повторить выход
                  </button>
                </div>
              )}
              <LoginForm
                loadDemo={
                  window.location.origin === 'http://127.0.0.1:41821' ? loadPreviewDemo : undefined
                }
                onLogin={(email, password) =>
                  session
                    ? session.login(email, password)
                    : Promise.reject(new Error('Сессия ещё не готова.'))
                }
              />
            </>
          )}
          <footer className="portal-entry-staff">
            <span>Для сотрудников гимназии</span>
            <a className="portal-entry-link" href="/admin/login/">
              Войти в Backoffice <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </footer>
        </section>
        <section className="portal-entry-guide" aria-labelledby="entry-guide">
          <h2 id="entry-guide">
            Учебный день
            <br className="portal-entry-break" /> в одном месте
          </h2>
          <p>Портал для учеников, родителей и преподавателей Онлайн гимназии.</p>
          <ul className="portal-entry-index">
            {guide.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={22} aria-hidden="true" />
                <div>
                  <strong>{title}</strong>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
