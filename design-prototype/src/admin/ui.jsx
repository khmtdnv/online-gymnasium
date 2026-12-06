import React, { useEffect, useId, useRef, useState } from 'react'
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, ChevronLeft, ChevronRight, CircleAlert, ClipboardList, LockKeyhole, Search, X } from 'lucide-react'
import { classes, day, fullName, href, matches, sortPeople } from './data.js'

export function Button({ children, icon: Icon, tone = 'default', to, className = '', ...props }) {
  const style = `ad-btn ad-btn-${tone} ${className}`
  const contents = <>{Icon ? <Icon size={16} aria-hidden="true" /> : null}{children}</>
  return to ? <a href={to} className={style} {...props}>{contents}</a> : <button type="button" className={style} {...props}>{contents}</button>
}
export function Badge({ children, tone = 'neutral', dot = false }) {
  return <span className={`ad-badge ad-tone-${tone}`}>{dot ? <i aria-hidden="true" /> : null}{children}</span>
}
export function PageHeader({ title, desc, meta, children }) {
  return <header className="ad-page-header"><div><h1 tabIndex={-1}>{title}</h1><p>{desc}</p></div>{meta || children ? <div className="ad-page-actions">{meta}{children}</div> : null}</header>
}
export function Panel({ title, intro, action, children, className = '' }) {
  return <section className={`ad-panel ${className}`}>
    {title ? <div className="ad-panel-heading"><div><h2>{title}</h2>{intro ? <p>{intro}</p> : null}</div>{action}</div> : null}
    {children}
  </section>
}
export function Note({ title, children, tone = 'lav', icon: Icon = CircleAlert }) {
  return <aside className={`ad-note ad-tone-${tone}`}><Icon size={18} aria-hidden="true" /><div>{title ? <strong>{title}</strong> : null}<div>{children}</div></div></aside>
}
export function Restricted({ children }) {
  return <Note tone="warn" icon={LockKeyhole} title="Только для суперпользователя">{children} Для проверки сценария выберите «Суперпользователь» в меню «Доступ в стенде».</Note>
}
export function SearchBox({ label = 'Поиск', placeholder, value, onChange, testid }) {
  return <label className="ad-search"><Search size={16} aria-hidden="true" /><span className="ad-sr">{label}</span><input type="search" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} maxLength={200} data-testid={testid} /></label>
}
export function SelectFilter({ label, value, onChange, children, testid }) {
  return <label className="ad-filter"><span>{label}</span><select value={value} onChange={event => onChange(event.target.value)} data-testid={testid}>{children}</select></label>
}
export function ClassOptions() {
  return classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)
}
export function Switcher({ name, tabs, active, onChange }) {
  return <div className="ad-tabs" role="group" aria-label={name}>{tabs.map(([id, label]) => <button key={id} type="button" aria-pressed={active === id} onClick={() => onChange(id)}>{label}</button>)}</div>
}
export function Table({ label, columns, children, min = 620, empty = 'Измените фильтры или очистите строку поиска.' }) {
  if (!children?.length) return <div className="ad-empty" role="status"><ClipboardList size={25} aria-hidden="true" /><strong>Ничего не найдено</strong><p>{empty}</p></div>
  return <>
    <div className="ad-table-hint"><ArrowLeftRight size={13} aria-hidden="true" /> Прокрутите таблицу, чтобы увидеть все столбцы</div>
    <div className="ad-table-scroll" role="region" aria-label={label} tabIndex={0}><table style={{ '--ad-table-width': `${min}px` }}>
    <caption className="ad-sr">{label}</caption>
    <thead><tr>{columns.map(column => <th key={Array.isArray(column) ? column[0] : column} scope="col" className={Array.isArray(column) ? column[1] : undefined}>{Array.isArray(column) ? column[0] : column}</th>)}</tr></thead>
    <tbody>{children}</tbody>
    </table></div>
  </>
}
export function usePaging(rows, size = 8) {
  const [offset, setOffset] = useState(0)
  const page = Math.min(offset, Math.max(0, Math.ceil(rows.length / size) - 1))
  return { slice: rows.slice(page * size, (page + 1) * size), page, setPage: setOffset, total: rows.length, size }
}
export function TableFoot({ paging, hint }) {
  return <footer className="ad-table-foot"><span>{hint || (paging?.total ? `${paging.page * paging.size + 1}–${Math.min((paging.page + 1) * paging.size, paging.total)} из ${paging.total}` : 'Нет записей')}</span>
    {paging && paging.total > paging.size ? <div className="ad-paging">
      <Button icon={ChevronLeft} aria-label="Предыдущая страница" disabled={paging.page === 0} onClick={() => paging.setPage(paging.page - 1)} />
      <Button icon={ChevronRight} aria-label="Следующая страница" disabled={(paging.page + 1) * paging.size >= paging.total} onClick={() => paging.setPage(paging.page + 1)} />
    </div> : null}
  </footer>
}
export function Code({ children }) {
  return <code className="ad-code">{children}</code>
}
export function RecordName({ value, caption, color }) {
  return <div className="ad-record-name">{color ? <span className={`ad-initial ad-initial-${color}`} aria-hidden="true">{value.split(' ').slice(0, 2).map(word => word[0]).join('')}</span> : null}<div><strong>{value}</strong>{caption ? <small>{caption}</small> : null}</div></div>
}
export function MetricStrip({ entries }) {
  return <div className="ad-metrics">{entries.map(({ label, value, note, to, icon: Icon }) => {
    const inner = <><span>{Icon ? <Icon size={15} aria-hidden="true" /> : null}{label}</span><strong>{value}</strong><small>{note}</small>{to ? <ArrowUpRight size={17} className="ad-metric-arrow" aria-hidden="true" /> : null}</>
    return to ? <a key={label} className="ad-metric" href={href(to)}>{inner}</a> : <div key={label} className="ad-metric">{inner}</div>
  })}</div>
}
export function RowAction({ children = 'Открыть', onClick, label, testid }) {
  return <button type="button" className="ad-row-action" onClick={onClick} aria-label={label} data-testid={testid}>{children}<ChevronRight size={14} aria-hidden="true" /></button>
}
export function Drawer({ title, subtitle, close, children }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    const trigger = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (trigger instanceof HTMLElement && trigger !== document.body && trigger.isConnected) trigger.focus({ preventScroll: true })
      else document.querySelector('.ad-main h1')?.focus({ preventScroll: true })
    }
  }, [])
  return <dialog ref={ref} className="ad-drawer" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="ad-drawer-inner">
      <header className="ad-drawer-head"><div><h2 id={titleId}>{title}</h2>{subtitle ? <p>{subtitle}</p> : null}</div><Button icon={X} aria-label="Закрыть панель" onClick={close} /></header>
      <div className="ad-drawer-body">{children}</div>
    </div>
  </dialog>
}
export function Details({ entries }) {
  return <dl className="ad-details">{entries.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value === '' ? '—' : value ?? '—'}</dd></div>)}</dl>
}
export function Field({ label, hint, children }) {
  return <label className="ad-field"><span>{label}</span>{children}{hint ? <small>{hint}</small> : null}</label>
}
export function Check({ children, ...props }) {
  return <label className="ad-check"><input type="checkbox" {...props} /><span>{children}</span></label>
}
export function Form({ onSubmit, submit, close, children, danger = false, testid }) {
  const [error, setError] = useState('')
  const resultRef = useRef(null)
  useEffect(() => {
    if (error) resultRef.current?.focus({ preventScroll: false })
  }, [error])
  return <form className="ad-form" noValidate data-testid={testid} onSubmit={event => {
    event.preventDefault()
    const message = onSubmit(new FormData(event.currentTarget))
    setError(message || '')
    if (message === error && message) resultRef.current?.focus()
  }}>
    {children}
    {error ? <div className="ad-form-error" role="alert" tabIndex={-1} ref={resultRef}><CircleAlert size={18} aria-hidden="true" />{error}</div> : null}
    <div className="ad-form-actions"><Button tone="secondary" onClick={close}>Отмена</Button><Button tone={danger ? 'danger' : 'primary'} type="submit">{submit}</Button></div>
  </form>
}
export function PersonPicker({ people, role, label, value, onChange }) {
  const [query, setQuery] = useState('')
  const term = query.trim()
  const eligible = people.filter(item => role === item.role).toSorted(sortPeople)
  const hasShortTerm = term.length === 1
  const found = hasShortTerm ? [] : eligible.filter(item => matches(term, fullName(item), `${item.first} ${item.last}`, item.id))
  const selected = eligible.find(item => item.id === value)
  return <fieldset className="ad-person-picker"><legend>{label}</legend>
    <SearchBox label={`Поиск: ${label.toLocaleLowerCase('ru')}`} value={query} onChange={setQuery} placeholder="Введите имя или ID" />
    {selected && !found.some(item => item.id === selected.id) ? <p className="ad-picker-selection">Выбрано: {fullName(selected)}</p> : null}
    <div className="ad-picker-list">{found.length ? found.map(item => <label key={item.id} className="ad-picker-option">
      <input type="radio" name={`picker-${role}`} checked={item.id === value} onChange={() => onChange(item.id)} value={item.id} />
      <span>{fullName(item)}<small>{item.id}</small></span>
    </label>) : <p>{hasShortTerm ? 'Введите минимум 2 символа.' : 'Нет совпадений. Проверьте имя или ID.'}</p>}</div>
  </fieldset>
}
export function AuditTable({ rows, open }) {
  return <Table label="Журнал событий" columns={['Событие', 'Оператор', 'Объект', 'Дата и время', ['Действие', 'ad-action-cell']]} min={680}>{rows.map(row => <tr key={row.id}>
    <td><RecordName value={row.action} caption={row.area} /></td><td>{row.actor}</td><td><Code>{row.object}</Code></td><td className="ad-nowrap">{day(row.date)}, {row.time}</td><td className="ad-action-cell"><RowAction onClick={() => open({ type: 'audit', id: row.id })} label={`Подробности события ${row.id}`}>Детали</RowAction></td>
  </tr>)}</Table>
}
export function Trend({ value }) {
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight
  return <span className={`ad-trend ${value < 0 ? 'ad-trend-down' : ''}`}><Icon size={15} aria-hidden="true" />{value >= 0 ? '+' : '−'}{Math.abs(value).toFixed(2).replace('.', ',')}</span>
}
