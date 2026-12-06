import React, { useState } from 'react'
import { ArrowLeftRight, Link2, Plus, UserRoundPlus, UsersRound } from 'lucide-react'
import { activePeriod, classes, CLASS_STATUS, className, day, DEMO_DAY, fullName, lastPeriod, matches, person, ROLE, sortPeople, STATUS_TONE } from './data.js'
import { Badge, Button, Check, ClassOptions, Code, Details, Drawer, Field, Form, MetricStrip, Note, PageHeader, Panel, PersonPicker, RecordName, RowAction, SearchBox, SelectFilter, Switcher, Table, TableFoot, usePaging } from './ui.jsx'

const personColors = { student: 'lav', parent: 'peach', teacher: 'mint', admin: 'blue' }
const personMatches = (query, item) => matches(query, fullName(item), `${item.first} ${item.last}`, item.id)

export function UsersPage({ state, open }) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const shortQuery = query.trim().length === 1
  const rows = shortQuery ? [] : state.people.filter(item => (!role || item.role === role) && personMatches(query, item)).toSorted(sortPeople)
  const paging = usePaging(rows)
  return <>
    <PageHeader title="Пользователи" desc="Учётные записи портала: создание, поиск, изменение ФИО и семейные связи.">
      <Button icon={UserRoundPlus} tone="primary" data-testid="admin-create-user" onClick={() => open({ type: 'create-user' })}>Создать пользователя</Button>
      <Button icon={Link2} tone="secondary" onClick={() => open({ type: 'link' })}>Связать родителя</Button>
    </PageHeader>
    <MetricStrip entries={[
      { label: 'Учётные записи', value: state.people.length, note: 'Демонстрационная выборка' },
      { label: 'Ученики', value: state.people.filter(item => item.role === 'student').length, note: 'Зачисления — в отдельном реестре', to: 'students' },
      { label: 'Связи с родителями', value: state.links.length, note: 'Доступ к данным связанных детей' },
    ]} />
    <Panel title="Реестр пользователей" intro="Пользователи Gateway, не системные учётные записи Django.">
      <div className="ad-toolbar"><SearchBox label="Поиск пользователей" placeholder="Фамилия, имя или ID" value={query} onChange={value => { setQuery(value); paging.setPage(0) }} testid="admin-user-search" />
        <SelectFilter label="Роль портала" value={role} onChange={value => { setRole(value); paging.setPage(0) }}><option value="">Все роли</option>{Object.entries(ROLE).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</SelectFilter>
      </div>
      <Table label="Пользователи портала" columns={['Пользователь', 'Роль портала', 'Связи', 'Создан', ['Действие', 'ad-action-cell']]} min={685}
        empty={shortQuery ? 'Введите минимум 2 символа.' : 'Проверьте имя, ID или выбранную роль.'}>
        {paging.slice.map(item => {
          const count = state.links.filter(link => link.parent === item.id || link.student === item.id).length
          return <tr key={item.id} data-testid={`admin-user-${item.id}`}>
            <td><RecordName value={fullName(item)} caption={item.id} color={personColors[item.role]} /></td><td><Badge tone={personColors[item.role]}>{ROLE[item.role]}</Badge></td>
            <td>{item.role === 'student' || item.role === 'parent' ? count || 'Нет' : '—'}</td><td className="ad-nowrap">{day(item.created)}</td>
            <td className="ad-action-cell"><RowAction onClick={() => open({ type: 'user', id: item.id })} label={`Карточка пользователя ${fullName(item)}`} testid={`admin-user-open-${item.id}`}>Карточка</RowAction></td>
          </tr>
        })}
      </Table>
      <TableFoot paging={paging} />
    </Panel>
  </>
}

