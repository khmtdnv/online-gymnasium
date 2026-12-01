import { Link } from 'react-router';

/** 404: единый шаблон состояний с ссылкой возврата. */
export default function NotFound() {
  return (
    <div className="nf-page">
      <span className="label page-kicker">404</span>
      <h1 className="nf-title">Страница не найдена</h1>
      <p className="page-sub">Возможно, адрес изменился. Вернитесь к доступным разделам.</p>
      <Link to="/" className="link-acc nf-back">
        ← На главную
      </Link>
    </div>
  );
}
