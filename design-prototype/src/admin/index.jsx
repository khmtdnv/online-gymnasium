import React, { useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Boxes, CalendarDays, ChartNoAxesCombined, CircleAlert, ClipboardList, CreditCard, Database, GraduationCap, LayoutGrid, Link2, LockKeyhole, School, Settings2, ShieldCheck, UserRoundPlus, UsersRound } from 'lucide-react'
import { auditMeta, classes, day, DEMO_DAY, href, initialRegistry, schedule } from './data.js'
import { Badge, Button, Code, MetricStrip, Note, PageHeader, Panel, RecordName, RowAction, Table, TableFoot } from './ui.jsx'
import { AssignmentDrawer, ClassesPage, EnrollmentDrawer, LinkDrawer, StudentsPage, UserDrawer, UsersPage } from './directory.jsx'
import { AnalyticsPage, LessonDrawer, PaymentDrawer, PaymentsPage, SchedulePage } from './operations.jsx'
import { EntitiesPage, GovernanceDrawer, SystemPage } from './governance.jsx'
import './style.css'

const nav = [
  ['Реестры', [
    ['home', 'Обзор', LayoutGrid], ['users', 'Пользователи', UsersRound], ['students', 'Ученики', GraduationCap], ['classes', 'Классы', School], ['schedule', 'Расписание', CalendarDays],
  ]],
  ['Контроль', [
    ['payments', 'Платежи', CreditCard], ['analytics', 'Аналитика', ChartNoAxesCombined], ['entities', 'Сущности', Boxes], ['system', 'Система', Settings2],
  ]],
]
const pages = { home: HomePage, users: UsersPage, students: StudentsPage, classes: ClassesPage, schedule: SchedulePage, payments: PaymentsPage, analytics: AnalyticsPage, entities: EntitiesPage, system: SystemPage }
const drawers = {
  'create-user': UserDrawer, 'edit-user': UserDrawer, user: UserDrawer, link: LinkDrawer,
  enroll: EnrollmentDrawer, student: EnrollmentDrawer, transfer: EnrollmentDrawer, end: EnrollmentDrawer,
  assignment: AssignmentDrawer, unassign: AssignmentDrawer,
  payment: PaymentDrawer, reconcile: PaymentDrawer, refund: PaymentDrawer, 'payment-check': PaymentDrawer,
  lesson: LessonDrawer, 'create-lesson': LessonDrawer, 'edit-lesson': LessonDrawer, 'cancel-lesson': LessonDrawer,
  audit: GovernanceDrawer, 'django-audit': GovernanceDrawer, entity: GovernanceDrawer, document: GovernanceDrawer,
  group: GovernanceDrawer, 'create-group': GovernanceDrawer, 'edit-group': GovernanceDrawer, 'django-user': GovernanceDrawer, 'edit-django-user': GovernanceDrawer,
}
const deepDrawer = { users: 'user', students: 'student', payments: 'payment' }

function Rail({ page, access, setAccess }) {
  const profile = auditMeta[access]
  return <aside className="ad-rail">
    <a className="ad-brand" href={href('home')}><span className="ad-brand-mark"><Database aria-hidden="true" size={19} /></span><span><strong>Backoffice</strong><small>Панель Django</small></span></a>
    <nav className="ad-nav" aria-label="Разделы Backoffice">{nav.map(([title, items]) => <div key={title} className="ad-nav-group">
      <span>{title}</span>{items.map(([id, label, Icon]) => <a href={href(id)} key={id} aria-current={page === id ? 'page' : undefined}><Icon size={16} aria-hidden="true" />{label}{access !== 'superuser' && ['payments', 'analytics'].includes(id) ? <LockKeyhole className="ad-nav-lock" size={12} aria-hidden="true" /> : null}</a>)}
    </div>)}</nav>
    <div className="ad-profile">
      <div className="ad-profile-person"><ShieldCheck size={18} aria-hidden="true" /><span><strong>{profile.name}</strong><small>Доступ Django</small></span></div>
      <label className="ad-access-label"><span>Доступ в стенде</span><select data-testid="admin-access" value={access} onChange={event => setAccess(event.target.value)}><option value="staff">Сотрудник (staff)</option><option value="superuser">Суперпользователь</option></select></label>
    </div>
  </aside>
}

