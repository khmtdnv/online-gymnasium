export const TODAY = '2026-11-18';
export const TEACHER = 'Мария Андреевна Волкова';
export const CLASSES = ['8Б', '9А'];
export const ROSTER = {
  '8Б': ['Софья Морозова', 'Илья Соколов', 'Анна Орлова', 'Михаил Кузнецов', 'Алина Попова', 'Даниил Волков'],
  '9А': ['Марк Смирнов', 'Полина Ким', 'Дарья Власова', 'Иван Беляев', 'Арина Зорина'],
};

export const LESSONS = [
  { id: 't4', date: '2026-11-16', start: '09:30', end: '10:15', group: '8Б', subject: 'Алгебра', title: 'Квадратные уравнения', state: 'done' },
  { id: 't5', date: '2026-11-17', start: '11:40', end: '12:25', group: '9А', subject: 'Геометрия', title: 'Подобие треугольников', state: 'done' },
  { id: 't1', date: TODAY, start: '10:20', end: '11:05', group: '8Б', subject: 'Алгебра', title: 'Квадратичная функция', state: 'current' },
  { id: 't2', date: TODAY, start: '11:40', end: '12:25', group: '9А', subject: 'Геометрия', title: 'Теорема синусов', state: 'planned' },
  { id: 't3', date: TODAY, start: '13:10', end: '13:55', group: '8Б', subject: 'Геометрия', title: 'Средняя линия треугольника', state: 'cancelled' },
  { id: 't6', date: '2026-11-19', start: '10:20', end: '11:05', group: '8Б', subject: 'Алгебра', title: 'Сдвиг графика параболы', state: 'planned' },
  { id: 't7', date: '2026-11-20', start: '09:30', end: '10:15', group: '9А', subject: 'Геометрия', title: 'Решение треугольников', state: 'planned' },
  { id: 't8', date: '2026-11-23', start: '09:30', end: '10:15', group: '8Б', subject: 'Алгебра', title: 'Преобразования графиков', state: 'planned' },
  { id: 't9', date: '2026-11-24', start: '11:40', end: '12:25', group: '9А', subject: 'Геометрия', title: 'Площадь треугольника', state: 'planned' },
];

export const ASSIGNMENTS = [
  { id: 'h1', lesson: 't1', title: 'Парабола: вершина и нули', due: '2026-11-20', description: 'Постройте график y = x² − 4x + 3. Найдите вершину и нули функции. Отметьте ось симметрии и запишите промежутки возрастания и убывания.' },
  { id: 'h2', lesson: 't5', title: 'Подобные треугольники', due: '2026-11-19', description: 'Докажите подобие треугольников ABC и DEF, если ∠A = ∠D и ∠B = ∠E. Найдите сторону DE при AB = 8, BC = 6 и EF = 9.' },
];

export const RUBRICS = {
  h1: [
    { name: 'Вершина и ось', hint: 'Координаты вершины и уравнение оси симметрии', max: 2 },
    { name: 'Нули и график', hint: 'Корни уравнения и корректное построение', max: 2 },
    { name: 'Ход решения', hint: 'Промежутки монотонности и обоснование', max: 2 },
  ],
  h2: [
    { name: 'Признак подобия', hint: 'Равенство двух пар соответствующих углов', max: 2 },
    { name: 'Пропорция', hint: 'Верно сопоставлены стороны треугольников', max: 2 },
    { name: 'Вычисление', hint: 'Найдена длина DE, объяснён расчёт', max: 2 },
  ],
};

