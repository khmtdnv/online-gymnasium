export const DEMO_DAY = '2026-12-07'
export const ROLE = { student: 'Ученик', parent: 'Родитель', teacher: 'Преподаватель', admin: 'Администратор портала' }
export const PAY_STATUS = { paid: 'Подтверждён', pending: 'Ожидает подтверждения', refund: 'Возврат запрошен', refunded: 'Возвращён' }
export const CLASS_STATUS = { active: 'Активен', ended: 'Завершён', none: 'Нет зачисления' }
export const classes = [
  { id: 'cls-7a', name: '7А', program: 'Основная школа', base: 20 },
  { id: 'cls-8b', name: '8Б', program: 'Основная школа', base: 16 },
  { id: 'cls-6a', name: '6А', program: 'Основная школа', base: 17 },
  { id: 'cls-9a', name: '9А', program: 'Основная школа', base: 18 },
  { id: 'cls-10a', name: '10А', program: 'Старшая школа', base: 12 },
]
const people = [
  ['UG-3215', 'Волкова', 'Алиса', 'Дмитриевна', 'student', '2026-09-01'],
  ['UG-3216', 'Соколов', 'Михаил', 'Игоревич', 'student', '2026-08-31'],
  ['UG-3217', 'Ким', 'Дарья', 'Антоновна', 'student', '2026-09-01'],
  ['UG-3218', 'Орлова', 'Полина', 'Сергеевна', 'student', '2026-12-04'],
  ['UG-3219', 'Волкова', 'Наталья', 'Павловна', 'parent', '2026-09-04'],
  ['UG-3220', 'Орлова', 'Мария', 'Алексеевна', 'parent', '2026-12-04'],
  ['UG-3221', 'Мельникова', 'Елена', 'Викторовна', 'teacher', '2026-08-25'],
  ['UG-3222', 'Лебедев', 'Андрей', 'Олегович', 'teacher', '2026-08-25'],
  ['UG-3223', 'Андреева', 'Ольга', 'Ильинична', 'teacher', '2026-08-25'],
  ['UG-3224', 'Гордеева', 'Вера', 'Игоревна', 'admin', '2026-08-24'],
  ['UG-3225', 'Чернов', 'Илья', 'Денисович', 'student', '2026-09-10'],
  ['UG-3226', 'Белова', 'Софья', 'Ивановна', 'student', '2026-11-17'],
]
const peopleFixtures = people.map(([id, last, first, middle, role, created]) => ({ id, last, first, middle, role, created }))
const enrollmentFixtures = [
  { id: 'ПЕР-708', person: 'UG-3215', classId: 'cls-7a', start: '2026-09-01', end: '' },
  { id: 'ПЕР-709', person: 'UG-3216', classId: 'cls-8b', start: '2026-09-01', end: '' },
  { id: 'ПЕР-710', person: 'UG-3217', classId: 'cls-6a', start: '2026-09-01', end: '' },
  { id: 'ПЕР-711', person: 'UG-3225', classId: 'cls-9a', start: '2026-09-10', end: '2026-11-30' },
  { id: 'ПЕР-712', person: 'UG-3226', classId: 'cls-10a', start: '2026-11-17', end: '' },
]
const assignmentFixtures = [
  { id: 'НАЗ-101', teacher: 'UG-3221', classId: 'cls-7a', start: '2026-09-01', end: '' },
  { id: 'НАЗ-102', teacher: 'UG-3221', classId: 'cls-8b', start: '2026-09-01', end: '' },
  { id: 'НАЗ-103', teacher: 'UG-3222', classId: 'cls-6a', start: '2026-09-01', end: '' },
  { id: 'НАЗ-104', teacher: 'UG-3223', classId: 'cls-9a', start: '2026-10-12', end: '' },
  { id: 'НАЗ-105', teacher: 'UG-3222', classId: 'cls-8b', start: '2026-09-01', end: '2026-10-09' },
]
const paymentFixtures = [
  { id: 1048, order: 'СЧ-2026-418', person: 'UG-3215', sum: 28900, status: 'pending', date: '2026-12-07', provider: '' },
  { id: 1047, order: 'СЧ-2026-417', person: 'UG-3216', sum: 31500, status: 'paid', date: '2026-12-04', provider: '31d5f610-0534-4fa9-9db6-8badff3d1047' },
  { id: 1046, order: 'СЧ-2026-416', person: 'UG-3217', sum: 28900, status: 'paid', date: '2026-12-03', provider: '31d5f610-0534-4fa9-9db6-8badff3d1046' },
  { id: 1045, order: 'СЧ-2026-415', person: 'UG-3226', sum: 33900, status: 'refund', date: '2026-12-02', provider: '31d5f610-0534-4fa9-9db6-8badff3d1045', refundKey: 'sandbox-1045-refund' },
  { id: 1044, order: 'СЧ-2026-409', person: 'UG-3225', sum: 29000, status: 'refunded', date: '2026-11-24', provider: '31d5f610-0534-4fa9-9db6-8badff3d1044', refundKey: 'sandbox-1044-refund' },
  { id: 1043, order: 'СЧ-2026-401', person: 'UG-3215', sum: 28900, status: 'paid', date: '2026-11-02', provider: '31d5f610-0534-4fa9-9db6-8badff3d1043' },
]
const auditFixtures = [
  { id: 'АУД-036', date: '2026-12-07', time: '09:42', actor: 'Вера Гордеева', action: 'Платёж добавлен в реестр', object: '#1048', detail: 'Ожидает подтверждения от ЮKassa.', area: 'Финансы' },
  { id: 'АУД-035', date: '2026-12-04', time: '15:20', actor: 'Служебное событие', action: 'Получен статус платежа', object: '#1047', detail: 'Тестовый статус: подтверждён.', area: 'Финансы' },
  { id: 'АУД-034', date: '2026-12-04', time: '10:18', actor: 'Вера Гордеева', action: 'Создан пользователь', object: 'UG-3218', detail: 'Орлова Полина Сергеевна. Роль: ученик.', area: 'Пользователи' },
  { id: 'АУД-033', date: '2026-12-02', time: '13:47', actor: 'Вера Гордеева', action: 'Запрошен полный возврат', object: '#1045', detail: 'Ожидается финальный статус. Ключ: sandbox-1045-refund.', area: 'Финансы' },
  { id: 'АУД-032', date: '2026-11-30', time: '14:06', actor: 'Ирина Белова', action: 'Завершено зачисление', object: 'UG-3225', detail: 'Чернов Илья Денисович · 9А · ПЕР-711.', area: 'Классы', classId: 'cls-9a' },
  { id: 'АУД-031', date: '2026-11-17', time: '12:11', actor: 'Ирина Белова', action: 'Ученик зачислен', object: 'UG-3226', detail: 'Белова Софья Ивановна · 10А · ПЕР-712.', area: 'Классы', classId: 'cls-10a' },
  { id: 'АУД-030', date: '2026-10-12', time: '11:04', actor: 'Ирина Белова', action: 'Назначен преподаватель', object: 'НАЗ-104', detail: 'Андреева Ольга Ильинична · 9А.', area: 'Классы', classId: 'cls-9a' },
]
const djangoUsers = [
  { id: '1', login: 'v.gordeeva', name: 'Вера Гордеева', group: 'Руководители', staff: true, superuser: true, active: true },
  { id: '2', login: 'i.belova', name: 'Ирина Белова', group: 'Операторы', staff: true, superuser: false, active: true },
  { id: '3', login: 'audit.reader', name: 'Читатель журнала', group: 'Аудиторы', staff: true, superuser: false, active: true },
  { id: '4', login: 'archive.operator', name: 'Архивная запись', group: '', staff: false, superuser: false, active: false },
]
export const permissions = [
  ['auth.view_user', 'Просмотр пользователей Django'],
  ['auth.change_user', 'Изменение пользователей Django'],
  ['auth.view_group', 'Просмотр групп Django'],
  ['auth.add_group', 'Создание групп Django'],
  ['auth.change_group', 'Изменение групп Django'],
  ['backoffice_admin.view_adminactionrecord', 'Просмотр журнала Django'],
]
const groups = [
  { id: '1', name: 'Руководители', permissions: permissions.map(([key]) => key) },
  { id: '2', name: 'Операторы', permissions: ['auth.view_user', 'auth.view_group', 'backoffice_admin.view_adminactionrecord'] },
  { id: '3', name: 'Аудиторы', permissions: ['backoffice_admin.view_adminactionrecord'] },
]
const djangoAudit = [
  { id: 'ADM-018', date: '2026-12-07', time: '09:16', actor: 'Вера Гордеева', action: 'Проверены права группы', object: 'auth.Group #2', detail: 'Учебная запись: группа «Операторы», модельные права на просмотр.', area: 'Группы' },
  { id: 'ADM-017', date: '2026-12-04', time: '10:18', actor: 'Вера Гордеева', action: 'Создан пользователь портала', object: 'UG-3218', detail: 'Орлова Полина Сергеевна. Роль: ученик.', area: 'Пользователи' },
  { id: 'ADM-016', date: '2026-11-30', time: '14:06', actor: 'Ирина Белова', action: 'Завершено зачисление', object: 'UG-3225', detail: 'Чернов Илья Денисович · 9А · ПЕР-711.', area: 'Классы' },
  { id: 'ADM-015', date: '2026-11-28', time: '12:32', actor: 'Вера Гордеева', action: 'Изменена группа пользователя Django', object: 'auth.User #3', detail: 'Учебная запись об изменении группы audit.reader.', area: 'Система' },
]
export function initialRegistry() {
  return { people: peopleFixtures, periods: enrollmentFixtures, assignments: assignmentFixtures, payments: paymentFixtures, audit: auditFixtures, djangoAudit, djangoUsers, groups, links: [{ parent: 'UG-3219', student: 'UG-3215' }], serial: 40 }
}
export const schedule = [
  { id: 'L-610', day: '2026-12-07', from: '09:00', to: '09:45', classId: 'cls-7a', subject: 'Алгебра', teacher: 'UG-3221', status: 'Запланирован' },
  { id: 'L-611', day: '2026-12-07', from: '09:55', to: '10:40', classId: 'cls-7a', subject: 'Геометрия', teacher: 'UG-3221', status: 'Запланирован' },
  { id: 'L-612', day: '2026-12-07', from: '10:50', to: '11:35', classId: 'cls-8b', subject: 'История', teacher: 'UG-3222', status: 'Отменён' },
  { id: 'L-613', day: '2026-12-07', from: '11:45', to: '12:30', classId: 'cls-9a', subject: 'Литература', teacher: 'UG-3223', status: 'Запланирован' },
  { id: 'L-614', day: '2026-12-08', from: '09:00', to: '09:45', classId: 'cls-6a', subject: 'История', teacher: 'UG-3222', status: 'Запланирован' },
  { id: 'L-615', day: '2026-12-08', from: '10:50', to: '11:35', classId: 'cls-8b', subject: 'Алгебра', teacher: 'UG-3221', status: 'Запланирован' },
  { id: 'L-616', day: '2026-12-09', from: '09:55', to: '10:40', classId: 'cls-9a', subject: 'Русский язык', teacher: 'UG-3223', status: 'Запланирован' },
  { id: 'L-617', day: '2026-12-09', from: '11:45', to: '12:30', classId: 'cls-10a', subject: 'История', teacher: 'UG-3222', status: 'Запланирован' },
]
export const progress = [
  { classId: 'cls-7a', subject: 'Алгебра', date: '2026-12-07', grade: 4.26, attendance: 94, count: 21, delta: 0.18 },
  { classId: 'cls-8b', subject: 'Алгебра', date: '2026-12-04', grade: 4.08, attendance: 87, count: 17, delta: -0.07 },
  { classId: 'cls-6a', subject: 'История', date: '2026-12-03', grade: 4.51, attendance: 97, count: 18, delta: 0.21 },
  { classId: 'cls-9a', subject: 'Литература', date: '2026-12-02', grade: 4.45, attendance: 92, count: 18, delta: 0.13 },
  { classId: 'cls-10a', subject: 'История', date: '2026-11-24', grade: 4.67, attendance: 96, count: 13, delta: 0.09 },
  { classId: 'cls-7a', subject: 'Геометрия', date: '2026-11-19', grade: 4.22, attendance: 91, count: 21, delta: -0.04 },
]
export const documentJobs = [
  { id: 'JOB-015', kind: 'Справка об обучении', subject: 'Алиса Волкова', status: 'Готова', date: '2026-12-07' },
  { id: 'JOB-014', kind: 'Квитанция', subject: 'Платёж #1047', status: 'В очереди', date: '2026-12-04' },
  { id: 'JOB-013', kind: 'Справка об обучении', subject: 'Дарья Ким', status: 'Ошибка', date: '2026-12-03' },
]
const dayFormat = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
const rubles = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 })
const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
const collator = new Intl.Collator('ru', { sensitivity: 'base' })
export const day = value => value ? dayFormat.format(new Date(`${value}T00:00:00Z`)).replace(' г.', '') : '—'
export const amount = value => rubles.format(value)
export const decimal = value => numberFormat.format(value)
export const className = id => classes.find(item => item.id === id)?.name || '—'
export const fullName = user => user ? [user.last, user.first, user.middle].filter(Boolean).join(' ') : '—'
export const shortName = user => user ? `${user.first} ${user.last}` : '—'
export const person = (state, id) => state.people.find(item => item.id === id)
export const matches = (query, ...values) => values.filter(Boolean).join(' ').toLocaleLowerCase('ru').replaceAll('ё', 'е').includes(query.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е'))
export const sortPeople = (a, b) => collator.compare(fullName(a), fullName(b))
export const activePeriod = (periods, id) => periods.find(p => p.person === id && !p.end)
export const lastPeriod = (periods, id) => periods.filter(p => p.person === id).toSorted((a, b) => b.start.localeCompare(a.start) || b.id.localeCompare(a.id))[0]
export const auditMeta = { staff: { name: 'Ирина Белова', label: 'Сотрудник', code: 'staff' }, superuser: { name: 'Вера Гордеева', label: 'Суперпользователь', code: 'superuser' } }
export const href = (page, id) => `#/admin/${page}${id ? `/${encodeURIComponent(id)}` : ''}`
export const dateDistance = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000
export const STATUS_TONE = { paid: 'good', pending: 'warn', refund: 'lav', refunded: 'neutral', active: 'good', ended: 'neutral', none: 'warn' }
