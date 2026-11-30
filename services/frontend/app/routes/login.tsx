import { Navigate } from 'react-router';
import { AsyncState } from '../components/async-state';
import { Brand, ThemeToggle } from '../components/app-shell';
import { LoginForm } from '../features/auth/login-form';
import { useSession } from '../features/auth/session-context';

/** Вход «Графит»: слева тихая презентация портала, справа форма и демо-доступ.
 * Макет: design/ink-redesign/login.html. */
export default function Login() {
  const { state, session } = useSession();
  if (state.status === 'authenticated') return <Navigate to="/" replace />;
  return (
    <main className="login">
      <section className="login-side">
        <Brand />
        <span className="label login-kicker">Академический портал · 2026/27</span>
        <p className="login-statement">
          Учебный день — <em>как на ладони</em>: уроки, задания и оценки в одном месте.
        </p>
        <p className="login-lead">
          Расписание и дневник, домашние задания с проверкой, учебная умная ручка, документы и
          счета — для учеников, родителей и учителей.
        </p>
        <p className="login-facts" aria-label="Что внутри портала">
          <span>
            <i aria-hidden="true">
              ·
            </i>
            Расписание
          </span>
          <span>
            <i aria-hidden="true">
              ·
            </i>
            Дневник
          </span>
          <span>
            <i aria-hidden="true">
              ·
            </i>
            Домашние задания
          </span>
          <span>
            <i aria-hidden="true">
              ·
            </i>
            Умная ручка
          </span>
        </p>
        <p className="login-copy">Онлайн-гимназия · 2026/27 учебный год · UTC+5</p>
      </section>
      <section className="login-main">
        <div className="login-tools">
          <ThemeToggle />
        </div>
        <div className="login-column">
          {state.status === 'checking' && (
            <AsyncState state="loading" title="Проверяем сессию" />
          )}
          {state.status === 'unavailable' && (
            <AsyncState
              state="error"
              title="Не удалось проверить вход"
              message={state.message}
              onRetry={() => {
                void session?.bootstrap();
              }}
            />
          )}
          {state.status === 'anonymous' && (
            <>
              {state.message && (
                <div className="login-session-banner" role="status">
                  <p>{state.message}</p>
                  <button
                    type="button"
                    className="login-session-retry"
                    onClick={() => {
                      void session?.logout().catch(() => undefined);
                    }}
                  >
                    Повторить выход
                  </button>
                </div>
              )}
              <LoginForm
                onLogin={(email, password) =>
                  session
                    ? session.login(email, password)
                    : Promise.reject(new Error('Сессия ещё не готова.'))
                }
              />
            </>
          )}
          <p className="login-footnote">
            Сотрудник школы? <a href="/admin/">Войти в Backoffice</a>
          </p>
        </div>
      </section>
    </main>
  );
}
