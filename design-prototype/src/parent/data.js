const entry = (day, subject, topic, grade, attendance = 'present') => ({ day, subject, topic, grade, attendance });

// A frozen school term keeps the same working scenario on every demo device.
export const weeks = [
  { title: '7–13 декабря 2026', compact: '7–13 декабря', start: '2026-12-07' },
  { title: '30 ноября – 6 декабря 2026', compact: '30 ноября – 6 декабря', start: '2026-11-30' },
  { title: '23–29 ноября 2026', compact: '23–29 ноября', start: '2026-11-23' },
  { title: '16–22 ноября 2026', compact: '16–22 ноября', start: '2026-11-16' },
];

export const children = [
  {
    id: 'alina', full: 'Алина Волкова', genitive: 'Алины', initials: 'АВ', grade: '8 «Б»', tone: 'iris',
    diary: [
      [entry(0, 'Алгебра', 'Квадратные уравнения', 5), entry(0, 'Русский язык', 'Односоставные предложения', 4), entry(1, 'Физика', 'Теплопередача', 5), entry(2, 'История', 'Эпоха Петра I', 4), entry(3, 'Геометрия', 'Площадь трапеции', 5), entry(4, 'Английский язык', 'Writing: a short review', null, 'excused')],
      [entry(0, 'Физика', 'Количество теплоты', 4), entry(1, 'Алгебра', 'График квадратной функции', 5), entry(2, 'Русский язык', 'Грамматическая основа', 5), entry(2, 'История', 'Северная война', null), entry(3, 'Английский язык', 'Speaking: school life', 4), entry(4, 'Геометрия', 'Свойства параллелограмма', 4)],
      [entry(0, 'Алгебра', 'Разложение на множители', 4), entry(1, 'Русский язык', 'Виды сказуемых', 4), entry(2, 'История', 'Россия в XVII веке', 5), entry(3, 'Физика', 'Внутренняя энергия', 5), entry(4, 'Английский язык', 'Reading: book reviews', 5)],
      [],
    ],
    subjects: [
      ['Алгебра', 4.8, 4.4, 4.3], ['Русский язык', 4.5, 4.2, 4.3], ['Физика', 4.9, 4.6, 4.5],
      ['История', 4.3, 4.5, 4.1], ['Геометрия', 4.7, 4.4, 4.5], ['Английский язык', 4.4, 4.4, 4.2],
    ],
    invoices: [
      { number: 'ОГ-2612-081', period: 'Декабрь 2026', amount: 14900, due: '15 декабря 2026', paid: null },
      { number: 'ОГ-2611-081', period: 'Ноябрь 2026', amount: 14900, due: '15 ноября 2026', paid: '10 ноября 2026' },
      { number: 'ОГ-2610-081', period: 'Октябрь 2026', amount: 14900, due: '15 октября 2026', paid: '8 октября 2026' },
    ],
  },
  {
    id: 'mikhail', full: 'Михаил Волков', genitive: 'Михаила', initials: 'МВ', grade: '5 «А»', tone: 'mint',
    diary: [
      [entry(0, 'Математика', 'Доли и дроби', 5), entry(1, 'Литература', '«Муму»: обсуждение', 4), entry(2, 'Русский язык', 'Безударные гласные', 4), entry(3, 'Природоведение', 'Круговорот воды', 5), entry(4, 'Английский язык', 'My day', null)],
      [entry(0, 'Математика', 'Задачи на деление', 4), entry(1, 'Русский язык', 'Корень слова', 3), entry(2, 'Литература', 'Выразительное чтение', 5), entry(3, 'История', 'Древний Египет', null, 'absent'), entry(4, 'Английский язык', 'At home', 4)],
      [entry(0, 'История', 'Первые города', 4), entry(1, 'Математика', 'Площадь прямоугольника', 4), entry(3, 'Природоведение', 'Почва и её состав', 5), entry(4, 'Русский язык', 'Разбор слова', 4)],
      [],
    ],
    subjects: [
      ['Математика', 4.7, 4.3, 4.0], ['Русский язык', 4.1, 4.0, 4.1], ['Литература', 4.6, 4.2, 4.2],
      ['Природоведение', 4.8, 4.5, 4.5], ['История', 4.2, 4.3, 4.0], ['Английский язык', 4.3, 4.3, 4.4],
    ],
    invoices: [
      { number: 'ОГ-2612-051', period: 'Декабрь 2026', amount: 12900, due: '15 декабря 2026', paid: null },
      { number: 'ОГ-2611-051', period: 'Ноябрь 2026', amount: 12900, due: '15 ноября 2026', paid: '11 ноября 2026' },
      { number: 'ОГ-2610-051', period: 'Октябрь 2026', amount: 12900, due: '15 октября 2026', paid: '8 октября 2026' },
    ],
  },
];