export const REVIEWS = [
  {
    id: 'r1', assignment: 'h1', student: 'Софья Морозова', date: '18 ноя, 11:24', attachment: true,
    response: [
      { title: 'Вершина и ось симметрии', prose: 'Сначала выделила полный квадрат. В такой записи видно, что наименьшее значение функции равно −1 и достигается при x = 2.', math: 'y = x² − 4x + 3 = (x − 2)² − 1', tail: 'Значит, вершина — (2; −1), ось симметрии — прямая x = 2.' },
      { title: 'Пересечения с осью x', prose: 'Чтобы найти нули, приравняла функцию к нулю и разложила на множители:', math: '(x − 1)(x − 3) = 0  ⇒  x = 1 или x = 3', tail: 'На чертеже отметила точки (1; 0), (3; 0) и (0; 3). Ветви направлены вверх. Слева от вершины функция убывает, справа — возрастает.' },
    ],
  },
  {
    id: 'r2', assignment: 'h1', student: 'Илья Соколов', date: '18 ноя, 11:48',
    response: [
      { title: 'Построение по точкам', prose: 'У параболы ветви вверх, потому что коэффициент при x² положительный. Вершина при x = −b/(2a) = 2. Подставляю 2, получаю −1.', math: 'x = 2;  y(2) = −1', tail: 'При x = 1 и x = 3 значение равно нулю. График симметричен относительно x = 2.' },
      { title: 'Промежутки', prose: 'Функция убывает на (−∞; 2] и возрастает на [2; +∞). Это видно по направлению ветвей от вершины.' },
    ],
  },
  {
    id: 'r3', assignment: 'h1', student: 'Анна Орлова', date: '18 ноя, 12:07',
    response: [
      { title: 'Решение через дискриминант', prose: 'D = 16 − 12 = 4. Есть два корня: x₁ = 1, x₂ = 3. Ось симметрии проходит через середину между корнями.', math: 'x₀ = (1 + 3) / 2 = 2;  y₀ = −1', tail: 'Подписала на графике корни и вершину (2; −1). Функция убывает до x = 2, затем возрастает.' },
    ],
  },
  {
    id: 'r4', assignment: 'h2', student: 'Марк Смирнов', date: '17 ноя, 15:32',
    response: [
      { title: 'Доказательство и расчёт', prose: 'Углы A и D, B и E равны по условию. Поэтому треугольники подобны по двум углам. Стороне AB соответствует DE, а стороне BC — EF.', math: 'DE / AB = EF / BC = 9 / 6 = 1,5', tail: 'Значит, DE = 8 × 1,5 = 12.' },
    ],
  },
];

export const INITIAL_RESULTS = {
  r4: { kind: 'published', grade: '5', scores: ['2', '2', '2'], feedback: 'Пропорция составлена верно, ход доказательства понятен.', date: '17 ноя, 16:40' },
};
export const INITIAL_ENTRIES = {
  t4: {
    'Софья Морозова': { attendance: 'present', grade: '5' },
    'Илья Соколов': { attendance: 'present', grade: '4' },
    'Анна Орлова': { attendance: 'present', grade: '5' },
    'Михаил Кузнецов': { attendance: 'absent', grade: '' },
    'Алина Попова': { attendance: 'present', grade: '4' },
    'Даниил Волков': { attendance: 'late', grade: '3' },
  },
  t5: {
    'Марк Смирнов': { attendance: 'present', grade: '5' },
    'Полина Ким': { attendance: 'present', grade: '4' },
    'Дарья Власова': { attendance: 'present', grade: '4' },
  },
};

const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const weekdayFmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', timeZone: 'UTC' });
const stampFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });
export const date = (key) => dateFmt.format(new Date(`${key}T12:00:00Z`));
export const weekday = (key) => weekdayFmt.format(new Date(`${key}T12:00:00Z`));
export const stamp = () => stampFmt.format(Date.now());
export function addDays(key, days) {
  const value = new Date(`${key}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export const byLesson = (id) => LESSONS.find((lesson) => lesson.id === id);
export const byAssignment = (id) => ASSIGNMENTS.find((assignment) => assignment.id === id);
export const initials = (name) => name.split(' ').map((word) => word[0]).slice(0, 2).join('');
export const stateLabel = (kind) => ({ pending: 'На проверке', published: 'Опубликовано', revision: 'На доработке' }[kind || 'pending']);
export const lessonState = (kind) => ({ done: 'Проведён', current: 'Ближайший', planned: 'По расписанию', cancelled: 'Отменён' }[kind]);
export const attendanceLabel = (key) => ({ present: 'Был(а)', absent: 'Отсутствовал(а)', late: 'Опоздал(а)' }[key] || 'Не отмечено');
export const gradeFrom = (points) => points >= 6 ? '5' : points >= 5 ? '4' : points >= 3 ? '3' : '2';
export const countWorks = (n) => `${n} ${n % 100 >= 11 && n % 100 <= 14 ? 'работ' : n % 10 === 1 ? 'работа' : n % 10 >= 2 && n % 10 <= 4 ? 'работы' : 'работ'}`;
