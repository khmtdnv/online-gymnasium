import { Link } from 'react-router';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import type { DocumentJob } from '../../lib/api/contracts';
import { documentNames } from './names';
import { utcDateTime } from '../schedule/utc';

const labels = {
  pending: 'В очереди',
  processing: 'Готовим PDF',
  completed: 'Готово',
  failed: 'Не удалось создать',
} as const;

export function JobStatus({
  job,
  paused,
  onContinue,
}: {
  job: DocumentJob;
  paused: boolean;
  onContinue: () => void;
}) {
  const inFlight = job.status === 'pending' || job.status === 'processing';
  const chipClass = inFlight
    ? 'chip live'
    : job.status === 'failed'
      ? 'chip chip-err'
      : 'chip';
  return (
    <section className="job-status-card" data-status={job.status}>
      <div className="job-status-side">
        <span className={chipClass}>{labels[job.status]}</span>
        <span className="job-status-kind">{documentNames[job.document_type]}</span>
      </div>
      <div className="job-status-body">
        <h2 className="job-status-title">Задание генерации</h2>
        <p className="job-id num">ID: {job.id}</p>
        <p>Принято: {utcDateTime(job.created_at)}</p>
        {job.status === 'failed' ? (
          <>
            <Alert tone="error">
              Документ не удалось подготовить. Можно создать новое задание; это не повтор текущей
              задачи.
            </Alert>
            <Link to="/documents" className="button button-secondary">
              К новому документу
            </Link>
          </>
        ) : (
          job.status !== 'completed' &&
          (paused ? (
            <>
              <Alert>
                Автоматическая проверка приостановлена через две минуты. Задание продолжает
                выполняться на сервере.
              </Alert>
              <Button onClick={onContinue}>Продолжить проверку</Button>
            </>
          ) : (
            <p className="field-hint" role="status">
              Проверяем статус автоматически. Можно оставить страницу открытой или сохранить её
              адрес.
            </p>
          ))
        )}
      </div>
    </section>
  );
}
