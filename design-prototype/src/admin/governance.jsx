import React, { useState } from 'react'
import { Boxes, FileText, LockKeyhole, Plus, ShieldCheck } from 'lucide-react'
import { day, documentJobs, matches, permissions } from './data.js'
import { AuditTable, Badge, Button, Check, Code, Details, Drawer, Field, Form, Note, PageHeader, Panel, RecordName, Restricted, RowAction, SearchBox, Switcher, Table, TableFoot, usePaging } from './ui.jsx'

const inventory = [
  { id: 'auth.User', name: 'Пользователи Django', area: 'Django Admin', mode: 'Модельные права', detail: 'Отдельные учётные записи Backoffice. Доступ определяется permissions модели. Это не пользователи портала.' },
  { id: 'auth.Group', name: 'Группы Django', area: 'Django Admin', mode: 'Модельные права', detail: 'Группа объединяет права. На стенде суперпользователь может создать группу и изменить её название или набор демонстрационных прав.' },
  { id: 'AdminActionRecord', name: 'Записи действий Django', area: 'Django Admin', mode: 'Только чтение', detail: 'Добавление, редактирование и удаление записей запрещены даже суперпользователю. Журнал находится на странице «Система».' },
  { id: 'GatewayIdentity', name: 'Связь учётных записей', area: 'SSO', mode: 'Не подтверждён экран', detail: 'Модель участвует в SSO. Наличие модели не подтверждает регистрацию в Django Admin. Операции здесь не предусмотрены.' },
  { id: 'AdminEventOutbox', name: 'Служебные события', area: 'Внутренний сервис', mode: 'Не подтверждён экран', detail: 'Внутренняя очередь событий. Регистрация модели в Django Admin не подтверждена; это не рабочий реестр для оператора.' },
]
const portalCoverage = [
  { id: '/schedule', name: 'Расписание', area: 'Портал', mode: 'Редактор в демо', detail: 'Создание, изменение и отмена занятий предусмотрены в портале. Прототип редактора доступен в разделе «Расписание»; эти операции не являются функциями Django.' },
  { id: '/workload', name: 'Нагрузка класса', area: 'Портал', mode: 'Просмотр на стенде', detail: 'Подсчёт минут и занятий по классу и дню выполняется в портале. Образец находится во вкладке «Нагрузка класса» на странице «Расписание».' },
  { id: '/documents', name: 'Документы', area: 'Портал', mode: 'Просмотр на стенде', detail: 'Справки и квитанции оформляются задачами в портале. Создание задачи, просмотр PDF и скачивание не являются функциями Backoffice.' },
]
export function EntitiesPage({ open }) {
  const [tab, setTab] = useState('models')
  const rows = tab === 'models' ? inventory : portalCoverage
  return <>
    <PageHeader title="Сущности" desc="Какие реестры относятся к Django, а какие инструменты остаются в портале." />
    <Note icon={Boxes} title="Границы инструментов">Сущности ниже — карта возможностей, а не новый редактор. Для данных без подтверждённого экрана Django нет действий создания или изменения.</Note>
    <Switcher name="Разделы сущностей" tabs={[["models", "Модели Django"], ["portal", "Покрытие портала"], ["documents", "Документы портала"]]} active={tab} onChange={setTab} />
    {tab === 'documents' ? <Panel title="Задачи по документам" intro="Пример очереди портала. Запуск задачи и получение PDF остаются в портале.">
      <Table label="Задачи по документам портала" columns={['Документ', 'Для кого', 'Статус', 'Создан', ['Действие', 'ad-action-cell']]} min={690}>
        {documentJobs.map(item => <tr key={item.id}><td><RecordName value={item.kind} caption={item.id} /></td><td>{item.subject}</td><td><Badge tone={item.status === 'Готова' ? 'good' : 'warn'} dot>{item.status}</Badge></td><td className="ad-nowrap">{day(item.date)}</td><td className="ad-action-cell"><RowAction onClick={() => open({ type: 'document', id: item.id })} label={`Детали задачи ${item.id}`}>Детали</RowAction></td></tr>)}
      </Table><TableFoot hint="Только просмотр · демонстрационные задачи" />
    </Panel> : <Panel title={tab === 'models' ? 'Каталог моделей' : 'Инструменты портала'} intro={tab === 'models' ? 'Подтверждённые операции собраны в разделе «Система».' : 'Список возможностей портала, не план разработки Backoffice.'}>
      <Table label={tab === 'models' ? 'Модели Django' : 'Инструменты портала'} columns={['Сущность / маршрут', 'Где находится', 'Доступ', ['Действие', 'ad-action-cell']]} min={690}>
        {rows.map(item => <tr key={item.id}><td><RecordName value={item.name} caption={item.id} /></td><td>{item.area}</td><td><Badge tone={item.mode === 'Не подтверждён экран' ? 'warn' : 'lav'}>{item.mode}</Badge></td><td className="ad-action-cell"><RowAction onClick={() => open({ type: 'entity', id: item.id })} label={`Границы: ${item.name}`}>Границы</RowAction></td></tr>)}
      </Table><TableFoot hint={`${rows.length} записей · карта возможностей`} />
    </Panel>}
  </>
}