function HomePage({ state, open, superuser }) {
  const unassigned = state.people.filter(item => item.role === 'student' && !state.periods.some(p => p.person === item.id && !p.end)).length
  const noTeacher = classes.filter(item => !state.assignments.some(a => a.classId === item.id && !a.end)).length
  const unsettled = state.payments.filter(item => ['pending', 'refund'].includes(item.status))
  const actions = [
    { icon: UserRoundPlus, title: 'Создать пользователя', text: 'Учётная запись портала', type: 'create-user' },
    { icon: Link2, title: 'Связать родителя', text: 'Доступ к кабинету ученика', type: 'link' },
    { icon: GraduationCap, title: 'Добавить в класс', text: 'Открыть учебный период', type: 'enroll' },
    { icon: UsersRound, title: 'Назначить преподавателя', text: 'Назначение в журнале', type: 'assignment' },
  ]
  return <>
    <PageHeader title="Обзор операций" desc="Управление учётными записями, учебными периодами и доступом к данным." />
    <div className="ad-brief">
      <div className="ad-brief-date"><CalendarDays size={18} aria-hidden="true" /><span>Понедельник, 7 декабря</span></div>
      <span className="ad-brief-mode"><i aria-hidden="true" />Демонстрационные данные</span>
      <a href={href('system')}><ShieldCheck size={16} aria-hidden="true" />{superuser ? 'Суперпользователь' : 'Сотрудник'}<ArrowUpRight size={14} aria-hidden="true" /></a>
    </div>
    <MetricStrip entries={[
      { label: 'Учётные записи', value: state.people.length, note: 'Реестр пользователей портала', to: 'users', icon: UsersRound },
      { label: 'Ученики без класса', value: unassigned, note: 'Проверьте учебные периоды', to: 'students', icon: GraduationCap },
      { label: superuser ? 'Платежи в работе' : 'Классы без преподавателя', value: superuser ? unsettled.length : noTeacher, note: superuser ? 'Сверка и возвраты в стенде' : 'Проверьте назначения', to: superuser ? 'payments' : 'classes', icon: superuser ? CreditCard : School },
    ]} />
    <div className="ad-overview-grid">
      <Panel title="Требуют внимания" intro="Открытые вопросы в рабочей выборке." className="ad-queue">
        <div className="ad-queue-list">
          <a href={href('students')}><span className="ad-queue-icon"><GraduationCap size={19} aria-hidden="true" /></span><span><strong>Ученики без действующего зачисления</strong><small>{unassigned ? 'Откройте периоды ученика и проверьте его класс.' : 'Все ученики имеют действующий период.'}</small></span><Badge tone={unassigned ? 'warn' : 'good'}>{unassigned}</Badge><ArrowUpRight size={16} aria-hidden="true" /></a>
          <a href={href('classes')}><span className="ad-queue-icon"><School size={18} aria-hidden="true" /></span><span><strong>Классы без назначений</strong><small>{noTeacher ? 'Назначьте преподавателя в учебном журнале.' : 'У всех классов есть назначения.'}</small></span><Badge tone={noTeacher ? 'warn' : 'good'}>{noTeacher}</Badge><ArrowUpRight size={16} aria-hidden="true" /></a>
          {superuser ? <a href={href('payments', unsettled[0]?.id)}><span className="ad-queue-icon"><CreditCard size={18} aria-hidden="true" /></span><span><strong>Платежи без финального статуса</strong><small>{unsettled.length ? 'Проверьте тестовую сверку или возврат.' : 'Нет незавершённых запросов.'}</small></span><Badge tone={unsettled.length ? 'lav' : 'good'}>{unsettled.length}</Badge><ArrowUpRight size={16} aria-hidden="true" /></a> : null}
        </div>
      </Panel>
      <Panel title="Быстрые действия" className="ad-quick">
        <div className="ad-quick-list">{actions.map(({ icon: Icon, title, text, type }) => <button key={type} type="button" onClick={() => open({ type })}><Icon size={17} aria-hidden="true" /><span><strong>{title}</strong><small>{text}</small></span><ArrowDownRight size={15} aria-hidden="true" /></button>)}</div>
      </Panel>
    </div>
    <Panel title="Последние действия" intro="Записи журнала Django, доступные только для просмотра." action={<Button to={href('system')} tone="secondary" icon={ClipboardList}>Журнал Django</Button>}>
      <Table label="Последние действия" columns={['Событие', 'Объект', 'Оператор', 'Дата и время', ['Действие', 'ad-action-cell']]} min={670}>
        {state.djangoAudit.slice(0, 4).map(row => <tr key={row.id}><td><RecordName value={row.action} caption={row.area} /></td><td><Code>{row.object}</Code></td><td>{row.actor}</td><td className="ad-nowrap">{day(row.date)}, {row.time}</td><td className="ad-action-cell"><RowAction onClick={() => open({ type: 'django-audit', id: row.id })} label={`Подробности события ${row.id}`}>Детали</RowAction></td></tr>)}
      </Table><TableFoot hint="Только чтение" />
    </Panel>
    <Note icon={CircleAlert}>Это отдельный стенд Django Backoffice. Действия не передаются в портал; изменения сохраняются только до перезагрузки или смены кабинета.</Note>
  </>
}

