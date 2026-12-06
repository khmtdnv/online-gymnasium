import React, { useState } from 'react'
import { CalendarDays, CreditCard, FlaskConical, Gauge, LockKeyhole, Plus, RefreshCcw, Undo2 } from 'lucide-react'
import { amount, classes, className, dateDistance, day, decimal, DEMO_DAY, fullName, matches, PAY_STATUS, person, progress, shortName, STATUS_TONE } from './data.js'
import { AuditTable, Badge, Button, Check, ClassOptions, Code, Details, Drawer, Field, Form, MetricStrip, Note, PageHeader, Panel, RecordName, Restricted, RowAction, SearchBox, SelectFilter, Switcher, Table, TableFoot, Trend, usePaging } from './ui.jsx'

const sampleProvider = '31d5f610-0534-4fa9-9db6-8badff3d1048'
const paymentProviderPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SANDBOX_CODE = 'ДЕМО'

export function PaymentsPage({ state, open, superuser }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const rows = superuser ? state.payments.filter(item => (!status || item.status === status) && matches(query, item.id, item.order, fullName(person(state, item.person)), shortName(person(state, item.person)), item.provider)) : []
  const paging = usePaging(rows, 50)
  const pending = state.payments.filter(item => item.status === 'pending')
  const confirmed = state.payments.filter(item => item.status === 'paid')
  return <>
    <PageHeader title="Платежи" desc="Реестр платежей, сверка с провайдером и полный возврат." meta={<Badge tone="lav" dot>Тестовая среда</Badge>} />
    {!superuser ? <Restricted>Реестр и финансовые операции скрыты для сотрудника.</Restricted> : <>
      <MetricStrip entries={[
        { label: 'Подтверждённые платежи', value: amount(confirmed.reduce((sum, item) => sum + item.sum, 0)), note: `Платежей: ${confirmed.length}`, icon: CreditCard },
        { label: 'Ожидают подтверждения', value: pending.length, note: 'Сверка не завершает платёж', icon: RefreshCcw },
        { label: 'Возврат запрошен', value: state.payments.filter(item => item.status === 'refund').length, note: 'Нужен финальный статус', icon: Undo2 },
      ]} />
      <Panel title="Реестр платежей" intro="ЮKassa — только симуляция. Ни одна операция не затрагивает реальные деньги.">
        <div className="ad-toolbar"><SearchBox label="Поиск платежей" placeholder="Платёж, счёт или ученик" value={query} onChange={value => { setQuery(value); paging.setPage(0) }} />
          <SelectFilter label="Статус платежа" value={status} onChange={value => { setStatus(value); paging.setPage(0) }}><option value="">Все статусы</option>{Object.entries(PAY_STATUS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</SelectFilter></div>
        <Table label="Платежи" columns={['Платёж / счёт', 'Ученик', ['Сумма', 'ad-num'], 'Статус провайдера', 'Создан', ['Действие', 'ad-action-cell']]} min={790}>
          {paging.slice.map(item => <tr key={item.id} data-testid={`admin-payment-${item.id}`}>
            <td><RecordName value={`#${item.id}`} caption={item.order} /></td><td>{shortName(person(state, item.person))}</td><td className="ad-num ad-nowrap"><strong>{amount(item.sum)}</strong></td>
            <td><Badge tone={STATUS_TONE[item.status]} dot>{PAY_STATUS[item.status]}</Badge>{item.reconciled && item.status === 'pending' ? <span className="ad-stack-hint">Сверка принята</span> : null}</td>
            <td className="ad-nowrap">{day(item.date)}</td><td className="ad-action-cell"><RowAction testid={`admin-payment-open-${item.id}`} label={`Открыть платёж ${item.id}`} onClick={() => open({ type: 'payment', id: item.id })}>Платёж</RowAction></td>
          </tr>)}
        </Table>
        <TableFoot paging={paging} />
      </Panel>
    </>}
  </>
}

export function PaymentDrawer({ popup, state, open, close, commit, superuser }) {
  if (!superuser) return <Drawer title="Нет доступа к платежам" close={close}><Restricted>Финансовые действия требуют прав Django.</Restricted></Drawer>
  const item = state.payments.find(row => row.id === Number(popup.id))
  if (!item) return <Drawer title="Платёж не найден" close={close}><Note>Откройте платёж из списка.</Note></Drawer>
  const refund = popup.type === 'refund'
  const reconcile = popup.type === 'reconcile'
  const statusCheck = popup.type === 'payment-check'
  const providerMayAnswer = (item.status === 'pending' && item.reconciled) || item.status === 'refund'
  const paymentDetails = <Details entries={[["Счёт", item.order], ["Ученик", fullName(person(state, item.person))], ["Сумма", amount(item.sum)], ["Статус", <Badge tone={STATUS_TONE[item.status]} dot>{PAY_STATUS[item.status]}</Badge>], ["UUID провайдера", item.provider ? <Code>{item.provider}</Code> : 'Не указан'], ...(item.refundKey ? [["Ключ операции", <Code>{item.refundKey}</Code>]] : [])]} />
  if (!refund && !reconcile && !statusCheck) return <Drawer title={`Платёж #${item.id}`} subtitle="Тестовый реестр ЮKassa" close={close}>
    {paymentDetails}
    <div className="ad-drawer-actions">
      {item.status === 'pending' && !item.reconciled ? <Button tone="primary" icon={RefreshCcw} data-testid="admin-reconcile" onClick={() => open({ type: 'reconcile', id: item.id })}>Сверить платёж</Button> : null}
      {item.status === 'paid' && !item.refundKey ? <Button tone="secondary" icon={Undo2} data-testid="admin-refund" onClick={() => open({ type: 'refund', id: item.id })}>Полный возврат</Button> : null}
      {providerMayAnswer ? <Button tone="primary" icon={RefreshCcw} data-testid="admin-payment-status" onClick={() => open({ type: 'payment-check', id: item.id })}>Проверить тестовый статус</Button> : null}
    </div>
    {providerMayAnswer ? <Note title="Запрос принят, результата ещё нет">{item.status === 'refund' ? 'Проверьте финальный статус возврата.' : 'Сверка связала платёж с UUID. Проверьте отдельный ответ провайдера.'}</Note> : null}
    {item.status === 'refunded' ? <Note tone="good" title="Возврат завершён в стенде">Повторный возврат недоступен.</Note> : null}
  </Drawer>
  const title = refund ? 'Полный возврат' : reconcile ? 'Сверить платёж' : 'Проверить тестовый статус'
  if ((refund && (item.status !== 'paid' || item.refundKey)) || (reconcile && (item.status !== 'pending' || item.reconciled)) || (statusCheck && !providerMayAnswer)) {
    return <Drawer title={title} close={close}><Note>Статус платежа изменился. Откройте его карточку заново.</Note></Drawer>
  }
  return <Drawer title={title} subtitle={`Платёж #${item.id} · ${amount(item.sum)}`} close={close}>
    <Form close={close} submit={refund ? 'Запросить полный возврат' : reconcile ? 'Отправить на сверку' : 'Получить тестовый статус'} danger={refund} testid={`admin-${popup.type}-form`} onSubmit={data => {
      if (!superuser) return 'Для операции нужны права суперпользователя.'
      const provider = reconcile ? (data.get('provider') || '').trim().toLowerCase() : item.provider
      if (reconcile && !paymentProviderPattern.test(provider)) return 'Введите UUID платежа провайдера в формате 8-4-4-4-12.'
      if (reconcile && state.payments.some(other => other.id !== item.id && other.provider === provider)) return 'Этот UUID уже привязан к другому платежу.'
      if (!statusCheck && data.get('sandbox').trim().toLocaleUpperCase('ru') !== SANDBOX_CODE) return `Введите учебный код ${SANDBOX_CODE}. Реальные данные не нужны.`
      if (refund && !data.has('confirm')) return 'Подтвердите полный возврат суммы.'
      const patch = refund ? { status: 'refund', refundKey: `sandbox-${item.id}-refund` } : reconcile ? { provider, reconciled: true } : { status: item.status === 'refund' ? 'refunded' : 'paid' }
      const action = refund ? 'Запрошен полный возврат' : reconcile ? 'Принят запрос на сверку' : 'Получен тестовый статус'
      commit(model => ({ ...model, payments: model.payments.map(row => row.id === item.id ? { ...row, ...patch } : row) }), {
        action, object: `#${item.id}`, area: 'Финансы', detail: refund ? `Ключ операции: ${patch.refundKey}. Финальный статус ещё не получен.` : reconcile ? `UUID: ${provider}. Статус платежа не изменился.` : `Статус: ${PAY_STATUS[patch.status]}.`,
      }, refund ? 'Возврат запрошен. Проверьте финальный статус.' : reconcile ? 'Запрос на сверку принят. Статус не изменился.' : 'Тестовый статус обновлён')
    }}>
      <Note icon={FlaskConical} title="Только симуляция">{statusCheck ? 'Условный ответ провайдера подтвердит результат на стенде. Сетевой запрос не отправляется.' : <>В рабочей системе нужна повторная аутентификация администратора портала. Здесь её заменяет код <strong>{SANDBOX_CODE}</strong>. Не вводите реальные данные.</>}</Note>
      {reconcile ? <Field label="UUID платежа провайдера" hint={`Учебный пример: ${sampleProvider}`}><input name="provider" maxLength={36} autoComplete="off" spellCheck="false" required /></Field> : null}
      {!statusCheck ? <Field label="Учебный код подтверждения"><input name="sandbox" autoComplete="off" maxLength={12} required /></Field> : null}
      {refund ? <><Details entries={[["Возвращается целиком", amount(item.sum)], ["Ключ от повторной операции", <Code>{`sandbox-${item.id}-refund`}</Code>]]} />
        <Check name="confirm" required>Подтверждаю полный тестовый возврат</Check></> : null}
    </Form>
  </Drawer>
}

const defaultRange = { from: '2026-11-01', to: DEMO_DAY, cls: '' }
export function AnalyticsPage({ state, open, superuser }) {
  const [tab, setTab] = useState('progress')
  const [range, setRange] = useState(defaultRange)
  const [draft, setDraft] = useState(defaultRange)
  const [message, setMessage] = useState('')
  const [area, setArea] = useState('')
  const within = row => row.date >= range.from && row.date <= range.to && (!range.cls || row.classId === range.cls)
  const rows = progress.filter(within)
  const audit = state.audit.filter(row => within(row) && (!area || row.area === area))
  const paging = usePaging(audit, 50)
  const clear = () => { setRange(defaultRange); setDraft(defaultRange); setMessage(''); setArea(''); paging.setPage(0) }
  const update = (key, value) => setDraft(current => ({ ...current, [key]: value }))
  return <>
    <PageHeader title="Аналитика" desc="Успеваемость классов и аудит событий Gateway." />
    {!superuser ? <Restricted>Показатели и аудит Gateway недоступны для сотрудника. Журнал записей Django доступен отдельно в разделе «Система» при наличии модельного права.</Restricted> : <>
      <Switcher name="Разделы аналитики" tabs={[["progress", "Успеваемость"], ["audit", "Аудит событий"]]} active={tab} onChange={setTab} />
      <Panel className="ad-analysis-filter">
        <form className="ad-toolbar ad-range-toolbar" noValidate onSubmit={event => {
          event.preventDefault()
          if (!draft.from || !draft.to) return setMessage('Укажите обе даты.')
          if (draft.from > draft.to) return setMessage('Дата окончания не может быть раньше даты начала.')
          if (dateDistance(draft.from, draft.to) + 1 > 365) return setMessage('Выберите период не длиннее 365 дней.')
          setRange(draft); setMessage(''); paging.setPage(0)
        }}>
          <Field label="С даты"><input name="from" type="date" value={draft.from} onChange={event => update('from', event.target.value)} required /></Field>
          <Field label="По дату"><input name="to" type="date" value={draft.to} onChange={event => update('to', event.target.value)} required /></Field>
          <SelectFilter label="Класс" value={draft.cls} onChange={value => update('cls', value)}><option value="">Все классы</option><ClassOptions /></SelectFilter>
          <Button tone="primary" type="submit">Применить фильтры</Button><Button tone="secondary" onClick={clear}>Сбросить</Button>
        </form>
        {message ? <p role="alert" className="ad-range-error">{message}</p> : null}
      </Panel>
      {tab === 'progress' ? <>
        <MetricStrip entries={[
          { label: 'Классы в выборке', value: new Set(rows.map(row => row.classId)).size, note: 'С данными за выбранный период' },
          { label: 'Средний балл', value: rows.length ? decimal(rows.reduce((sum, row) => sum + row.grade, 0) / rows.length) : '—', note: 'Среднее по строкам отчёта' },
          { label: 'Посещаемость', value: rows.length ? `${Math.round(rows.reduce((sum, row) => sum + row.attendance, 0) / rows.length)}%` : '—', note: 'Среднее по строкам отчёта' },
        ]} />
        <Panel title="Успеваемость по классам" intro={`${day(range.from)} — ${day(range.to)} · ${range.cls ? `класс ${className(range.cls)}` : 'все классы'}`}>
          <Table label="Показатели классов" columns={['Класс', 'Предмет', ['Ученики', 'ad-num'], ['Средний балл', 'ad-num'], 'Посещаемость', 'Изменение балла', 'Дата']} min={780}>
            {rows.map(row => <tr key={`${row.classId}-${row.subject}`}><td><strong>{className(row.classId)}</strong></td><td>{row.subject}</td><td className="ad-num">{row.count}</td><td className="ad-num"><strong>{decimal(row.grade)}</strong></td>
              <td><div className="ad-attendance"><span>{row.attendance}%</span><meter min={0} max={100} value={row.attendance} aria-label={`Посещаемость: ${row.attendance}%`} /></div></td><td><Trend value={row.delta} /></td><td className="ad-nowrap">{day(row.date)}</td></tr>)}
          </Table>
          <TableFoot hint={`Строк: ${rows.length} · отчёт для просмотра`} />
        </Panel>
      </> : <Panel title="Аудит событий" intro={`${day(range.from)} — ${day(range.to)} · только чтение`}>
        <div className="ad-toolbar"><SelectFilter label="Область" value={area} onChange={value => { setArea(value); paging.setPage(0) }}><option value="">Все области</option>{['Пользователи', 'Классы', 'Финансы', 'Система'].map(item => <option key={item}>{item}</option>)}</SelectFilter></div>
        <AuditTable rows={paging.slice} open={open} /><TableFoot paging={paging} />
      </Panel>}
    </>}
  </>
}

const week = [
  ['2026-12-07', 'Пн', '7 декабря'], ['2026-12-08', 'Вт', '8 декабря'], ['2026-12-09', 'Ср', '9 декабря'], ['2026-12-10', 'Чт', '10 декабря'], ['2026-12-11', 'Пт', '11 декабря'],
]
const lessonMinutes = item => {
  const mins = value => value.split(':').reduce((hours, unit) => 60 * hours + Number(unit), 0)
  return mins(item.to) - mins(item.from)
}
export function SchedulePage({ state, open, lessons }) {
  const [tab, setTab] = useState('lessons')
  const [date, setDate] = useState(week[0][0])
  const [cls, setCls] = useState('')
  const rows = lessons.filter(item => item.day === date && (!cls || item.classId === cls)).toSorted((a, b) => a.from.localeCompare(b.from))
  const working = rows.filter(item => item.status !== 'Отменён')
  const workload = [...new Set(working.map(item => item.classId))].map(id => {
    const lessons = working.filter(item => item.classId === id)
    return { id, count: lessons.length, minutes: lessons.reduce((total, item) => total + lessonMinutes(item), 0), subjects: lessons.map(item => item.subject).join(', ') }
  })
  return <>
    <PageHeader title="Расписание" desc="Управление занятиями и обзор нагрузки класса." meta={<Badge tone="lav">Инструмент портала · демо</Badge>} />
    <Note icon={CalendarDays} title="Отдельный инструмент портала">В Django Backoffice нет редактора уроков. Ниже — прототип портального расписания: изменения действуют только в этом кабинете и сбрасываются после перезагрузки.</Note>
    <Switcher name="Разделы расписания" tabs={[["lessons", "Занятия"], ["workload", "Нагрузка класса"]]} active={tab} onChange={setTab} />
    <Panel title={tab === 'lessons' ? 'Неделя 7–11 декабря' : 'Дневная нагрузка'} intro={tab === 'lessons' ? 'Время Екатеринбурга (UTC+5)' : 'Демонстрационный расчёт по занятиям дня. Отменённые уроки не учитываются.'} action={tab === 'lessons' && <Button icon={Plus} tone="primary" data-testid="admin-create-lesson" onClick={() => open({ type: 'create-lesson', date, cls })}>Создать занятие</Button>}>
      <div className="ad-toolbar ad-schedule-bar">
        <div className="ad-week" role="group" aria-label="Дни недели">{week.map(([id, short, label]) => <button key={id} type="button" aria-pressed={id === date} aria-label={label} onClick={() => setDate(id)}><span>{short}</span><strong>{id.slice(-2)}</strong></button>)}</div>
        <SelectFilter label="Класс" value={cls} onChange={setCls}><option value="">Все классы</option><ClassOptions /></SelectFilter>
      </div>
      {tab === 'lessons' ? <Table label="Занятия на выбранный день" columns={['Время', 'Предмет', 'Класс', 'Преподаватель', 'Статус', ['Действие', 'ad-action-cell']]} min={720} empty="На этот день в выборке нет занятий. Выберите другой день или класс.">
        {rows.map(item => <tr key={item.id}>
          <td className="ad-nowrap"><strong>{item.from}</strong>–{item.to}</td><td><RecordName value={item.subject} caption={item.id} /></td><td>{className(item.classId)}</td><td>{shortName(person(state, item.teacher))}</td>
          <td><Badge tone={item.status === 'Отменён' ? 'neutral' : 'good'} dot>{item.status}</Badge></td><td className="ad-action-cell"><RowAction onClick={() => open({ type: 'lesson', id: item.id })} label={`Детали занятия ${item.id}`}>Детали</RowAction></td>
        </tr>)}
      </Table> : <Table label="Нагрузка на выбранный день" columns={['Класс', 'Предметы', ['Занятия', 'ad-num'], ['Минуты', 'ad-num']]} min={490} empty="В этот день нет запланированных занятий в выбранных классах.">
        {workload.map(item => <tr key={item.id}><td><RecordName value={className(item.id)} /></td><td>{item.subjects}</td><td className="ad-num">{item.count}</td><td className="ad-num"><strong>{item.minutes}</strong></td></tr>)}
      </Table>}
      <TableFoot hint={tab === 'lessons' ? `Занятий: ${rows.length} · ${day(date)}` : `Классов с занятиями: ${workload.length} · ${day(date)}`} />
    </Panel>
    {tab === 'workload' ? <Note icon={Gauge} title="Где считается нагрузка">В рабочем продукте отчёт за день и класс открывается на странице <Code>/workload</Code> портала. У Backoffice нет отдельного инструмента нагрузки.</Note> : null}
  </>
}

const subjects = ['Алгебра', 'Геометрия', 'История', 'Литература', 'Русский язык', 'Физика']

export function LessonDrawer({ popup, state, lessons, close, open, commitLesson }) {
  const { type, id } = popup
  const creating = type === 'create-lesson'
  const row = lessons.find(item => item.id === id)
  const teachers = state.people.filter(item => item.role === 'teacher')
  if (!creating && !row) return <Drawer title="Занятие не найдено" close={close}><Note>Проверьте расписание на выбранную дату.</Note></Drawer>
  if (type === 'cancel-lesson') return <Drawer title="Отменить занятие" subtitle={row.subject} close={close}>
    <Form testid="admin-cancel-lesson-form" danger submit="Подтвердить отмену" close={close} onSubmit={data => {
      if (row.status === 'Отменён') return 'Занятие уже отменено.'
      if (!data.get('confirm')) return 'Подтвердите отмену.'
      commitLesson({ ...row, status: 'Отменён' }, 'Занятие отменено в демо')
    }}>
      <Note tone="warn" title={`${day(row.day)}, ${row.from}–${row.to} · ${className(row.classId)}`}>Занятие останется в списке, но не будет учитываться в дневной нагрузке.</Note>
      <Check name="confirm">Подтверждаю отмену занятия</Check>
    </Form>
  </Drawer>
  if (creating || type === 'edit-lesson') return <Drawer title={creating ? 'Создать занятие' : 'Редактировать занятие'} subtitle="Расписание портала · демо" close={close}>
    <Form testid="admin-lesson-form" submit={creating ? 'Создать' : 'Сохранить'} close={close} onSubmit={data => {
      const details = Object.fromEntries(data)
      const { subject, classId, teacher, day: date, from, to } = details
      if (!subjects.includes(subject) || !classes.some(item => item.id === classId) || !teachers.some(item => item.id === teacher) || !week.some(([id]) => id === date)) return 'Укажите предмет, класс, преподавателя и день.'
      if (!from || !to || from >= to) return 'Окончание должно быть позже начала.'
      if (lessons.some(item => item.id !== id && item.status !== 'Отменён' && item.day === date && (item.classId === classId || item.teacher === teacher) && from < item.to && to > item.from)) return 'На это время уже назначено занятие у класса или преподавателя.'
      const lessonId = row?.id || `L-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
      commitLesson({ ...details, id: lessonId, status: 'Запланирован' }, creating ? 'Занятие создано в демо' : 'Изменения сохранены в демо')
    }}>
      <Field label="Предмет"><select name="subject" defaultValue={row?.subject || ''} required><option value="">Выберите предмет</option>{subjects.map(item => <option key={item}>{item}</option>)}</select></Field>
      <Field label="Класс"><select name="classId" defaultValue={row?.classId || popup.cls || ''} required><option value="">Выберите класс</option><ClassOptions /></select></Field>
      <Field label="Преподаватель"><select name="teacher" defaultValue={row?.teacher || ''} required><option value="">Выберите преподавателя</option>{teachers.map(item => <option key={item.id} value={item.id}>{fullName(item)}</option>)}</select></Field>
      <Field label="День"><select name="day" defaultValue={row?.day || popup.date} required>{week.map(([id, short, label]) => <option value={id} key={id}>{short}, {label}</option>)}</select></Field>
      <Field label="Начало"><input name="from" type="time" required defaultValue={row?.from || ''} /></Field>
      <Field label="Окончание"><input name="to" type="time" required defaultValue={row?.to || ''} /></Field>
    </Form>
  </Drawer>
  return <Drawer title={row.subject} subtitle="Расписание портала · демо" close={close}>
    <Details entries={[["Занятие", <Code>{row.id}</Code>], ["Когда", `${day(row.day)}, ${row.from}–${row.to} (UTC+5)`], ["Класс", className(row.classId)], ["Преподаватель", fullName(person(state, row.teacher))], ["Статус", row.status]]} />
    {row.status !== 'Отменён' && <div className="ad-form-actions">
      <Button tone="secondary" onClick={() => open({ type: 'edit-lesson', id })}>Редактировать</Button>
      <Button tone="danger" onClick={() => open({ type: 'cancel-lesson', id })}>Отменить занятие</Button>
    </div>}
    <Note icon={LockKeyhole} title="Корректировки в портале">В рабочей системе занятие меняется на <Code>/schedule</Code>. Этот стенд не связан с данными портала.</Note>
  </Drawer>
}
