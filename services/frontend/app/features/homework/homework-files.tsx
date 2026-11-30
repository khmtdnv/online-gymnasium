import { useEffect, useRef, useState } from 'react';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { explainError } from '../../lib/api/errors';
import type { HomeworkApi, HomeworkFile } from './api';

/** Линейная иконка документа «Графит» (макеты ink-redesign, stroke 1.75, round). */
export const DOC_ICON = (
  <svg
    className="file-ic"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
    <path d="M14 2v6h6" />
    <path d="M9 13h6" />
    <path d="M9 17h6" />
  </svg>
);

export function fileSize(bytes: number): string {
  return bytes >= 1048576
    ? `${(bytes / 1048576).toFixed(1)} МиБ`
    : `${Math.max(1, Math.ceil(bytes / 1024))} КиБ`;
}

/** Метаданные не дают права на скачивание: API заново проверяет пользователя. */
export function HomeworkFiles({
  files,
  api,
  onRetry,
  busy = false,
}: {
  files: HomeworkFile[];
  api: HomeworkApi;
  onRetry?: (file: HomeworkFile, selected: File) => Promise<void>;
  busy?: boolean;
}) {
  const [selected, setSelected] = useState<Record<number, File>>({});
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function download(file: HomeworkFile) {
    if (downloading) return;
    const current = new AbortController();
    controller.current = current;
    setDownloading(true);
    setError(null);
    try {
      const blob = await api.downloadHomeworkFile(file, current.signal);
      current.signal.throwIfAborted();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.file_name;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      if (!current.signal.aborted) setError(explainError(error));
    } finally {
      if (!current.signal.aborted) setDownloading(false);
    }
  }

  return (
    <div className="file-list" aria-label="Файлы задания">
      {error && <Alert tone="error">{error}</Alert>}
      {files.map((file) => (
        <div
          className={`file-row${file.upload_status === 'pending' ? ' is-pending' : ''}`}
          key={file.id}
        >
          {DOC_ICON}
          <div className="file-info">
            <span className="f-name">{file.file_name}</span>
            <span className="f-meta num">
              {fileSize(file.size_bytes)} ·{' '}
              {file.upload_status === 'ready' ? 'Готов к скачиванию' : 'Ещё не загружен'}
            </span>
          </div>
          {file.upload_status === 'ready' ? (
            <Button
              variant="secondary"
              className="file-dl"
              disabled={downloading}
              onClick={() => void download(file)}
            >
              Скачать {file.file_name}
            </Button>
          ) : (
            <div className="file-retry">
              <p>Текст задания доступен. Вложение пока недоступно.</p>
              {onRetry && (
                <>
                  <label>
                    Выбрать файл заново: {file.file_name}
                    <input
                      type="file"
                      disabled={busy}
                      accept=".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png,.txt"
                      onChange={(event) => {
                        const value = event.target.files?.[0];
                        setSelected((previous) => {
                          const next = { ...previous };
                          if (value) next[file.id] = value;
                          else delete next[file.id];
                          return next;
                        });
                      }}
                    />
                  </label>
                  <Button
                    disabled={busy || !selected[file.id]}
                    onClick={() => void onRetry(file, selected[file.id])}
                  >
                    Повторить загрузку {file.file_name}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
