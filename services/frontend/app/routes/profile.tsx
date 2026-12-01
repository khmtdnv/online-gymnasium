import { useState } from 'react';
import { roleLabels } from '../components/app-shell';
import { Button } from '../components/ui/button';
import { useSession } from '../features/auth/session-context';
import type { Role } from '../lib/api/contracts';

const roleHints: Record<Role, string> = {
  student: 'Профиль',
  teacher: 'Уроки, проверка работ и умная ручка',
  parent: 'Оплата, документы и уведомления',
  admin: 'Расписание, документы и аналитика',
};

/** Профиль по макету g03: карточка-удостоверение, подсказка об администраторе, свёрнутый ID. */
export default function Profile() {
  const { state, session } = useSession();
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  if (state.status !== 'authenticated') return null;
  const { user } = state;
  const fullName = [user.last_name, user.first_name, user.middle_name].filter(Boolean).join(' ');
  const displayName = fullName || 'Личный кабинет';
  const initials =
    [user.first_name?.[0], user.last_name?.[0]]
      .filter((letter): letter is string => typeof letter === 'string')
      .join('')
      .toUpperCase() || user.email[0].toUpperCase();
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
          <span className="label page-kicker">Академический реестр</span>
          <h1 className="page-title">Личное дело</h1>
          <p className="page-sub">Учётная запись и данные пользователя портала.</p>
        </div>
      </header>

      <section className="sec" aria-label="Удостоверение">
        <h2 className="label">Удостоверение</h2>
        <div className="profile-pass">
          <span className="profile-avatar" aria-hidden="true">
            {initials}
          </span>
          <div className="profile-pass-body">
            <h3>{displayName}</h3>
            <p className="profile-pass-email">{user.email}</p>
            <span className="chip">{roleLabels[user.role]}</span>
          </div>
        </div>
      </section>

      <section className="sec" aria-label="Учетные данные">
        <h2 className="label">
          Учетные данные <span className="profile-sheet-index num">· Лист 1 // Идентификация</span>
        </h2>
        <div className="frow">
          <span className="label">Фамилия, имя и отчество полностью</span>
          <span className="v">{fullName || user.email}</span>
        </div>
        <div className="frow">
          <span className="label">Школьный email</span>
          <span className="v">
            {user.email}
            <small className="f-note">Единая учётная запись портала</small>
          </span>
        </div>
        <div className="frow">
          <span className="label">Роль в системе</span>
          <span className="v">
            {roleLabels[user.role]}
            <small className="f-note">{roleHints[user.role]}</small>
          </span>
        </div>
      </section>

      <section className="sec" aria-label="Порядок изменения данных">
        <h2 className="label">Порядок изменения данных</h2>
        <p className="profile-note">
          Если ФИО или email указаны неверно, обратитесь к администратору школы: изменения вносит
          учебная часть через Backoffice.
        </p>
      </section>

      <section className="sec" aria-label="Технические сведения">
        <details className="profile-technical">
          <summary>
            <span className="profile-technical-heading">
              <strong>Технические сведения учетной записи</strong>
              <small>Служебные идентификаторы вашей записи</small>
            </span>
            <span className="profile-technical-toggle num">
              <span className="toggle-collapsed">Развернуть</span>
              <span className="toggle-open">Свернуть</span>
              <span className="toggle-chevron" aria-hidden="true">
                ⌄
              </span>
            </span>
          </summary>
          <div className="profile-technical-body">
            <div className="frow">
              <span className="label">ID пользователя</span>
              <span className="v">
                <code className="num">{user.id}</code>
              </span>
            </div>
          </div>
        </details>
      </section>

      <div className="profile-exit">
        <Button variant="danger" onClick={logout} disabled={leaving}>
          {leaving ? 'Выходим…' : 'Выйти из учетной записи'}
        </Button>
        {logoutError && (
          <p role="alert" className="profile-logout-error">
            Не удалось выйти из учётной записи. Повторите ещё раз.
          </p>
        )}
      </div>
    </div>
  );
}