export function StudentsPage({ state, open }) {
  const [query, setQuery] = useState('')
  const [cls, setCls] = useState('')
  const [status, setStatus] = useState('')
  const allRows = state.people.filter(item => item.role === 'student').toSorted(sortPeople).map(item => {
    const period = activePeriod(state.periods, item.id) || lastPeriod(state.periods, item.id)
    return { item, period, status: period ? period.end ? 'ended' : 'active' : 'none' }
  })
  const rows = allRows.filter(row => (!cls || row.period?.classId === cls) && (!status || row.status === status) && personMatches(query, row.item))
  const paging = usePaging(rows)
  return <>
    <PageHeader title="Ученики" desc="Зачисления в классы, переводы и история учебных периодов.">
      <Button icon={Plus} tone="primary" data-testid="admin-enroll" onClick={() => open({ type: 'enroll' })}>Добавить в класс</Button>
    </PageHeader>
    <MetricStrip entries={[
      { label: 'Действующие зачисления', value: allRows.filter(row => row.status === 'active').length, note: 'По демо-реестру' },
      { label: 'Без зачисления', value: allRows.filter(row => row.status === 'none').length, note: 'Готовы к первому зачислению' },
      { label: 'Завершённые', value: allRows.filter(row => row.status === 'ended').length, note: 'Последний период закрыт' },
    ]} />
    <Panel title="Реестр зачислений" intro="Учебные периоды из журнала. Переводы сохраняют историю классов.">
      <div className="ad-toolbar">
        <SearchBox label="Поиск учеников" placeholder="Фамилия, имя или ID" value={query} onChange={value => { setQuery(value); paging.setPage(0) }} />
        <SelectFilter label="Класс" value={cls} onChange={value => { setCls(value); paging.setPage(0) }}><option value="">Все классы</option><ClassOptions /></SelectFilter>
        <SelectFilter label="Статус" value={status} onChange={value => { setStatus(value); paging.setPage(0) }}><option value="">Все статусы</option>{Object.entries(CLASS_STATUS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</SelectFilter>
      </div>
      <Table label="Зачисления учеников" columns={['Ученик', 'Класс', 'Период', 'Статус', ['Действие', 'ad-action-cell']]} min={760}>
        {paging.slice.map(row => <tr key={row.item.id} data-testid={`admin-student-${row.item.id}`}>
          <td><RecordName value={fullName(row.item)} caption={row.item.id} color="lav" /></td><td><strong>{className(row.period?.classId)}</strong></td>
          <td className="ad-nowrap">{row.period ? `${day(row.period.start)} — ${row.period.end ? day(row.period.end) : 'сейчас'}` : '—'}</td>
          <td><Badge dot tone={STATUS_TONE[row.status]}>{CLASS_STATUS[row.status]}</Badge></td>
          <td className="ad-action-cell"><RowAction testid={`admin-student-open-${row.item.id}`} onClick={() => open({ type: 'student', id: row.item.id })} label={`Периоды ученика ${fullName(row.item)}`}>Периоды</RowAction></td>
        </tr>)}
      </Table>
      <TableFoot paging={paging} />
    </Panel>
  </>
}

export function ClassesPage({ state, open }) {
  const [tab, setTab] = useState('catalog')
  const [classFilter, setClassFilter] = useState('')
  const [status, setStatus] = useState('active')
  const [query, setQuery] = useState('')
  const assignmentRows = state.assignments.filter(item => (!classFilter || item.classId === classFilter) && (!status || Boolean(item.end) === (status === 'ended')) && personMatches(query, person(state, item.teacher)))
  return <>
    <PageHeader title="Классы" desc="Состав классов и назначения преподавателей по данным учебного журнала.">
      <Button icon={UsersRound} tone="primary" data-testid="admin-assign" onClick={() => open({ type: 'assignment' })}>Назначить преподавателя</Button>
    </PageHeader>
    <Switcher name="Разделы классов" tabs={[["catalog", "Справочник классов"], ["assign", "Назначения преподавателей"]]} active={tab} onChange={setTab} />
    {tab === 'catalog' ? <Panel title="Справочник классов" intro="Состав и назначения доступны в Backoffice; сам список классов поступает из журнала.">
      <Table label="Справочник классов" columns={['Класс', 'Уровень', 'Ученики', 'Преподаватели', ['Действие', 'ad-action-cell']]} min={635}>
        {classes.map(item => {
          const students = item.base + state.periods.filter(period => period.classId === item.id && !period.end).length
          const teachers = state.assignments.filter(assign => assign.classId === item.id && !assign.end).length
          return <tr key={item.id}><td><RecordName value={item.name} caption={item.id} /></td><td>{item.program}</td><td>{students}</td><td>{teachers ? teachers : <Badge tone="warn">Нет назначений</Badge>}</td>
            <td className="ad-action-cell"><RowAction label={`Назначения класса ${item.name}`} onClick={() => { setStatus('active'); setQuery(''); setClassFilter(item.id); setTab('assign') }}>Назначения</RowAction></td></tr>
        })}
      </Table>
      <TableFoot hint={`${classes.length} классов · только просмотр справочника`} />
    </Panel> : <Panel title="Назначения преподавателей" intro="Можно добавить преподавателя к классу или снять действующее назначение.">
      <div className="ad-toolbar"><SearchBox label="Поиск преподавателей" placeholder="Имя или ID преподавателя" value={query} onChange={setQuery} />
        <SelectFilter label="Класс" value={classFilter} onChange={setClassFilter}><option value="">Все классы</option><ClassOptions /></SelectFilter>
        <SelectFilter label="Статус" value={status} onChange={setStatus}><option value="">Все статусы</option><option value="active">Действующие</option><option value="ended">Снятые</option></SelectFilter>
      </div>
      <Table label="Назначения преподавателей" columns={['Преподаватель', 'Класс', 'Назначен', 'Статус', ['Действие', 'ad-action-cell']]} min={670}>
        {assignmentRows.map(item => <tr key={item.id} data-testid={`admin-assignment-${item.id}`}>
          <td><RecordName value={fullName(person(state, item.teacher))} caption={item.id} color="mint" /></td><td>{className(item.classId)}</td><td className="ad-nowrap">{day(item.start)}</td>
          <td><Badge dot tone={item.end ? 'neutral' : 'good'}>{item.end ? `Снят ${day(item.end)}` : 'Назначен'}</Badge></td><td className="ad-action-cell">{item.end ? '—' : <RowAction onClick={() => open({ type: 'unassign', id: item.id })} label={`Снять назначение ${item.id}`} testid={`admin-unassign-${item.id}`}>Снять</RowAction>}</td>
        </tr>)}
      </Table>
      <TableFoot hint={`Назначений: ${assignmentRows.length}`} />
    </Panel>}
  </>
}

export function UserDrawer({ popup, state, open, close, commit }) {
  const user = person(state, popup.id)
  const creating = popup.type === 'create-user'
  if (!creating && !user) return <Drawer title="Пользователь не найден" close={close}><Note>Проверьте ID записи и откройте её из реестра.</Note></Drawer>
  if (popup.type === 'user') {
    const relation = state.links.filter(item => item.parent === user.id || item.student === user.id)
    return <Drawer title={fullName(user)} subtitle={`Пользователь портала · ${user.id}`} close={close}>
      <Details entries={[["Роль портала", ROLE[user.role]], ["Создан", day(user.created)], ["ID", <Code>{user.id}</Code>], ...(['parent', 'student'].includes(user.role) ? [[user.role === 'parent' ? 'Связанные ученики' : 'Связанные родители', relation.length ? relation.map(link => fullName(person(state, link.parent === user.id ? link.student : link.parent))).join('; ') : 'Нет связей']] : [])]} />
      <div className="ad-drawer-actions"><Button tone="primary" data-testid="admin-edit-user" onClick={() => open({ type: 'edit-user', id: user.id })}>Изменить ФИО</Button>
        {['student', 'parent'].includes(user.role) ? <Button tone="secondary" icon={Link2} onClick={() => open({ type: 'link', id: user.id })}>Связать родителя</Button> : null}
      </div>
    </Drawer>
  }
  return <Drawer title={creating ? 'Создать пользователя' : 'Изменить ФИО'} subtitle={creating ? 'Учётная запись портала' : `${ROLE[user.role]} · ${user.id}`} close={close}>
    <Form testid={creating ? 'admin-create-user-form' : 'admin-edit-user-form'} submit={creating ? 'Создать пользователя' : 'Сохранить ФИО'} close={close} onSubmit={data => {
      const last = data.get('last').trim(), first = data.get('first').trim(), middle = data.get('middle').trim()
      if (!last || !first) return 'Укажите фамилию и имя.'
      if ([last, first, middle].some(value => value.length > 100)) return 'В каждом поле ФИО должно быть не больше 100 символов.'
      const role = creating ? data.get('role') : user.role
      if (!Object.hasOwn(ROLE, role)) return 'Выберите роль портала.'
      if (creating && !data.get('password').trim()) return 'Введите учебный пароль: он не может состоять только из пробелов.'
      if (!creating && last === user.last && first === user.first && middle === user.middle) return 'ФИО не изменилось. Внесите правку или закройте форму.'
      const id = creating ? `UG-${3300 + state.serial}` : user.id
      const item = { id, last, first, middle, role, created: creating ? DEMO_DAY : user.created }
      commit(model => ({ ...model, people: creating ? [item, ...model.people] : model.people.map(old => old.id === id ? item : old) }), {
        action: creating ? 'Создан пользователь' : 'Изменено ФИО', object: id, detail: creating ? `${fullName(item)}. Роль: ${ROLE[role]}.` : `${fullName(user)} → ${fullName(item)}`, area: 'Пользователи',
      }, creating ? 'Пользователь создан' : 'ФИО сохранено')
    }}>
      {creating ? <Field label="Роль портала"><select name="role" defaultValue="" required><option value="">Выберите роль</option>{Object.entries(ROLE).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></Field> : <Note title="Что можно изменить">Эта форма меняет только имя, фамилию и отчество.</Note>}
      <div className="ad-field-grid"><Field label="Фамилия"><input name="last" defaultValue={user?.last || ''} maxLength={100} required /></Field>
        <Field label="Имя"><input name="first" defaultValue={user?.first || ''} maxLength={100} required /></Field></div>
      <Field label="Отчество" hint="Необязательно"><input name="middle" defaultValue={user?.middle || ''} maxLength={100} /></Field>
      {creating ? <Field label="Учебный пароль" hint="Придумайте любое непустое значение для стенда. Не вводите реальный пароль: значение не сохраняется и не передаётся."><input name="password" type="password" autoComplete="new-password" required /></Field> : null}
    </Form>
  </Drawer>
}

export function LinkDrawer({ popup, state, close, commit }) {
  const subject = person(state, popup.id)
  const [parent, setParent] = useState(subject?.role === 'parent' ? subject.id : '')
  const [student, setStudent] = useState(subject?.role === 'student' ? subject.id : '')
  return <Drawer title="Связать родителя с учеником" subtitle="Семейная связь в портале" close={close}>
    <Form close={close} submit="Связать" testid="admin-link-form" onSubmit={() => {
      if (!parent || !student) return 'Выберите родителя и ученика.'
      if (state.links.some(link => link.parent === parent && link.student === student)) return 'Этот родитель уже связан с учеником.'
      commit(model => ({ ...model, links: [...model.links, { parent, student }] }), { action: 'Добавлена семейная связь', object: student, detail: `${fullName(person(state, parent))} ↔ ${fullName(person(state, student))}`, area: 'Пользователи' }, 'Родитель связан с учеником')
    }}>
      <Note title="Что изменится">Родитель получит доступ к данным этого ученика в своём кабинете.</Note>
      <PersonPicker people={state.people} role="parent" value={parent} onChange={setParent} label="Родитель" />
      <PersonPicker people={state.people} role="student" value={student} onChange={setStudent} label="Ученик" />
    </Form>
  </Drawer>
}

export function EnrollmentDrawer({ popup, state, open, close, commit }) {
  const [student, setStudent] = useState(popup.id || '')
  const selected = person(state, student)
  const current = activePeriod(state.periods, student)
  const previous = lastPeriod(state.periods, student)
  const transfer = popup.type === 'transfer', end = popup.type === 'end', adding = popup.type === 'enroll'
  if (!adding && selected?.role !== 'student') return <Drawer title="Ученик не найден" close={close}><Note>Откройте запись из реестра зачислений.</Note></Drawer>
  if (popup.type === 'student') {
    const rows = state.periods.filter(period => period.person === student).toSorted((a, b) => b.start.localeCompare(a.start) || b.id.localeCompare(a.id))
    return <Drawer title={fullName(selected)} subtitle={`Учебные периоды · ${selected.id}`} close={close}>
      <Details entries={[["Текущий класс", current ? className(current.classId) : 'Ученик не зачислен'], ["Активный период", current ? <Code>{current.id}</Code> : '—']]} />
      <div className="ad-drawer-actions">{current ? <><Button tone="primary" icon={ArrowLeftRight} data-testid="admin-transfer" onClick={() => open({ type: 'transfer', id: student, expected: current.id })}>Перевести</Button><Button tone="secondary" data-testid="admin-end-enrollment" onClick={() => open({ type: 'end', id: student, expected: current.id })}>Завершить зачисление</Button></> : <Button tone="primary" icon={Plus} onClick={() => open({ type: 'enroll', id: student })}>Добавить в класс</Button>}</div>
      <h3>История классов</h3>
      <Table label="История классов ученика" columns={['Класс', 'Начало', 'Окончание', 'Период']} min={385} empty="У ученика ещё не было учебных периодов.">{rows.map(item => <tr key={item.id}><td>{className(item.classId)}</td><td className="ad-nowrap">{day(item.start)}</td><td className="ad-nowrap">{item.end ? day(item.end) : 'Действует'}</td><td><Code>{item.id}</Code></td></tr>)}</Table>
    </Drawer>
  }
  const title = adding ? 'Добавить ученика в класс' : transfer ? 'Перевести ученика' : 'Завершить зачисление'
  return <Drawer title={title} subtitle={selected ? `${fullName(selected)} · ${selected.id}` : 'Учебный журнал'} close={close}>
    <Form close={close} submit={adding ? 'Зачислить ученика' : transfer ? 'Перевести ученика' : 'Завершить зачисление'} danger={end} testid={`admin-${popup.type}-form`} onSubmit={data => {
      const date = data.get('date'), next = data.get('class')
      if (!student) return 'Выберите ученика.'
      if (adding && current) return 'У ученика уже есть действующее зачисление. Откройте его периоды, чтобы выполнить перевод.'
      if (!adding && (!current || current.id !== data.get('expected_period_id'))) return 'Активный период изменился. Откройте учебные периоды ученика и повторите действие.'
      if (!end && !classes.some(item => item.id === next && item.id !== current?.classId)) return 'Выберите другой доступный класс.'
      if (!date) return 'Укажите дату операции.'
      if (date > DEMO_DAY) return 'Дата не может быть позже даты стенда.'
      const minDate = adding ? (previous?.end || '2020-01-01') : current.start
      if (date < minDate) return `Дата не может быть раньше ${day(minDate)}.`
      if (!adding && !data.has('confirm')) return 'Подтвердите изменение учебного периода.'
      const entry = { id: `ПЕР-${730 + state.serial}`, person: student, classId: next, start: date, end: '' }
      commit(model => {
        const periods = current ? model.periods.map(item => item.id === current.id ? { ...item, end: date } : item) : model.periods
        return { ...model, periods: end ? periods : [entry, ...periods] }
      }, {
        action: end ? 'Завершено зачисление' : transfer ? 'Ученик переведён' : 'Ученик зачислен', object: student, area: 'Классы', classId: end ? current.classId : next,
        detail: `${fullName(selected)} · ${adding ? className(next) : end ? className(current.classId) : `${className(current.classId)} → ${className(next)}`} · ${day(date)}.`,
      }, end ? 'Зачисление завершено' : transfer ? 'Ученик переведён' : 'Ученик зачислен')
    }}>
      {adding ? <PersonPicker people={state.people} role="student" value={student} onChange={setStudent} label="Ученик" /> : <>
        <input type="hidden" name="expected_period_id" value={popup.expected || ''} />
        <Details entries={[["Текущий класс", className(current?.classId)], ["Исходный период", popup.expected]]} />
      </>}
      {!end ? <Field label={transfer ? 'Новый класс' : 'Класс'}><select name="class" defaultValue="" required><option value="">Выберите класс</option>{classes.filter(item => item.id !== current?.classId).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field> : null}
      <Field label={end ? 'Дата завершения' : transfer ? 'Дата перевода' : 'Дата зачисления'}><input type="date" name="date" max={DEMO_DAY} defaultValue={DEMO_DAY} required /></Field>
      {transfer || end ? <Note title={transfer ? 'Сохранится история обоих классов' : 'Учебная история останется'}>{transfer ? 'Текущий период закроется в дату перевода. В новом классе откроется отдельный период.' : 'Текущий период закроется. Учётная запись ученика не меняется.'}</Note> : null}
      {!adding ? <Check name="confirm" required>Подтверждаю {transfer ? 'перевод в другой класс' : 'завершение зачисления'}</Check> : null}
    </Form>
  </Drawer>
}

export function AssignmentDrawer({ popup, state, close, commit }) {
  const [teacher, setTeacher] = useState('')
  const removing = popup.type === 'unassign'
  const current = state.assignments.find(item => item.id === popup.id && !item.end)
  if (removing && !current) return <Drawer title="Назначение не найдено" close={close}><Note>Вернитесь в список действующих назначений и обновите выбор.</Note></Drawer>
  const title = removing ? 'Снять назначение' : 'Назначить преподавателя'
  return <Drawer title={title} subtitle="Назначения в учебном журнале" close={close}>
    <Form close={close} submit={title} danger={removing} testid={removing ? 'admin-unassign-form' : 'admin-assign-form'} onSubmit={data => {
      const cls = removing ? current.classId : data.get('class')
      if (removing && !data.has('confirm')) return 'Подтвердите снятие назначения.'
      if (!removing && (!teacher || !classes.some(item => item.id === cls))) return 'Выберите преподавателя и класс.'
      if (!removing && state.assignments.some(item => item.teacher === teacher && item.classId === cls && !item.end)) return 'Этот преподаватель уже назначен классу.'
      const id = removing ? current.id : `НАЗ-${120 + state.serial}`
      const staff = person(state, removing ? current.teacher : teacher)
      commit(model => ({ ...model, assignments: removing ? model.assignments.map(item => item.id === id ? { ...item, end: DEMO_DAY } : item) : [{ id, teacher, classId: cls, start: DEMO_DAY, end: '' }, ...model.assignments] }), {
        action: removing ? 'Снято назначение' : 'Назначен преподаватель', area: 'Классы', object: id, classId: cls, detail: `${fullName(staff)} · ${className(cls)}.`,
      }, removing ? 'Назначение снято' : 'Преподаватель назначен')
    }}>
      {removing ? <><Details entries={[["Преподаватель", fullName(person(state, current.teacher))], ["Класс", className(current.classId)], ["Дата снятия", day(DEMO_DAY)]]} /><Note>Созданные занятия не отменяются. Изменение касается только назначения в журнале.</Note><Check name="confirm" required>Подтверждаю снятие назначения</Check></> : <>
        <PersonPicker people={state.people} role="teacher" label="Преподаватель" value={teacher} onChange={setTeacher} />
        <Field label="Класс"><select name="class" defaultValue="" required><option value="">Выберите класс</option><ClassOptions /></select></Field>
      </>}
    </Form>
  </Drawer>
}
