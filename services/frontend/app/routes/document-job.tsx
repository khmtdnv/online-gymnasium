import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { AsyncState } from '../components/async-state';
import { JobStatus } from '../features/documents/job-status';
import { documentNames } from '../features/documents/names';
import { PdfPreview } from '../features/documents/pdf-preview';
import { getDocumentPollInterval } from '../features/documents/polling';
import { uuidSchema } from '../lib/api/contracts';
import { useFeatures } from '../lib/api/context';
import { ApiError, errorRequestId, explainError } from '../lib/api/errors';

function JobPage({ jobId }: { jobId: string }) {
  const { documents } = useFeatures();
  const valid = uuidSchema.safeParse(jobId).success;
  const [startedAt, setStartedAt] = useState(Date.now);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  );
  const [armed, setArmed] = useState(false);
  /* StrictMode в dev перемонтирует страницу сразу после первого монтирования
     и прерывает уже начатый запрос. Откладываем старт на макрозадачу: запрос
     уходит один раз, после окончательного монтирования (на проде задержка
     неотличима от нуля). */
  useEffect(() => {
    const timer = window.setTimeout(() => setArmed(true), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const query = useQuery({
    queryKey: ['document-job', jobId],
    enabled: valid && visible && armed,
    queryFn: ({ signal }) => documents.getDocument(jobId, signal),
    staleTime: 60_000,
    refetchInterval: (query) =>
      !visible || paused || query.state.error
        ? false
        : getDocumentPollInterval(Date.now() - startedAt, query.state.data?.status ?? 'pending'),
    refetchIntervalInBackground: false,
  });
  const terminal = query.data?.status === 'completed' || query.data?.status === 'failed';
  useEffect(() => {
    if (!valid || terminal) return;
    const timer = window.setTimeout(
      () => setPaused(true),
      Math.max(0, 120_000 - (Date.now() - startedAt)),
    );
    return () => window.clearTimeout(timer);
  }, [startedAt, terminal, valid]);
  useEffect(() => {
    function changed() {
      const next = document.visibilityState !== 'hidden';
      setVisible(next);
      if (next && valid) void query.refetch();
    }
    document.addEventListener('visibilitychange', changed);
    return () => document.removeEventListener('visibilitychange', changed);
  }, [valid, query.refetch]);
  return (
    <div className="doc-job-page">
      <header className="page-head">
        <div>
          <span className="label page-kicker">Задание генерации</span>
          <h1 className="page-title">Ваш документ</h1>
          <p className="page-sub">
            {query.data
              ? `${documentNames[query.data.document_type]} · Сохраните адрес этой страницы, чтобы вернуться к результату.`
              : 'Сохраните адрес этой страницы, чтобы вернуться к результату.'}
          </p>
        </div>
        <div className="page-side">
          <Link to="/documents" className="button button-secondary">
            К документам
          </Link>
        </div>
      </header>
      {!valid ? (
        <AsyncState
          state="error"
          title="Неверный ID задания"
          message="В адресе должен быть UUID полученного задания."
        />
      ) : query.isPending ? (
        <AsyncState state="loading" title="Проверяем статус документа" />
      ) : query.isError ? (
        <AsyncState
          state="error"
          title={
            query.error instanceof ApiError && query.error.status === 404
              ? 'Задание не найдено'
              : 'Статус недоступен'
          }
          message={explainError(query.error)}
          requestId={errorRequestId(query.error)}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        <>
          <JobStatus
            job={query.data}
            paused={paused}
            onContinue={() => {
              setStartedAt(Date.now());
              setPaused(false);
              void query.refetch();
            }}
          />
          {query.data.status === 'completed' && <PdfPreview jobId={jobId} />}
        </>
      )}
    </div>
  );
}
export default function DocumentJobPage() {
  const { jobId = '' } = useParams();
  return <JobPage key={jobId} jobId={jobId} />;
}