export function SystemPage({ state, open, superuser }) {
  const [tab, setTab] = useState('audit')
  const [query, setQuery] = useState('')
  const refs = state.djangoAudit.filter(item => matches(query, item.action, item.object, item.actor, item.id))
  const paging = usePaging(refs)
  const policyLabel = superuser ? 'Все модельные права в стенде' : 'Права группы «Операторы»'
  return <>
    <PageHeader title="Система" desc="Модели Django Admin, группы доступа и неизменяемый журнал." meta={<Badge tone={superuser ? 'lav' : 'neutral'} dot>{policyLabel}</Badge>} />
    <Note icon={ShieldCheck} title="Доступ Django не равен роли в портале">Сотрудник входит в Django Admin; работа с моделями зависит от прав. Суперпользователь получает полный доступ к моделям, но не может менять журнал.</Note>
    <Switcher name="Разделы системы" tabs={[["audit", "Журнал Django"], ["users", "Пользователи Django"], ["groups", "Группы"]]} active={tab} onChange={value => { setTab(value); setQuery(''); paging.setPage(0) }} />
    {tab === 'audit' ? <Panel title="Журнал действий Django" intro="AdminActionRecord · только чтение; это не аудит Gateway из раздела «Аналитика».">
      <div className="ad-toolbar"><SearchBox label="Поиск в журнале Django" placeholder="Событие, оператор или объект" value={query} onChange={value => { setQuery(value); paging.setPage(0) }} /></div>
      <AuditTable rows={paging.slice} open={spec => open({ ...spec, type: 'django-audit' })} /><TableFoot paging={paging} />
    </Panel> : tab === 'users' ? <Panel title="Учётные записи Django" intro="Модель auth.User, не реестр пользователей портала.">
      <Table label="Пользователи Django" columns={['Пользователь', 'Группа', 'Уровень', 'Статус', ['Действие', 'ad-action-cell']]} min={740}>
        {state.djangoUsers.map(user => <tr key={user.id}><td><RecordName value={user.name} caption={user.login} /></td><td>{user.group || '—'}</td><td>{user.superuser ? 'Суперпользователь' : user.staff ? 'Сотрудник' : 'Без доступа'}</td><td><Badge tone={user.active ? 'good' : 'neutral'} dot>{user.active ? 'Активна' : 'Неактивна'}</Badge></td><td className="ad-action-cell"><RowAction onClick={() => open({ type: 'django-user', id: user.id })} label={`Открыть ${user.login}`}>Детали</RowAction></td></tr>)}
      </Table><TableFoot hint={`Учётных записей: ${state.djangoUsers.length}`} />
    </Panel> : <Panel title="Группы Django" intro="Модель auth.Group задаёт набор прав на модели." action={superuser ? <Button icon={Plus} tone="primary" data-testid="admin-create-group" onClick={() => open({ type: 'create-group' })}>Создать группу</Button> : null}>
      <Table label="Группы доступа Django" columns={['Группа', 'Пользователи', 'Выданные права', ['Действие', 'ad-action-cell']]} min={630}>
        {state.groups.map(group => <tr key={group.id}><td><RecordName value={group.name} caption={`#${group.id}`} /></td><td>{state.djangoUsers.filter(user => user.group === group.name).length}</td><td>{group.permissions.length}</td><td className="ad-action-cell"><RowAction onClick={() => open({ type: 'group', id: group.id })} label={`Открыть группу ${group.name}`}>Права</RowAction></td></tr>)}
      </Table><TableFoot hint={`Групп: ${state.groups.length}${superuser ? '' : ' · доступен только просмотр'}`} />
    </Panel>}
  </>
}

