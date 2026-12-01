import { Link, Outlet } from 'react-router';
import { AsyncState } from '../components/async-state';
import { useSession } from '../features/auth/session-context';

/** Экран «нет прав» в едином шаблоне состояний; доступ проверяет сервер. */
export default function OperationalLayout() {
  const { state } = useSession();
  if (state.status !== 'authenticated' || state.user.role !== 'admin')
    return (
      <div className="ops-denied">
        <header className="page-head">
          <div>
            <span className="label page-kicker">Операционный раздел</span>
            <h1 className="page-title">Нет доступа</h1>
          </div>
        </header>
        <section className="sec">
          <h2 className="label">Ограничение раздела</h2>
          <p className="ops-denied-text">
            Этот раздел пока доступен только администратору. Личные данные классов будут подключены
            отдельным этапом.
          </p>
          <div className="ops-denied-actions">
            <Link to="/" className="button button-secondary">
              На главную
            </Link>
          </div>
        </section>
      </div>
    );
  return <Outlet />;
}
