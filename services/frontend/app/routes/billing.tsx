import { useQuery } from '@tanstack/react-query';
import { useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { useParentFamily } from '../components/parent-family';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Dialog } from '../components/ui/dialog';
import { useSession } from '../features/auth/session-context';
import type { Payment } from '../features/billing/api';
import { utcDateTime } from '../features/schedule/utc';
import { useFeatures } from '../lib/api/context';
import { ApiError, explainError } from '../lib/api/errors';

/** Подписи семи статусов оплаты — таблица «Статусы оплаты». */
export const labels = {
  creating: 'Создаём платёж',
  pending: 'Ожидает оплаты',
  succeeded: 'Оплачено',
  canceled: 'Отменено',
  unknown: 'Уточняем результат',
  manual_review: 'Нужна ручная сверка',
  refunded: 'Возвращено',
} as const;

type Status = keyof typeof labels;

const money = (value: number) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' }).format(value / 100);
const monthLabel = (value: string) =>
  new Date(value + 'T12:00:00Z').toLocaleDateString('ru-RU', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
const periodLabel = (payment: Payment) => {
  if (payment.period_type !== 'quarter') return `Месяц: ${monthLabel(payment.study_month)}`;
  const year = payment.study_month.slice(0, 4);
  const quarter = payment.study_month.slice(5, 7);
  const names: Record<string, string> = {
    '09': `1-я четверть · сентябрь — октябрь ${year}`,
    '11': `2-я четверть · ноябрь — декабрь ${year}`,
    '01': `3-я четверть · январь — март ${year}`,
    '04': `4-я четверть · апрель — май ${year}`,
  };
  return names[quarter] ?? `Четверть · ${monthLabel(payment.study_month)}`;
};
const quarterNames: Record<string, (year: number) => string> = {
  '09': (year) => `1-я четверть: сентябрь — октябрь ${year}`,
  '11': (year) => `2-я четверть: ноябрь — декабрь ${year}`,
  '01': (year) => `3-я четверть: январь — март ${year + 1}`,
  '04': (year) => `4-я четверть: апрель — май ${year + 1}`,
};

/** Фильтр реестра — клиентский, по загруженной странице (серверного фильтра в API нет). */
const statusFilters: readonly {
  id: string;
  label: string;
  statuses: readonly Status[] | null;
}[] = [
  { id: 'all', label: 'Все статусы', statuses: null },
  { id: 'open', label: 'Ожидает оплаты', statuses: ['creating', 'pending', 'unknown'] },
  { id: 'paid', label: 'Оплачено', statuses: ['succeeded'] },
  { id: 'review', label: 'Возвраты и сверки', statuses: ['refunded', 'manual_review'] },
];

export default function BillingPage() {
  const { state } = useSession();
  const family = useParentFamily();
  const keys = useRef(new Map<string, string>());
  if (state.status !== 'authenticated') return null;
  if (state.user.role === 'teacher')
    return <Alert>Этот раздел доступен ученикам, родителям и администратору.</Alert>;
  return (
    <BillingContent
      key={family?.child?.id ?? 'account'}
      keys={keys}
      admin={state.user.role === 'admin'}
      parent={state.user.role === 'parent'}
    />
  );
}

function BillingContent({
  admin,
  parent,
  keys,
}: {
  admin: boolean;
  parent: boolean;
  keys: RefObject<Map<string, string>>;
}) {
  const { billing } = useFeatures();
  const family = useParentFamily();
  const [year, setYear] = useState(() => {
    const now = new Date();
    return now.getUTCMonth() < 5 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  });
  const [quarter, setQuarter] = useState(() => {
    const month = new Date().getUTCMonth();
    if (month < 3) return '01';
    if (month < 5) return '04';
    if (month < 10) return '09';
    return '11';
  });
  const quarterYear = quarter === '01' || quarter === '04' ? year + 1 : year;
  const month = `${quarterYear}-${quarter}`;
  const dueDate = /^\d{4}-\d{2}$/.test(month)
    ? new Date(month + '-01T12:00:00Z').toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'Укажите учебный год';
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const [confirmRepeat, setConfirmRepeat] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [latest, setLatest] = useState<Payment | null>(null);
  const [refundId, setRefundId] = useState<number | null>(null);
  const [providerId, setProviderId] = useState('');
  const [filter, setFilter] = useState<(typeof statusFilters)[number]['id']>('all');
  // Ключ оплаты не сбрасывается при переключении ребёнка в разделе.
  const keyFor = (name: string) => {
    const old = keys.current.get(name);
    if (old) return old;
    const key = crypto.randomUUID();
    keys.current.set(name, key);
    return key;
  };
  const config = useQuery({
    queryKey: ['billing-config'],
    queryFn: ({ signal }) => billing.config(signal),
  });
  const localPreview = config.data?.local_preview === true;
  const ownStudents = useQuery({
    queryKey: ['billing-students'],
    enabled: !admin && !parent,
    queryFn: ({ signal }) => billing.students(signal),
  });
  const students = family?.students ?? ownStudents;
  const student = (parent ? family?.child?.id : students.data?.[0]?.id) ?? '';
  const orders = useQuery({
    queryKey: ['billing-orders', student, offset],
    enabled: !admin && !!student,
    queryFn: ({ signal }) => billing.orders(student, offset, signal),
    refetchInterval: 30000,
  });
  const payments = useQuery({
    queryKey: ['billing-payments', offset],
    enabled: admin,
    queryFn: ({ signal }) => billing.payments(offset, signal),
    refetchInterval: 30000,
  });
  const page = admin ? payments : orders;
  const rows = admin
    ? (payments.data ?? [])
    : (orders.data ?? []).flatMap((order) => (order.payment ? [order.payment] : []));
  const selectedOrder = orders.data?.find(
    (order) => order.study_month === month + '-01' && order.period_type === 'quarter',
  );
  const activeFilter = statusFilters.find((item) => item.id === filter) ?? statusFilters[0];
  const visibleRows = activeFilter.statuses
    ? rows.filter((payment) => activeFilter.statuses!.includes(payment.status))
    : rows;
  const run = async (operation: () => Promise<Payment>) => {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError('');
    try {
      setLatest(await operation());
      await page.refetch();
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 409
          ? 'Состояние платежа уже изменилось или для четверти есть другая попытка. Обновите историю и проверьте её статус.'
          : explainError(failure),
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  };
  const attempt = selectedOrder?.payment;
  const refundPending =
    attempt?.refund_status === 'creating' || attempt?.refund_status === 'pending';
  const refundReview =
    attempt?.refund_status === 'unknown' || attempt?.refund_status === 'manual_review';
  const refunded = selectedOrder?.status === 'refunded' && attempt?.status === 'refunded';
  const checkoutReady = Boolean(
    !busy &&
    student &&
    /^\d{4}-\d{2}$/.test(month) &&
    year >= 2020 &&
    year <= 2099 &&
    config.data?.configured &&
    orders.isSuccess &&
    !orders.isFetching &&
    offset === 0 &&
    selectedOrder &&
    ((!attempt && selectedOrder.status === 'unpaid') ||
      (attempt?.status === 'canceled' && selectedOrder.status !== 'paid') ||
      refunded),
  );
  function startCheckout() {
    if (!checkoutReady || !selectedOrder) return;
    // Distinguish a newly authorized attempt after a terminal payment from a
    // retry of the same (possibly committed) request after a lost response.
    const name = JSON.stringify([student, selectedOrder.id, attempt?.id ?? null]);
    void run(() => billing.start(student, month + '-01', keyFor(name), 'quarter'));
  }
  const invoiceState =
    orders.isPending || orders.isFetching
      ? 'Проверяем счёт…'
      : orders.isError || offset !== 0
        ? 'Состояние счёта недоступно'
        : !selectedOrder
          ? 'Счёт ещё не создан'
          : refundPending
            ? 'Возврат ожидается'
            : refundReview
              ? 'Уточняем результат возврата'
              : attempt?.status === 'canceled'
                ? 'Последняя попытка оплаты отменена'
                : attempt?.status === 'creating'
                  ? 'Создаём платёж'
                  : attempt?.status === 'unknown' || attempt?.status === 'manual_review'
                    ? 'Уточняем результат оплаты'
                    : selectedOrder.status === 'paid'
                      ? 'Счёт оплачен'
                      : selectedOrder.status === 'refunded' && attempt?.status !== 'pending'
                        ? 'Оплата возвращена'
                        : 'Счёт выставлен, ожидает оплаты';
  const resumeUrl =
    !localPreview && selectedOrder?.payment?.status === 'pending'
      ? selectedOrder.payment.confirmation_url
      : null;
  return (
    <div className="billing-page">
      <header className="page-head">
        <div>
          <span className="label page-kicker num">
            Учебный год {year}/{String((year + 1) % 100).padStart(2, '0')}
          </span>
          <h1 className="page-title">Оплата и биллинг</h1>
        </div>
      </header>
      <Alert>
        {localPreview
          ? 'Учебная симуляция: деньги не списываются, банковские данные не нужны. Статус меняется только в этом предпросмотре.'
          : 'Только тестовый магазин ЮKassa. Настоящих списаний нет. Возвращение с платёжной страницы само по себе не подтверждает оплату.'}
      </Alert>
      {config.error && <Alert tone="error">{explainError(config.error)}</Alert>}
      {config.data && !config.data.configured && (
        <Alert>
          ЮKassa пока не подключена. Тестовые ключи нужно указать в настройках Billing; имитации
          оплаты здесь нет.
        </Alert>
      )}
      {error && (
        <Alert tone="error">
          {error} При неизвестном результате повторите действие: ключ попытки сохранён.
        </Alert>
      )}
      {!admin && (
        <section className="focus bill" aria-label="Текущий счёт">
          <div className="focus-body">
            <div className="focus-top">
              <span className="label">Текущий счёт</span>
              <b
                className={`chip${invoiceState === 'Счёт выставлен, ожидает оплаты' ? ' live' : ''}`}
                role="status"
              >
                {invoiceState}
              </b>
            </div>
            <div className="bill-fields">
              {parent && (
                <label className="bill-field">
                  Ученик
                  <select
                    value={student}
                    disabled={busy}
                    onChange={(event) => {
                      family?.selectChild(event.target.value);
                      setOffset(0);
                      setLatest(null);
                    }}
                  >
                    {(students.data ?? []).map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="bill-field">
                Начало учебного года
                <Input
                  type="number"
                  min="2020"
                  max="2099"
                  value={year}
                  disabled={busy}
                  onChange={(event) => {
                    setYear(Number(event.target.value));
                    setLatest(null);
                  }}
                />
              </label>
              <label className="bill-field">
                Учебная четверть
                <select
                  value={quarter}
                  disabled={busy}
                  onChange={(event) => {
                    setQuarter(event.target.value);
                    setLatest(null);
                  }}
                >
                  {Object.entries(quarterNames).map(([value, name]) => (
                    <option key={value} value={value}>
                      {name(year)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <strong className="bill-amount num">
              {config.data
                ? money(selectedOrder?.amount_kopecks ?? config.data.quarter_price_kopecks)
                : 'Загружаем…'}
            </strong>
            <span className="bill-sub num">{quarterNames[quarter](year)}</span>
            <small className="bill-tax">НДС не облагается</small>
            <div className="bill-due">
              <span className="label">Оплатить до начала четверти</span>
              <b className="num">{dueDate}</b>
              <small>по московскому времени</small>
            </div>
            {resumeUrl && (
              <div className="billing-resume">
                <p>
                  Для этой четверти уже создан платёж. Продолжите оплату или проверьте её статус в
                  истории ниже.
                </p>
                <a
                  className="button button-primary"
                  href={resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Продолжить оплату в ЮKassa
                </a>
              </div>
            )}
            {!resumeUrl && (
              <div className="bill-actions">
                <Button
                  disabled={!checkoutReady}
                  onClick={() => {
                    if (refunded && attempt) setConfirmRepeat(attempt.id);
                    else startCheckout();
                  }}
                >
                  {refunded
                    ? 'Оплатить заново…'
                    : localPreview
                      ? 'Симулировать оплату четверти'
                      : 'Перейти к оплате четверти'}
                </Button>
                <small>
                  {localPreview
                    ? 'Без перехода в банк и без списаний'
                    : 'ЮKassa · тестовый режим: реальные списания не проходят'}
                </small>
              </div>
            )}
          </div>
        </section>
      )}
      <Dialog
        open={confirmRepeat !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmRepeat(null);
        }}
        title="Начать новую оплату?"
        description="Предыдущий платёж возвращён и не считается задолженностью. Если хотите снова оплатить эту четверть, подтвердите создание нового платежа."
      >
        <div className="form-actions">
          <Button variant="secondary" onClick={() => setConfirmRepeat(null)}>
            Назад
          </Button>
          <Button
            disabled={!checkoutReady || !refunded || attempt?.id !== confirmRepeat}
            onClick={() => {
              setConfirmRepeat(null);
              startCheckout();
            }}
          >
            {localPreview ? 'Симулировать новую оплату' : 'Подтвердить новую оплату'}
          </Button>
        </div>
      </Dialog>
      {latest && (
        <section className="sec billing-result" aria-label="Результат операции">
          <p className="billing-result-line" role="status">
            Платёж №{latest.id}: {labels[latest.status]}
          </p>
          {!localPreview && latest.confirmation_url && latest.status === 'pending' && (
            <a
              className="button button-primary"
              href={latest.confirmation_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Открыть ЮKassa
            </a>
          )}
        </section>
      )}
      <section className="sec" aria-label="История платежей">
        <div className="billing-history-head">
          <h2 className="label">История платежей</h2>
          <div className="billing-history-tools">
            {page.isSuccess && rows.length > 0 && (
              <span className="label num billing-count">{rows.length} операций на странице</span>
            )}
            <Button
              variant="secondary"
              disabled={busy || page.isFetching}
              onClick={() => {
                void page.refetch();
              }}
            >
              Обновить список
            </Button>
          </div>
        </div>
        <div className="tabs billing-tabs" role="group" aria-label="Фильтр статусов">
          {statusFilters.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`tab${filter === item.id ? ' is-on' : ''}`}
              aria-pressed={filter === item.id}
              disabled={busy}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="billing-filters-note">фильтр по загруженной странице</p>
        {page.isPending && <p role="status">Загружаем историю…</p>}
        {page.error && <Alert tone="error">{explainError(page.error)}</Alert>}
        {page.isSuccess && rows.length === 0 && <p>Платежей пока нет.</p>}
        {page.isSuccess && rows.length > 0 && visibleRows.length === 0 && (
          <p>На этой странице нет платежей выбранного статуса.</p>
        )}
        {visibleRows.length > 0 && (
          <div className="pay-table-wrap">
            <table className="grid pay">
              <thead>
                <tr>
                  <th scope="col">Дата</th>
                  <th scope="col">Период</th>
                  <th scope="col">Сумма</th>
                  <th scope="col">Статус</th>
                  <th scope="col">Действия</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((payment) => (
                  <PaymentRow
                    key={payment.id}
                    payment={payment}
                    admin={admin}
                    busy={busy}
                    configured={!!config.data?.configured}
                    localPreview={localPreview}
                    refundOpen={refundId === payment.id}
                    providerId={providerId}
                    onProviderId={setProviderId}
                    onRefresh={() => {
                      void run(() => billing.refresh(payment.id));
                    }}
                    onRefundOpen={() => setRefundId(payment.id)}
                    onRefundCancel={() => setRefundId(null)}
                    onRefund={() => {
                      void run(async () => {
                        const result = await billing.refund(
                          payment.id,
                          keyFor(`refund:${payment.id}`),
                        );
                        setRefundId(null);
                        return result;
                      });
                    }}
                    onReconcile={() => {
                      void run(() => billing.reconcile(payment.id, providerId));
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="billing-pagination">
          <Button
            variant="ghost"
            disabled={busy || offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 50))}
          >
            ← Назад
          </Button>
          <Button
            variant="ghost"
            disabled={busy || !page.isSuccess || page.data.length < 50}
            onClick={() => setOffset(offset + 50)}
          >
            Дальше →
          </Button>
        </div>
      </section>
    </div>
  );
}

/** Одна операция реестра: строка таблицы истории, подпись статуса и действия по таблице статусов. */
function PaymentRow({
  payment,
  admin,
  busy,
  configured,
  localPreview,
  refundOpen,
  providerId,
  onProviderId,
  onRefresh,
  onRefundOpen,
  onRefundCancel,
  onRefund,
  onReconcile,
}: {
  payment: Payment & { student_name?: string };
  admin: boolean;
  busy: boolean;
  configured: boolean;
  localPreview: boolean;
  refundOpen: boolean;
  providerId: string;
  onProviderId: (value: string) => void;
  onRefresh: () => void;
  onRefundOpen: () => void;
  onRefundCancel: () => void;
  onRefund: () => void;
  onReconcile: () => void;
}) {
  const inFlight = payment.status === 'creating' || payment.status === 'unknown';
  const hints: Partial<Record<Status, string>> = {
    canceled: admin
      ? 'Платёж отменён в шлюзе — счёт можно оплатить заново.'
      : 'Платёж отменён — создайте новый в форме выше.',
    unknown: 'Результат уточняется автоматически; списание пока не подтверждено.',
    manual_review: admin
      ? undefined
      : 'Платёж на ручной сверке — администратор проверит его вручную.',
  };
  const hint = hints[payment.status];
  return (
    <tr className="billing-row" data-status={payment.status}>
      <td className="pay-date num">{utcDateTime(payment.created_at)}</td>
      <td className="pay-period">
        <h3>{periodLabel(payment)}</h3>
        <p className="num">Платёж №{payment.id}</p>
        {admin && 'student_name' in payment && <p>Ученик: {String(payment.student_name)}</p>}
        {payment.refund_status && <p>Возврат: {labels[payment.refund_status]}</p>}
        {hint && <p className="billing-row-hint">{hint}</p>}
      </td>
      <td className="pay-sum num">{money(payment.amount_kopecks)}</td>
      <td className="pay-status">
        <span
          className={`billing-payment-status chip${inFlight ? ' live' : ''} is-${payment.status}`}
        >
          {labels[payment.status]}
        </span>
      </td>
      <td className="pay-actions">
        <div className="billing-row-actions">
          {!localPreview && payment.confirmation_url && payment.status === 'pending' && (
            <a
              className="button button-primary"
              href={payment.confirmation_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Оплатить в ЮKassa
            </a>
          )}
          {admin && payment.status === 'succeeded' && !payment.refund_status && (
            <Link
              className="button button-secondary"
              to={`/documents?type=receipt&payment=${payment.id}`}
            >
              Квитанция PDF
            </Link>
          )}
          <Button
            variant="secondary"
            disabled={busy || !configured || payment.status === 'creating'}
            onClick={onRefresh}
          >
            {localPreview ? 'Проверить статус' : 'Проверить статус в ЮKassa'}
          </Button>
          {admin && payment.status === 'succeeded' && !payment.refund_status && (
            <Button variant="danger" disabled={busy} onClick={onRefundOpen}>
              Полный возврат
            </Button>
          )}
        </div>
        {admin && !localPreview && payment.status === 'manual_review' && (
          <div className="billing-reconcile">
            <label>
              UUID платежа из тестового кабинета
              <Input
                value={providerId}
                placeholder="00000000-0000-0000-0000-000000000000"
                onChange={(event) => onProviderId(event.target.value)}
              />
            </label>
            <Button disabled={busy || !providerId} onClick={onReconcile}>
              Сверить платёж
            </Button>
          </div>
        )}
        {refundOpen && (
          <div className="billing-refund" role="group" aria-label="Подтверждение возврата">
            <p>
              Вернуть всю сумму {money(payment.amount_kopecks)}? Частичный возврат не
              поддерживается.
            </p>
            <div className="billing-refund-actions">
              <Button variant="danger" disabled={busy} onClick={onRefund}>
                Подтвердить полный возврат
              </Button>
              <Button variant="secondary" disabled={busy} onClick={onRefundCancel}>
                Отмена
              </Button>
            </div>
          </div>
        )}
      </td>
    </tr>
  );
}
