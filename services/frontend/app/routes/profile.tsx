import { useState } from 'react';
import { roleLabels } from '../components/app-shell';
import { Button } from '../components/ui/button';
import { useSession } from '../features/auth/session-context';

/**
 * Профиль по макету profile.html (ink-redesign): «Личный кабинет», строки-поля
 * учётной записи со свёрнутым ID и выход из сессии. Логика выхода прежняя.
 */
export default function Profile() {
  const { state, session } = useSession();
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const [idShown, setIdShown] = useState(false);
  if (state.status !== 'authenticated') return null;
  const { user } = state;
  async function logout() {
    setLeaving(true);
    setLogoutError(false);
    try {
      await (session ? session.logout() : Promise.resolve());
    } catch {
      setLogoutError(true);
    } finally {
      setLeaving(false);
    }
  }
  return (
    <div className="profile-page">
      <header className="page-head">
        <div>
          <span className="label page-kicker">Личный кабинет</span>
          <h1 className="page-title">Личное дело</h1>
        </div>
      </header>

      <section className="sec" aria-label="Учётная запись">
        <h2 className="label">Учётная запись</h2>
        <div className="frow">
          <span className="label">Фамилия</span>
          <span className="v">{user.last_name || '—'}</span>
        </div>
        <div className="frow">
          <span className="label">Имя</span>
          <span className="v">{user.first_name || '—'}</span>
        </div>
        <div className="frow">
          <span className="label">Отчество</span>
          <span className="v">{user.middle_name || '—'}</span>
        </div>
        <div className="frow">
          <span className="label">Роль</span>
          <span className="v">{roleLabels[user.role]}</span>
        </div>
        <div className="frow">
          <span className="label">Email</span>
          <span className="v">{user.email}</span>
        </div>
        <div className="frow">
          <span className="label">ID</span>
          <span className="v">
            <span className="f-id">
              {idShown && <span className="id-val num">{user.id}</span>}
              <button
                type="button"
                className="link-acc f-id-toggle"
                aria-expanded={idShown}
                onClick={() => setIdShown(!idShown)}
              >
                {idShown ? 'Скрыть ID' : 'Показать ID'}
              </button>
            </span>
            {idShown && <small className="f-note">внутренний идентификатор</small>}
          </span>
        </div>
      </section>

      <section className="sec" aria-label="Сессия">
        <h2 className="label">Сессия</h2>
        {logoutError && (
          <p role="alert" className="profile-logout-error">
            Не удалось выйти из учётной записи. Повторите ещё раз.
          </p>
        )}
        <div className="exit">
          <Button variant="danger" onClick={logout} disabled={leaving}>
            {leaving ? 'Выходим…' : 'Выйти'}
          </Button>
          <small>Сессия будет отозвана на всех устройствах</small>
        </div>
      </section>
    </div>
  );
}