export const notices = [
  { id: 'alina-grade', child: 'alina', kind: 'diary', title: 'Новая оценка по алгебре', excerpt: 'Алина получила 5 за работу по квадратным уравнениям.', body: 'Оценка за работу «Квадратные уравнения» внесена в дневник за 7 декабря.', date: '7 декабря, 12:40', iso: '2026-12-07T12:40', unread: true },
  { id: 'mikhail-grade', child: 'mikhail', kind: 'diary', title: 'Новая оценка по математике', excerpt: 'Михаил получил 5 за работу «Доли и дроби».', body: 'Оценка за работу «Доли и дроби» внесена в дневник за 7 декабря.', date: '7 декабря, 11:10', iso: '2026-12-07T11:10', unread: true },
  { id: 'december-invoice', child: null, kind: 'billing', title: 'Выставлены счета за декабрь', excerpt: 'Счета за обучение за декабрь доступны в кабинете.', body: 'Срок оплаты — 15 декабря. Выберите ребёнка в разделе «Счета и оплата», чтобы посмотреть сумму и номер счёта.', date: '4 декабря, 09:00', iso: '2026-12-04T09:00', unread: true },
  { id: 'quarter-update', child: null, kind: 'progress', title: 'Обновлены оценки за II четверть', excerpt: 'Текущие средние баллы можно сравнить с итогами прошлой четверти.', body: 'В «Успеваемости» доступны средние баллы по предметам. Итоги II четверти ещё не выставлены.', date: '3 декабря, 16:25', iso: '2026-12-03T16:25', unread: true },
  { id: 'mikhail-attendance', child: 'mikhail', kind: 'diary', weekStart: '2026-11-30', title: 'Отметка о посещаемости', excerpt: 'В дневнике появилась отметка за занятие по истории.', body: 'За 3 декабря в дневнике Михаила стоит отметка «Отсутствовал».', date: '3 декабря, 12:05', iso: '2026-12-03T12:05', unread: true },
  { id: 'first-quarter', child: null, kind: 'progress', title: 'Итоги I четверти', excerpt: 'Оценки за I четверть доступны для сравнения.', body: 'Откройте успеваемость и выберите I четверть в списке периодов для сравнения.', date: '28 ноября, 15:10', iso: '2026-11-28T15:10', unread: true },
  { id: 'mikhail-november', child: 'mikhail', kind: 'billing', title: 'Платёж за ноябрь учтён', excerpt: 'Ноябрьский счёт Михаила отмечен как оплаченный.', body: 'Оплата по счёту № ОГ-2611-051 отражена в истории платежей.', date: '11 ноября, 10:00', iso: '2026-11-11T10:00', unread: false },
  { id: 'alina-november', child: 'alina', kind: 'billing', title: 'Платёж за ноябрь учтён', excerpt: 'Ноябрьский счёт Алины отмечен как оплаченный.', body: 'Оплата по счёту № ОГ-2611-081 отражена в истории платежей.', date: '10 ноября, 10:00', iso: '2026-11-10T10:00', unread: true },
];

export const quarters = [
  { label: 'II четверть', year: '2026/27', date: '9 ноября – 29 декабря', column: 1 },
  { label: 'I четверть', year: '2026/27', date: '1 сентября – 30 октября', column: 2 },
  { label: 'IV четверть', year: '2025/26', date: '30 марта – 29 мая', column: 3 },
];

const shortNumber = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const rubles = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
export const score = (value) => shortNumber.format(value);
export const rub = (value) => `${rubles.format(value)} ₽`;
export const delta = (left, right) => {
  const diff = Math.round((left - right) * 10) / 10;
  return { text: `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${score(Math.abs(diff))}`, tone: diff > 0 ? 'positive' : diff < 0 ? 'negative' : 'neutral' };
};
export const average = (child, quarter = quarters[0]) => child.subjects.reduce((sum, subject) => sum + subject[quarter.column], 0) / child.subjects.length;
export const attendanceLabel = (state) => ({ present: 'Был на уроке', excused: 'Пропуск по уважительной причине', absent: 'Отсутствовал' }[state]);
