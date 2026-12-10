import { useMemo, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/button';
import { usePen, type PenConnectionStatus } from './use-pen';
import '../schedule/lesson-workspace.css';

/** SVG — только холст симулятора; сами точки нормализованы и хранятся на сервере. */
const CONNECTION_LABELS: Record<PenConnectionStatus, string> = {
  online: 'WebSocket: связь есть',
  connecting: 'WebSocket: подключение',
  offline: 'WebSocket: нет связи',
  failure: 'WebSocket: проверьте связь',
};

function queueLabel(queue: number, ready: boolean) {
  if (queue >= 50) return 'Очередь заполнена';
  if (queue === 0) return ready ? 'Синхронизировано (0 в очереди)' : 'Очередь пуста';
  return ready ? `Сохраняем (${queue} в очереди)` : `Ждут синхронизации: ${queue}`;
}

/**
 * Полотно умной ручки: верхняя планка
 * со статусом связи и очередью, лист с рамкой и статус-строка снизу.
 * Логика WebSocket-очереди и отрисовки штрихов прежняя.
 */
export function PenCanvas({
  lessonId,
  studentId,
  readonly,
  title,
  aside,
  lessonInfo,
}: {
  lessonId: number;
  studentId: string;
  readonly: boolean;
  title: string;
  aside?: ReactNode;
  lessonInfo: 'loading' | 'available' | 'unavailable';
}) {
  const pen = usePen(lessonId, studentId, readonly);
  const strokes = useMemo(() => {
    const result = new Map<string, string[]>();
    for (const batch of pen.batches) {
      const points = result.get(batch.stroke_id) ?? [];
      points.push(...batch.points.map((point) => `${point.x * 1000},${point.y * 600}`));
      result.set(batch.stroke_id, points);
    }
    return [...result.entries()];
  }, [pen.batches]);
  function point(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    };
  }
  const queueTone = pen.queue >= 50 ? ' pen-queue--full' : pen.queue > 0 ? ' pen-queue--busy' : '';
  return (
    <div className={`pen${pen.status === 'offline' || pen.status === 'failure' ? ' is-off' : ''}`}>
      <header className="pen-top">
        <Link className="link-acc pen-back" to={`/lessons/${lessonId}`}>
          ‹ К уроку
        </Link>
        <span className="label pen-title">{title}</span>
        <div className="pen-conn">
          <span className={`pen-status pen-status--${pen.status}`}>
            {CONNECTION_LABELS[pen.status]}
          </span>
          {readonly ? (
            <span className="pen-queue">Только просмотр</span>
          ) : (
            <span className={`pen-queue num${queueTone}`}>{queueLabel(pen.queue, pen.ready)}</span>
          )}
        </div>
      </header>
      <div className="pen-main">
        {aside}
        <section className="pen-canvas" aria-label="Рабочее полотно конспекта">
          <p className="pen-hint">
            {readonly
              ? 'Режим преподавателя: рисунок ученика, только просмотр.'
              : pen.ready
                ? 'Ввод в браузере: мышь, палец или стилус.'
                : 'Ввод в браузере откроется после синхронизации.'}
          </p>
          <p className="pen-hint">
            {lessonInfo === 'available'
              ? 'Данные урока получены'
              : lessonInfo === 'loading'
                ? 'Загружаем данные урока…'
                : 'Данные урока недоступны'}
            {' · '}
            {readonly ? 'Только просмотр' : 'Физическая Neo Smart Pen не подключена'}
          </p>
          <div className="canvas-art og-pen-paper">
            <svg
              role="img"
              aria-label="Холст умной ручки"
              viewBox="0 0 1000 600"
              preserveAspectRatio="none"
              className="pen-writing-surface"
              style={{
                width: '100%',
                height: 'min(55vh, 500px)',
                minHeight: 240,
                touchAction: readonly ? 'auto' : 'none',
                cursor: readonly ? 'default' : 'crosshair',
              }}
              onPointerDown={(event) => {
                if (readonly || !pen.ready || !event.isPrimary || event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                pen.start(point(event));
              }}
              onPointerMove={(event) => {
                if (event.isPrimary && event.buttons) pen.move(point(event));
              }}
              onPointerUp={() => pen.end()}
              onPointerCancel={() => pen.end()}
              onLostPointerCapture={() => pen.end()}
            >
              <title>
                {readonly
                  ? 'Сохранённые штрихи ученика'
                  : 'Учебная страница для рукописных штрихов'}
              </title>
              {strokes.map(([id, points]) => (
                <polyline
                  key={id}
                  points={points.join(' ')}
                  fill="none"
                  className="pen-stroke"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
            </svg>
          </div>
          <div className="canvas-status">
            <div className="canvas-status-text">
              <p className="pen-connection" role="status" aria-live="polite">
                {pen.message}
              </p>
              <p className="pen-autosave-note">
                {readonly
                  ? 'Показаны сохранённые штрихи выбранного ученика.'
                  : 'Неотправленные штрихи остаются в очереди до переподключения, пока вкладка открыта.'}
              </p>
            </div>
            <Button variant="ghost" onClick={pen.reconnect}>
              Переподключить
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
