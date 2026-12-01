import { Button } from './ui/button';

/**
 * Шаблон состояний по макету states.html (ink-redesign): загрузка — скелетон,
 * ошибка и пусто — узкая колонка с заголовком 30px и действием. Пропсы прежние.
 */
export function AsyncState({
  state,
  title,
  message,
  requestId,
  onRetry,
}: {
  state: 'loading' | 'empty' | 'error';
  title: string;
  message?: string;
  requestId?: string;
  onRetry?: () => void;
}) {
  return (
    <section
      className={`async-state is-${state}`}
      role={state === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      {state === 'loading' ? (
        <>
          <h2 className="sr-only">{title}</h2>
          <div className="skeleton" aria-hidden="true">
            <span className="bar" />
            <span className="bar" />
            <span className="bar" />
          </div>
          <p className="st-loading">Загружаем данные…</p>
        </>
      ) : (
        <>
          <h2 className="st-title">{title}</h2>
          {message && <p className="st-sub">{message}</p>}
          {requestId && <p className="request-id">ID запроса: {requestId}</p>}
          {onRetry && (
            <div className="st-act">
              <Button variant="secondary" onClick={onRetry}>
                Повторить
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
