import { Link } from 'react-router';

/** 404 по макету states.html (01 · Не найдено): центрированная колонка и путь назад. */
export default function NotFound() {
  return (
    <section className="state-view" aria-label="Страница не найдена">
      <span className="label state-kicker">
        <span className="num">01</span> · Не найдено
      </span>
      <h1 className="state-title">Страница не найдена</h1>
      <p className="state-sub">Такой страницы нет или она переехала</p>
      <div className="state-act">
        <Link to="/" className="button button-secondary">
          На главную
        </Link>
      </div>
    </section>
  );
}