export function GovernanceDrawer({ popup, state, open, close, commit, superuser }) {
  if (popup.type === 'audit' || popup.type === 'django-audit') {
    const django = popup.type === 'django-audit'
    if (!django && !superuser) return <Drawer title="Нет доступа к аудиту" close={close}><Restricted>Это аудит Gateway.</Restricted></Drawer>
    const row = (django ? state.djangoAudit : state.audit).find(item => item.id === popup.id)
    if (!row) return <Drawer title="Событие не найдено" close={close}><Note>Откройте запись из журнала.</Note></Drawer>
    return <Drawer title={row.action} subtitle={`${django ? 'Журнал Django' : 'Аудит Gateway'} · ${row.id}`} close={close}>
      <Details entries={[["Дата и время", `${day(row.date)}, ${row.time}`], ["Оператор", row.actor], ["Объект", <Code>{row.object}</Code>], ["Область", row.area], ["Описание", row.detail]]} />
      <Note icon={LockKeyhole} title="Только чтение">Эту запись нельзя изменить или удалить.</Note>
    </Drawer>
  }
  if (popup.type === 'entity' || popup.type === 'document') {
    const document = popup.type === 'document'
    const row = (document ? documentJobs : [...inventory, ...portalCoverage]).find(item => item.id === popup.id)
    if (!row) return <Drawer title="Запись не найдена" close={close}><Note>Откройте запись из таблицы.</Note></Drawer>
    return <Drawer title={document ? row.kind : row.name} subtitle={row.id} close={close}>
      <Details entries={document ? [["Для кого", row.subject], ["Состояние задачи", row.status], ["Создана", day(row.date)]] : [["Владелец", row.area], ["Доступ", row.mode], ["Описание", row.detail]]} />
      {document ? <Note icon={FileText} title="Результат открывается в портале">Рабочий документ проверяют на <Code>/documents/:jobId</Code>. Этот стенд не создаёт и не скачивает PDF.</Note> : null}
    </Drawer>
  }
  const group = state.groups.find(item => item.id === popup.id)
  const account = state.djangoUsers.find(user => user.id === popup.id)
  if (popup.type === 'django-user') {
    if (!account) return <Drawer title="Учётная запись не найдена" close={close}><Note>Откройте её из списка в разделе «Система».</Note></Drawer>
    return <Drawer title={account.name} subtitle={`auth.User · ${account.login}`} close={close}>
      <Details entries={[["Группа", account.group], ["Доступ к Django Admin", account.staff && account.active ? 'Есть' : 'Нет'], ["Все модельные права", account.superuser ? 'Да' : 'Нет'], ["Активность", account.active ? 'Активна' : 'Неактивна']]} />
      {superuser ? <Button tone="secondary" onClick={() => open({ type: 'edit-django-user', id: account.id })}>Изменить группу</Button> : <Note icon={LockKeyhole}>В этой роли доступен только просмотр учётной записи Django.</Note>}
    </Drawer>
  }
  if (popup.type === 'group') {
    if (!group) return <Drawer title="Группа не найдена" close={close}><Note>Откройте группу из списка.</Note></Drawer>
    return <Drawer title={group.name} subtitle="Группа Django" close={close}>
      <Details entries={[["Участники", state.djangoUsers.filter(user => user.group === group.name).map(user => user.login).join(', ') || 'Нет участников'], ["Права", group.permissions.map(key => permissions.find(([id]) => id === key)?.[1]).join('; ') || 'Нет прав']]} />
      {superuser ? <Button tone="secondary" onClick={() => open({ type: 'edit-group', id: group.id })}>Изменить группу</Button> : null}
    </Drawer>
  }
  if (!superuser) return <Drawer title="Нет права на изменение" close={close}><Restricted>У группы «Операторы» доступны только права просмотра моделей.</Restricted></Drawer>
  if (popup.type === 'edit-django-user' && account) return <Drawer title="Изменить группу пользователя" subtitle={account.login} close={close}>
    <Form close={close} submit="Сохранить группу" testid="admin-django-user-form" onSubmit={data => {
      const next = data.get('group')
      if (next === account.group) return 'Выберите другую группу или закройте форму.'
      if (next && !state.groups.some(item => item.name === next)) return 'Выберите существующую группу.'
      commit(model => ({ ...model, djangoUsers: model.djangoUsers.map(item => item.id === account.id ? { ...item, group: next } : item) }), { action: 'Изменена группа пользователя Django', area: 'Система', object: `auth.User #${account.id}`, detail: `${account.login}: ${account.group || 'без группы'} → ${next || 'без группы'}.`, django: true }, 'Группа пользователя изменена')
    }}>
      <Field label="Группа Django"><select name="group" defaultValue={account.group}><option value="">Без группы</option>{state.groups.map(item => <option key={item.id}>{item.name}</option>)}</select></Field>
      <Note>Группа системной учётной записи не меняет роль в портале. Профили доступа стенда фиксированы и не меняются вместе с записями.</Note>
    </Form>
  </Drawer>
  const creating = popup.type === 'create-group'
  if (!creating && !group) return <Drawer title="Группа не найдена" close={close}><Note>Откройте группу из списка.</Note></Drawer>
  return <Drawer title={creating ? 'Создать группу' : 'Изменить группу'} subtitle="Модель auth.Group" close={close}>
    <Form close={close} submit={creating ? 'Создать группу' : 'Сохранить группу'} testid="admin-group-form" onSubmit={data => {
      const name = data.get('name').trim()
      const selected = data.getAll('permissions').filter(key => permissions.some(([id]) => id === key))
      if (!name || name.length > 150) return 'Введите название группы: от 1 до 150 символов.'
      if (state.groups.some(item => item.id !== group?.id && item.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'))) return 'Группа с таким названием уже есть.'
      const entry = { id: creating ? `${state.serial}` : group.id, name, permissions: selected }
      commit(model => ({ ...model, groups: creating ? [...model.groups, entry] : model.groups.map(item => item.id === entry.id ? entry : item), djangoUsers: creating ? model.djangoUsers : model.djangoUsers.map(user => user.group === group.name ? { ...user, group: name } : user) }), { action: creating ? 'Создана группа Django' : 'Изменена группа Django', area: 'Система', object: `auth.Group #${entry.id}`, detail: `${name}. Назначено прав: ${selected.length}.`, django: true }, creating ? 'Группа создана' : 'Группа изменена')
    }}>
      <Field label="Название группы"><input name="name" maxLength={150} defaultValue={group?.name || ''} required /></Field>
      <fieldset className="ad-permissions"><legend>Модельные права</legend>{permissions.map(([key, title]) => <Check name="permissions" value={key} key={key} defaultChecked={group?.permissions.includes(key)}>{title}</Check>)}</fieldset>
    </Form>
  </Drawer>
}