export default function Role({ page = 'home', id, notify }) {
  const currentPage = Object.hasOwn(pages, page) ? page : 'home'
  const [state, setState] = useState(initialRegistry)
  const [lessons, setLessons] = useState(schedule)
  const [access, setAccess] = useState('superuser')
  const [local, setLocal] = useState(null)
  const locationKey = `${currentPage}/${id || ''}`
  const popup = local?.locationKey === locationKey ? local.popup : id && deepDrawer[currentPage] ? { type: deepDrawer[currentPage], id } : null
  const open = next => setLocal({ locationKey, popup: next })
  const close = () => {
    setLocal({ locationKey, popup: null })
    if (id && deepDrawer[currentPage]) window.location.hash = href(currentPage)
  }
  const superuser = access === 'superuser'
  const commit = (update, event, result) => {
    const { django = false, ...detail } = event
    setState(model => {
      const serial = model.serial + 1
      const minute = 600 + (serial - 40) % 720
      const time = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
      const row = { ...detail, id: `${django ? 'ADM' : 'АУД'}-${String(serial).padStart(3, '0')}`, date: DEMO_DAY, time, actor: auditMeta[access].name }
      const next = update(model)
      return { ...next, serial, audit: django ? model.audit : [row, ...model.audit], djangoAudit: django || detail.area !== 'Финансы' ? [{ ...row, id: `ADM-${String(serial).padStart(3, '0')}` }, ...model.djangoAudit] : model.djangoAudit }
    })
    setLocal({ locationKey, popup: null })
    notify?.(result)
  }
  const commitLesson = (lesson, result) => {
    setLessons(rows => rows.some(row => row.id === lesson.id)
      ? rows.map(row => row.id === lesson.id ? lesson : row) : [...rows, lesson])
    close()
    notify?.(result)
  }
  const Page = pages[currentPage]
  const DrawerPage = popup ? drawers[popup.type] : null
  return <div className="ad-workspace" data-testid="admin-backoffice">
    <Rail page={currentPage} access={access} setAccess={next => { setAccess(next); close() }} />
    <section className="ad-main" aria-label="Рабочая область Backoffice"><Page state={state} lessons={lessons} open={open} superuser={superuser} /></section>
    {DrawerPage ? <DrawerPage key={`${locationKey}/${popup.type}/${popup.id || ''}`} popup={popup} state={state} lessons={lessons} open={open} close={close} commit={commit} commitLesson={commitLesson} superuser={superuser} /> : null}
  </div>
}
