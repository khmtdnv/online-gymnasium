let layout = 1,
  page = 0,
  day = 2,
  filter = 0,
  expanded = false,
  period = 0,
  subject = -1,
  activeMark = -1,
  sent = new Map();
const $ = (q) => document.querySelector(q),
  I = (n, s = 20) =>
    icons[n]
      .replace('width="20"', `width="${s}"`)
      .replace('height="20"', `height="${s}"`),
  sub = ["Алгебра", "Физика", "География", "Английский", "Биология"],
  title = [
    "Линейные функции",
    "Солнечная система",
    "Горные системы",
    "Past Simple",
    "Рост растений",
  ],
  teacher = [
    "Олег Викторович",
    "Анна Сергеевна",
    "Ирина Олеговна",
    "Елена Андреевна",
    "Леонид Петрович",
  ],
  colors = [
    "#ffe9df,#cc4926",
    "#e4e9ff,#364dea",
    "#e0f2ff,#067cb7",
    "#fff2c5,#9c6200",
    "#d9f6e5,#138361",
  ],
  time = ["09:00", "10:00", "11:00", "12:00", "13:00"],
  arts = [2, 0, 3, 4, 5],
  dates = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  order = [0, 3, 2],
  link = (t, n) => btn(t + next, `navigate(${n})`, "titleBtn");
const btn = (text, action, cl = "", aria = "") =>
    `<button class="${cl}" onclick="${action}" ${aria ? 'aria-label="' + aria + '"' : ""}>${text}</button>`,
  label = (s, t) => `<span class="grow"><b>${s}</b><small>${t}</small></span>`,
  art = (i) => img[i === 1 ? 1 : arts[i]],
  left = (i) => `<span class="time">${time[i]}</span>`,
  next = I("ChevronRight", 16),
  school = "Орбита",
  count = () =>
    taskList10(0, 1).length +
    order.filter((i) => !sent.has(i) || (i === 0 && decision?.back)).length;
const dlg = $("dialog"),
  closeModal = () => dlg.close(),
  due = ["Сегодня до 18:00", "Завтра до 10:00", "Завтра до 12:00"],
  palette = ["#ffaf84", "#bcacff", "#8acfff", "#ffdc78", "#91e8a9"];
function ico(i) {
  return `<span class="symbol" style="background:${palette[i]}1c;color:${palette[i]}">${I(["Sigma", "Atom", "Mountain", "Languages", "Leaf"][i], 21)}</span>`;
}
function modal(heading, body) {
  dlg.innerHTML =
    `<div class="heading"><h2>${heading}</h2>${btn(I("X"), "closeModal()", "round", "Закрыть")}</div>` +
    body;
  dlg.setAttribute("aria-label", heading);
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
dlg.onclick = (e) => {
  if (e.target === dlg) {
    let { left, right, top, bottom } = dlg.getBoundingClientRect();
    if (
      e.clientX < left ||
      e.clientX > right ||
      e.clientY < top ||
      e.clientY > bottom
    )
      closeModal();
  }
};
function navigate(n, tab = 0) {
  if (role === 3) {
    adminGo(n);
    return;
  }
  if (role === 2) resetWorkView();
  closeModal();
  day = 2;
  page = n;
  filter = tab;
  selected = null;
  entry = 0;
  profileTab = 0;
  dayView = innerWidth < 880 || prefs[role]?.calendar;
  period = 0;
  subject = -1;
  activeMark = -1;
  byDate = false;
  expanded = false;
  render();
  scrollTo(0, 0);
}
const records = [
  [
    0,
    2,
    4,
    "Уравнения",
    "Самостоятельная",
    "Проверь знаки при переносе слагаемых.",
  ],
  [
    0,
    7,
    5,
    "Координаты точки",
    "Работа в классе",
    "Верно определены все четыре точки.",
  ],
  [
    0,
    14,
    4,
    "График функции",
    "Домашняя работа",
    "Подпиши единичные отрезки на обеих осях.",
  ],
  [
    0,
    16,
    5,
    "Линейные функции",
    "Самостоятельная",
    "График построен верно. Ты проверил ответ подстановкой — так держать!",
  ],
  [
    1,
    1,
    5,
    "Наблюдения и измерения",
    "Ответ на уроке",
    "Хороший пример с движением Земли.",
  ],
  [1, 4, 5, "Небесные тела", "Тест", "Все десять ответов верные."],
  [
    1,
    10,
    4,
    "Масштаб расстояний",
    "Практикум",
    "Повтори перевод километров в метры.",
  ],
  [
    1,
    15,
    5,
    "Планеты земной группы",
    "Проект",
    "Отличная сравнительная таблица. Укажи источники в конце презентации.",
  ],
  [2, 3, 4, "Координаты", "Тест", "Не путай северную и южную широту."],
  [
    2,
    8,
    5,
    "Равнины",
    "Ответ на уроке",
    "Хорошо объяснил, как формируются равнины.",
  ],
  [2, 11, 5, "Строение Земли", "Практикум", "Все слои правильно подписаны."],
  [
    2,
    14,
    5,
    "Рельеф России",
    "Контурная карта",
    "Аккуратная легенда и верно подобранный масштаб.",
  ],
  [
    3,
    1,
    4,
    "My summer",
    "Устный ответ",
    "Потренируй произношение окончаний -ed.",
  ],
  [3, 7, 5, "Daily routines", "Словарный диктант", "Все слова написаны верно."],
  [3, 9, 5, "Present Simple", "Тест", "Хорошо усвоил вопросительные формы."],
  [
    3,
    15,
    4,
    "Irregular verbs",
    "Домашняя работа",
    "Повтори три формы глаголов go, see и take. В остальном всё верно.",
  ],
  [4, 2, 5, "Клетка", "Лабораторная", "Точный рисунок клетки и подписи."],
  [4, 8, 5, "Ткани растений", "Тест", "Ты верно определил все виды тканей."],
  [
    4,
    11,
    5,
    "Строение листа",
    "Практикум",
    "Зарисовка и выводы выполнены отлично.",
  ],
  [
    4,
    15,
    5,
    "Корневая система",
    "Лабораторная",
    "Ты хорошо объяснил, зачем растению корневые волоски.",
  ],
].map(([s, d, g, title, type, note], id) => ({
  s,
  d,
  g,
  title,
  type,
  note,
  id,
}));
const marks = () => records.filter((r) => period === 0 || r.d >= 14),
  avg = (rs) =>
    rs.length
      ? (rs.reduce((n, r) => n + r.g, 0) / rs.length)
          .toFixed(2)
          .replace(".", ",")
          .replace(/0$/, "")
      : "—";
function grade() {
  const values = sub.map((_, i) => avg(records.filter((r) => r.s === i)));
  return `<section class="panel grade"><div class="heading"><h2>Успеваемость</h2>${link("Дневник", 3)}</div><div class="plot"><div><b class="score">${avg(records)}</b><small>Средний балл за четверть</small></div><div class="graph">${values.map((n, i) => btn(`<strong>${n}</strong><i style="height:${Math.round((parseFloat(n.replace(",", ".")) - 3) * 32)}%;background:${palette[i]}"></i>${["Алг.", "Физ.", "Гео.", "Англ.", "Био."][i]}`, `openSubject(${i})`, "bar", `${sub[i]} · ${n}`)).join("")}</div></div></section>`;
}
function periodControls() {
  return `<div class="options" aria-label="Период дневника">${["Четверть", "Неделя"].map((n, i) => `<button aria-pressed="${period === i}" class="${period === i ? "on" : ""}" onclick="period=${i};activeMark=-1;render()">${n}</button>`).join("")}</div>`;
}
function openSubject(i) {
  selected = null;
  page = 3;
  period = 0;
  subject = i;
  byDate = false;
  activeMark = -1;
  render();
  scrollTo(0, 0);
}
function chooseSubject(i) {
  subject = subject === i ? -1 : i;
  activeMark = -1;
  render();
  if (innerWidth <= 855) $(".history").scrollIntoView({ block: "start" });
}
function showMark(id) {
  activeMark = id;
  subject = -1;
  render();
  const el = $("#entry" + id);
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest" });
  if (el.getBoundingClientRect().bottom > innerHeight - 85)
    el.scrollIntoView({ block: "center" });
}
let byDate = false;
function setPref(key) {
  prefs[role][key] = !prefs[role][key];
  render();
}
function resetPreferences() {
  prefs[role] = defaults();
  settings[role] = [true, true, false];
  render();
}
function dayEntries(rows) {
  return `<div class="dateList">${[...new Set(rows.map((r) => r.d))]
    .sort((a, b) => b - a)
    .map(
      (d) =>
        `<div class="dateBox"><div class="dateLabel"><b>${d} сентября</b><small>${weekdays[(d + 7) % 7]}</small></div><div>${rows
          .filter((r) => r.d === d)
          .map((r) =>
            btn(
              ico(r.s) +
                label(sub[r.s], r.type + " · " + r.title) +
                `<span class="gradeTag g${r.g}">${r.g}</span>` +
                next,
              `showMark(${r.id})`,
              "flat dateGrade " + (activeMark === r.id ? "focused" : ""),
            ),
          )
          .join("")}</div></div>`,
    )
    .join("")}</div>`;
}
function diary() {
  const rows = marks(),
    recent = rows
      .filter((r) => subject === -1 || r.s === subject)
      .sort((a, b) => b.d - a.d);
  const counts = [5, 4, 3, 2].map((g) => rows.filter((r) => r.g === g).length);
  return `<div class="diary"><section class="panel overview"><div class="summaryData"><div><small>${period ? "14–16 сентября" : "I четверть · 1–16 сентября"}</small><div class="row"><strong>${avg(rows)}</strong><b>Средний балл</b></div></div><div class="distribution"><div class="split"><b>Всего оценок: ${rows.length}</b><small>Из них пятёрок: ${counts[0]}</small></div><div class="meter">${counts.map((n, i) => `<i class="g${5 - i}" style="flex:${n}"></i>`).join("")}</div><div class="legend">${counts.map((n, i) => `<span><i class="g${5 - i}"></i>${["Пятёрок", "Четвёрок", "Троек", "Двоек"][i]}: ${n}</span>`).join("")}</div></div><div class="attendance">${attendanceSummary10()}</div></div></section><div class="diaryGrid"><section class="panel journal"><div class="heading diaryHead"><div class="options">${["По предметам", "По датам"].map((t, j) => btn(t, `byDate=${!!j};subject=-1;activeMark=-1;render()`, !!byDate === !!j ? "on" : "")).join("")}</div>${byDate ? "" : "<small>Средний балл</small>"}</div>${
    byDate
      ? dayEntries(rows)
      : `${sub
          .map((s, i) => {
            const line = rows.filter((r) => r.s === i);
            return `<div class="subjectLine ${subject === i ? "chosen" : ""}">${btn(ico(i) + label(s, teacher[i]), `chooseSubject(${i})`, "subjectName")}<div class="marks">${line.map((r) => `<button class="mark ${activeMark === r.id ? "focused" : ""}" onclick="showMark(${r.id})" aria-label="${s}, ${r.d} сентября, оценка ${r.g}"><span class="gradeTag g${r.g}">${r.g}</span><small>${r.d}.09</small></button>`).join("")}</div><b class="mean">${avg(line)}</b></div>`;
          })
          .join(
            "",
          )}<small class="hint">Выбери предмет, чтобы отфильтровать записи, или оценку, чтобы прочитать комментарий.</small>`
  }</section><section class="panel history"><div class="heading"><h2>${subject < 0 ? "Записи учителей" : sub[subject]}</h2>${subject < 0 ? "<small>По дате</small>" : btn("Все предметы " + I("X", 14), "subject=-1;activeMark=-1;render()", "titleBtn")}</div><div class="entries">${recent.map((r, i) => `<details id="entry${r.id}" tabindex="-1" ${activeMark === r.id || (activeMark === -1 && i === 0) ? "open" : ""}><summary><span class="gradeTag g${r.g}">${r.g}</span>${label(r.title, sub[r.s] + " · " + r.d + " сентября")}${I("ChevronRight", 16)}</summary><div class="comment"><small>${r.type} · ${teacher[r.s]}</small><p>${r.note}</p></div></details>`).join("")}</div></section></div></div>`;
}
const seen = new Set();
function hideNotice(back = false) {
  let box = $("#inbox");
  if (!box || box.hidden) return;
  box.hidden = true;
  $("#bell").setAttribute("aria-expanded", "false");
  if (back) $("#bell").focus({ preventScroll: true });
}
function toggleNotice() {
  const box = $("#inbox");
  if (!box.hidden) {
    hideNotice();
    return;
  }
  fillInbox();
  box.hidden = false;
  $("#bell").setAttribute("aria-expanded", "true");
}
document.addEventListener("click", (e) => {
  if (!e.target.closest(".noticeWrap")) hideNotice();
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest(".noticeWrap")) hideNotice();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hideNotice(true);
});
let role = -1,
  auth = 0,
  loginAs = 0,
  shown = false;
const people = [
  {
    name: "Артём Иванов",
    r: "Ученик",
    description: "8 «А» · Первая смена",
    id: "artem",
    icon: "GraduationCap",
    tint: "#d2fc6a",
  },
  {
    name: "Мария Иванова",
    r: "Родитель",
    description: "Мама Артёма · 8 «А»",
    id: "maria",
    icon: "Users",
    tint: "#c6b0ff",
  },
  {
    name: "Олег Соколов",
    r: "Преподаватель",
    description: "Алгебра и геометрия",
    id: "oleg",
    icon: "BookOpen",
    tint: "#ffba83",
  },
];
people.push({
  name: "Вера Миронова",
  r: "Администратор",
  description: "Учебная часть",
  id: "vera",
  tint: "#92dffd",
});
const settings = people.map(() => [true, true, false]);
const logo = () =>
  btn(
    I("Orbit", 35) + 'Орбита <span class="demo">ДЕМО</span>',
    role === -1 ? "switchAuth(0)" : "navigate(0)",
    "brand",
  );
function avatar(i) {
  if (i === 3)
    return `<span class="portrait adminPortrait">${I("ShieldCheck", 26)}</span>`;
  let hair = ["#402726", "#402530", "#32262d"][i],
    clothes = ["#5964ca", "#b74e6d", "#465168"][i];
  return `<svg viewBox="0 0 100 100" class="portrait" aria-hidden="true"><rect width="100" height="100" fill="${people[i].tint}"/>${i === 1 ? `<path fill="${hair}" d="M19 48 Q18 6 54 11 Q84 9 81 53 L88 86 H12Z"/>` : ""}<path fill="${clothes}" d="M6 105 Q8 73 48 73 Q93 73 95 105"/><rect x="41" y="61" width="19" height="21" rx="8" fill="#df855d"/><ellipse cx="25" cy="47" rx="6" ry="8" fill="#ec9b74"/><ellipse cx="75" cy="47" rx="6" ry="8" fill="#ec9b74"/><rect x="25" y="18" width="50" height="55" rx="23" fill="#ffba88"/><path fill="${hair}" d="${["M23 45 Q12 34 22 23 Q23 10 38 14 Q46 2 58 10 Q72 4 73 17 Q87 15 78 39 Q70 45 64 28 Q48 39 40 30 Q31 34 27 47Z", "M24 50 Q15 15 50 12 Q84 11 76 48 Q61 38 58 25 Q39 42 23 43Z", "M22 44 Q13 28 24 20 Q36 5 66 13 L80 10 Q84 24 73 28 L76 45 L69 35 L69 29 Q47 35 31 30 L27 45Z"][i]}"/><path d="M34 40l7 -1 M59 39l7 1" stroke="${hair}" stroke-width="2.4" stroke-linecap="round"/><g fill="#251c28"><ellipse cx="38" cy="47" rx="2.3" ry="3.5"/><ellipse cx="62" cy="47" rx="2.3" ry="3.5"/></g><path d="M48 51l-1 4h4" stroke="#d77b4c" stroke-width="2" fill="none"/>${i === 2 ? '<path fill="#4d3031" d="M25 51Q31 64 43 58Q50 55 58 59Q69 61 75 50Q75 77 50 77Q25 76 25 51"/><g stroke="#20232d" stroke-width="2" fill="none"><circle cx="37" cy="47" r="9"/><circle cx="63" cy="47" r="9"/><path d="M46 47Q50 44 54 47"/></g>' : ""}<path d="M44 61q6 5 12 0" stroke="${i === 2 ? "#ffbf90" : "#733627"}" fill="none" stroke-linecap="round" stroke-width="2.5"/><path d="M33 78q17 19 34 0" stroke="#fff" fill="none" stroke-width="4" opacity=".7"/></svg>`;
}
function switchAuth(n) {
  auth = n;
  shown = false;
  render();
}
function signin(i) {
  resetView();
  role = i;
  seen.clear();
  navigate(0);
}
function exitDemo() {
  resetNine();
  resetStaff();
  sent.clear();
  drafts.clear();
  settings.forEach((s, i) => (settings[i] = [true, true, false]));
  seen.clear();
  loginAs = 0;
  prefs.forEach((v, i) => (prefs[i] = defaults()));
  leave();
}
function leave() {
  $(".flash8")?.remove();
  activeAccount = null;
  stopRoom();
  closeModal();
  selected = null;
  role = -1;
  auth = 0;
  shown = false;
  page = 0;
  render();
  scrollTo(0, 0);
}
const workTitles = [
    "График линейной функции",
    "Past Simple: мой выходной",
    "Рельеф России",
  ],
  briefs = [
    "Построй в тетради графики y = 2x + 1 и y = −x + 4. Подпиши оси и найди точку пересечения. Прикрепи фото разворота с решением.",
    "Напиши 8–10 предложений о прошедших выходных. Подчеркни глаголы в Past Simple. Приложи документ или фотографию работы.",
    "На контурной карте отметь Кавказ, Урал и Эльбрус. Укажи высоту вершины и подпиши легенду. Прикрепи снимок карты.",
  ];
const teachers = [
  "Олег Викторович Соколов",
  "Анна Сергеевна Орлова",
  "Ирина Олеговна Ким",
  "Елена Андреевна Белова",
  "Леонид Петрович Новиков",
];
const workState = (i) => (sent.has(i) ? verdict(i) : due[order.indexOf(i)]);
function profile() {
  navigate(4);
}
function profilePage() {
  const p = people[role];
  const extra = [
    [
      ["Класс", "8 «А» · Первая смена"],
      ["Классный руководитель", teachers[1]],
      ["Родитель", people[1].name],
    ],
    [
      ["Ребёнок", "Артём Иванов · 8 «А»"],
      ["Классный руководитель", teachers[1]],
      ["Связь с учеником", "Мама"],
    ],
    [
      ["Предметы", "Алгебра и геометрия"],
      ["Классы", "8 «А» · 8 «Б» · 9 «А»"],
      ["Кафедра", "Математика"],
    ],
  ][role];
  return accountView(p, extra);
}
function setting(i, b) {
  settings[role][i] = !settings[role][i];
  b.setAttribute("aria-checked", settings[role][i]);
  render();
}
function getNotices() {
  if (role === 2) return facultyNotices();
  let a = [
    [0, 0, "Алгебра · оценка 5", "Линейные функции", "09:50"],
    [1, 1, "Физика · замена темы", "Солнечная система", "09:35"],
    [2, 3, "Английский · домашнее задание", workState(3), "Вчера"],
  ];
  for (const t of tasks10.filter((t) => t.g === 0))
    a.unshift([t.id, 1, "Физика · " + status10(t, 0), E(t.title), "Сегодня"]);
  if (decision && settings[role][0])
    a.unshift([4, 0, "Алгебра · " + verdict(0), assignments[0], "Сегодня"]);
  if (posts.length)
    a.unshift([
      3,
      0,
      "Объявление · Учебная часть",
      escapeHTML(posts[0].title),
      "Сегодня",
    ]);
  return a.filter(([id]) => id >= 3 || settings[role][id]);
}
function noticeButton() {
  return `<div class="noticeWrap"><button id="bell" aria-label="Уведомления" aria-expanded="false" aria-controls="inbox" class="round ${getNotices().some(([id]) => !seen.has(id)) ? "bell" : ""}" onclick="toggleNotice()">${I("Bell")}</button><section hidden id="inbox" aria-label="Уведомления"></section></div>`;
}
function syncBell() {
  $("#bell").classList.toggle(
    "bell",
    getNotices().some(([id]) => !seen.has(id)),
  );
}
function fillInbox() {
  let list = getNotices(),
    n = list.filter(([id]) => !seen.has(id)).length;
  syncBell();
  $("#inbox").innerHTML =
    `<div class="heading"><h2>Уведомления ${n ? `<span class="badge">${n}</span>` : ""}</h2>${btn(I("X", 18), "hideNotice(true)", "round", "Закрыть уведомления")}</div>${list.map(([i, s, t, d, stamp]) => btn(ico(s) + label(t, d) + `<small>${stamp}</small>`, `follow(${i})`, "flat alertItem " + (seen.has(i) ? "" : "unread"))).join("")}<div class="readLine">${n ? btn(I("Check", 16) + " Прочитать все", "markAll()", "titleBtn") : list.length ? "Все уведомления прочитаны" : "Уведомления отключены"}</div>`;
}
function markAll() {
  getNotices().forEach(([id]) => seen.add(id));
  fillInbox();
  $("#bell").focus();
}
function follow(i) {
  if (role === 2) {
    seen.add(i);
    hideNotice(true);
    syncBell();
    if (i === 0) navigate(2);
    if (i === 1) navigate(1);
    if (i === 2) openBulletin();
    return;
  }
  seen.add(i);
  hideNotice(true);
  syncBell();
  if (i >= 1000) {
    openTask10(i);
    return;
  }
  if (i === 3) {
    openBulletin();
    return;
  }
  if (i === 4) {
    assignment(0);
    return;
  }
  if (!i) {
    navigate(3);
    showMark(3);
  } else if (i === 1) lesson(1, 1, 2);
  else assignment(3);
}
const drafts = new Map();
const escapeHTML = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const size = (f) =>
  f.size < 1048576
    ? `${Math.ceil(f.size / 1024)} КБ`
    : `${(f.size / 1048576).toFixed(1)} МБ`;
function fileList(files, edit, i) {
  return files
    .map(
      (f, n) =>
        `<div class="row localFile">${I("FileText", 18)}${label(escapeHTML(f.name), size(f))}${edit ? btn(I("X", 17), `removeFile(${i},${n})`, "round", "Убрать файл " + (n + 1)) : ""}</div>`,
    )
    .join("");
}
function submitPanel(i) {
  let j = order.indexOf(i);
  if (j < 0 && i < 1000) return;
  const submitted = sent.get(i);
  if (i === 0 && decision) return decisionPanel();
  if (!drafts.has(i)) drafts.set(i, { files: [], text: "" });
  const draft = drafts.get(i);
  const editable = !role && !submitted;
  return submitted
    ? `<div class="reviewState">${I("CheckCheck")} На проверке</div>${fileList(submitted.files, false, i)}${submitted.text ? `<p class="response">${escapeHTML(submitted.text)}</p>` : ""}<small>Деморежим · работа не отправлена на сервер.</small>${!role ? btn("Заменить работу", "replaceWork(" + i + ")", "softBtn") : ""}`
    : editable
      ? `<input type="file" id="pickFiles" multiple hidden accept=".jpg,.jpeg,.png,.webp,.pdf,.docx" onchange="attach(${i},this.files);this.value=''"/><button class="drop" onclick="$('#pickFiles').click()">${I("UploadCloud", 26)}<b>Прикрепить работу</b><small>Фото, PDF или DOCX · до 5 файлов по 10 МБ</small></button><div class="warning" role="alert"></div><div id="files">${fileList(draft.files, true, i)}</div><label class="noteField">Комментарий учителю<textarea maxlength="600" placeholder="Необязательно" oninput="drafts.get(${i}).text=this.value">${escapeHTML(draft.text)}</textarea></label><small>Демо: файлы остаются в этой вкладке до выхода из демо или перезагрузки. Используйте только тестовые файлы.</small><button class="btn turnIn" ${draft.files.length ? "" : "disabled"} onclick="turnIn(${i})">Сдать работу ${I("ArrowRight", 18)}</button>`
      : "<small>Ученик пока не прикрепил работу.</small>";
}
function bindZone(i) {
  if ($(".drop")) {
    const zone = $(".drop");
    zone.ondragover = (e) => {
      e.preventDefault();
      zone.classList.add("drag");
    };
    zone.ondragleave = () => zone.classList.remove("drag");
    zone.ondrop = (e) => {
      e.preventDefault();
      zone.classList.remove("drag");
      attach(i, e.dataTransfer.files);
    };
  }
}
for (let ev of ["dragover", "drop"])
  document.addEventListener(ev, (e) => e.preventDefault());
function syncFiles(i, err = "") {
  const { files } = drafts.get(i);
  $("#files").innerHTML = fileList(files, true, i);
  $(".turnIn").disabled = !files.length;
  $(".warning").textContent = err;
}
function attach(i, items) {
  let files = drafts.get(i).files,
    err = "";
  for (const f of items) {
    if (!/\.(jpe?g|png|webp|pdf|docx)$/i.test(f.name)) {
      err = "Выберите JPG, PNG, WebP, PDF или DOCX.";
      continue;
    }
    if (!f.size || f.size > 10 * 1024 ** 2) {
      err = "Файл пустой или больше 10 МБ.";
      continue;
    }
    if (files.some((x) => x.name === f.name && x.size === f.size)) {
      err = "Этот файл уже прикреплён.";
      continue;
    }
    if (files.length === 5) {
      err = "Максимум 5 файлов.";
      break;
    }
    files.push(f);
  }
  syncFiles(i, err);
}
function removeFile(i, n) {
  drafts.get(i).files.splice(n, 1);
  syncFiles(i);
}
function turnIn(i) {
  let d = drafts.get(i);
  if (role || !d?.files.length) return;
  if (i >= 1000) return submit10(i, d);
  sent.set(i, d);
  audit10("homework", "Сдано задание · " + sub[i], students[0].name, 0);
  if (i === 0) decision = null;
  drafts.delete(i);
  render();
}
function replaceWork(i) {
  if (i === 0) decision = null;
  drafts.set(i, sent.get(i));
  sent.delete(i);
  render();
}
function work(home) {
  const priority = (i) =>
    i === 0 && decision?.back ? -1 : Number(sent.has(i));
  let ids = order
    .filter(
      (i) => !filter || home || (filter === 1 ? !sent.has(i) : sent.has(i)),
    )
    .sort((a, b) => priority(a) - priority(b));
  return `<section class="panel queue"><div class="heading"><h2>${home ? "Домашние задания" : "Список заданий"}</h2>${home ? link("Все", 2) : ""}</div>${taskList10(
    0,
    0,
  )
    .map((t) => taskLink10(t, 0))
    .join(
      "",
    )}${ids.map((i) => btn(`<img alt="" src="${art(i)}"><span class="grow"><small class="subjectText" style="color:${palette[i]}">${sub[i]}</small><b>${workTitles[order.indexOf(i)]}</b><small class="${priority(i) > 0 ? "ok" : i === 0 ? "urgent" : ""}">${I(priority(i) < 0 ? "CornerUpLeft" : sent.has(i) ? "CheckCheck" : "Clock", 13)} ${workState(i)}${!role && drafts.get(i)?.files.length ? " · Черновик" : ""}</small></span>` + I(!role && !sent.has(i) ? "Paperclip" : "ChevronRight", 18), `assignment(${i})`, "flat work")).join("") || '<p class="empty">Здесь пока нет заданий</p>'}</section>`;
}
function home() {
  return `<div class="dashboard">${current()}${work(true)}${schedule(true)}${grade()}<section class="panel feedback"><div class="heading"><h2>Последние оценки</h2>${link("Все оценки", 3)}</div>${[
    ...records
      .slice(20)
      .map((r) => r.id)
      .reverse()
      .concat(3, 13, 19)
      .slice(0, 3),
  ]
    .map((id) => {
      let r = records[id];
      return btn(
        `<span class="gradeTag g${r.g}">${r.g}</span>` +
          label(sub[r.s] + " · " + r.type, r.note) +
          `<small>${r.d === 16 ? "Сегодня" : "Вчера"}</small>` +
          next,
        `navigate(3);showMark(${id})`,
        "flat remark",
      );
    })
    .join("")}</section></div>`;
}
function review() {
  return queuePreview();
}
function search() {
  if (role === 2) return staffSearch();
  modal(
    "Поиск",
    '<input placeholder="Предмет или задание" aria-label="Поиск"><div id="results"></div>',
  );
  let input = dlg.querySelector("input");
  let list =
    role === 2
      ? [
          ["Алгебра · 8 «А»", "Проверка работ", "navigate(2)"],
          ["Мой профиль", people[role].name, "profile()"],
        ]
      : [
          ...sub.map((s, i) => [s, title[i], `lesson(${i},${i},2)`]),
          ...order.map((i, j) => [
            workTitles[j],
            sub[i] + " · Домашнее задание",
            `assignment(${i})`,
          ]),
        ];
  input.oninput = () => {
    $("#results").innerHTML =
      list
        .filter((a) =>
          a
            .slice(0, 2)
            .join(" ")
            .toLowerCase()
            .includes(input.value.trim().toLowerCase()),
        )
        .map(([s, h, a]) => btn(label(s, h) + next, a, "flat"))
        .join("") || "<p>Ничего не найдено</p>";
  };
  input.oninput();
  input.focus();
}
function render() {
  releaseFiles();
  if (activeAccount && !activeAccount.core) return miniHome();
  if (role < 0) {
    $("#root").innerHTML = login();
    document.body.className = "landing";
    return;
  }
  if (role === 3) {
    renderAdmin();
    return;
  }
  document.body.className = role === 2 ? "inside faculty" : "inside";
  let names =
    role === 2
      ? ["Сегодня", "Расписание", "Проверка", "Журнал"]
      : ["Сегодня", "Расписание", "Задания", "Дневник"];
  const nav = (m) =>
    names
      .map((n, j) =>
        btn(
          (m
            ? I(["Home", "CalendarDays", "NotebookPen", "ChartNoAxesColumn"][j])
            : "") +
            n +
            (j === 2 &&
            ((role === 0 && count()) || (role === 2 && pending().length))
              ? `<span class="count">${role === 2 ? pending().length : count()}</span>`
              : ""),
          `navigate(${j})`,
          j === page ? "on" : "",
        ),
      )
      .join("");
  let p = people[role];
  $("#root").innerHTML =
    `<div class="top"><div class="wrap"><header>${logo()}<nav class="nav">${nav(false)}</nav><div class="tools">${btn(I("Search"), "search()", "", "Поиск")}${noticeButton()}${btn(avatar(role) + `<span>${p.name.split(" ")[0]}<small>${p.r}</small></span>`, "profile()", page === 4 ? "avatar activeUser" : "avatar", "Профиль")}</div></header></div></div><main class="wrap">${topline(names)}<div class="screen page${page}">${content()}</div><footer><span>Орбита · Демо для портфолио. Все данные вымышлены.</span>${btn("Сменить роль", "leave()")}</footer></main><nav class="bottomNav">${nav(true)}${btn(I("CircleUserRound") + "Профиль", "profile()", page === 4 ? "on" : "")}</nav>`;
  afterRender();
}
const defaults = () => ({ calendar: false, roomy: false, feedback: true });
const prefs = people.map(defaults);
let profileTab = 0,
  dayView = false,
  selected = null,
  entry = 0,
  source = 2;
function login() {
  const person = people[loginAs];
  return `<main class="galaxy"><div class="starScene" style="--phone:url(${cover});background-image:url(${wide})"></div><header>${logo()}<span>${I("Sparkle", 16)} Проект для портфолио</span></header><section class="portal"><h1>Вход в кабинет</h1><p>${auth ? "Только для тестовых данных из демоадминки." : "Выберите роль, чтобы сразу войти в демо."}</p><div class="options loginTabs">${["Выбор роли", "По логину"].map((t, j) => btn(t, `switchAuth(${j})`, j === auth ? "on" : "")).join("")}</div>${auth ? accessLogin() : `<div class="choices">${people.map((p, i) => btn(avatar(i) + label(p.r, ["Расписание, задания и оценки", "Успеваемость и посещаемость ребёнка", "Занятия, проверка и журнал", "Пользователи, классы и расписание"][i]) + `<span class="roleArrow">${I("ArrowRight", 19)}</span>`, `signin(${i})`, "roleChoice")).join("")}</div>`}<small class="loginNote">${I("ShieldCheck", 18)} Демо · Не вводите личные данные и настоящие пароли.</small></section></main>`;
}
const plans = [
    [3, 0, 4, 2],
    [0, 2, 1, 3, 4, 0, 1],
    [0, 1, 2, 3, 4],
    [4, 2, 0, 1, 3, 4],
    [3, 0, 2],
    [],
    [],
  ],
  weekdays = [
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
    "Воскресенье",
  ];
const themes = [
  ["Отрезки и лучи", "График функции", "Клетка", "Равнины"],
  [
    "Координаты",
    "Рельеф России",
    "Планеты земной группы",
    "Irregular verbs",
    "Корневая система",
    "Оси координат",
    "Практикум",
  ],
  title,
  [
    "Фотосинтез",
    "Кавказ",
    "Задачи с графиками",
    "Спутники планет",
    "My weekend",
    "Практикум",
  ],
  ["Past Continuous", "Уравнения", "Природные зоны"],
];
themes[0][0] = "Present Simple";
time.push("14:00", "15:00");
function slots(d) {
  return (role === 2 ? (d < 5 ? staffWeek[d].map(() => 0) : []) : plans[d]).map(
    (i, j) => ({
      i,
      j,
      d,
      name: role === 2 ? staffWeek[d][j].group || "Окно" : sub[i],
      t: role === 2 || i === 0 ? E(staffWeek[d][j].topic) : themes[d][j],
      from: time[j],
      to: time[j].slice(0, 3) + "45",
      live: d === 2 && j === 1,
      past: d < 2 || (d === 2 && j === 0),
    }),
  );
}
const plural = (n, a = "урок", b = "урока", c = "уроков") =>
  `${n} ${n === 1 ? a : n >= 2 && n <= 4 ? b : c}`;
function lesson(i, j = i, d = day) {
  if (role === 2) return teachingSlot(d, j);
  const slot = slots(d)[j];
  if (!slot) return;
  const { name, t, from, to, live, past } = slot;
  modal(
    name,
    `<small>${weekdays[d]}, ${14 + d} сентября · ${from}–${to}</small><img src="${i === 1 ? sky : art(i)}" alt=""><h2>${t}</h2>${i === 0 ? row8("Кабинет", E(staffWeek[d][j].room || "Каб. 201")) : ""}<div class="infoRow"><span>Преподаватель</span><b>${role === 2 ? teachers[0] : teachers[i]}</b></div><div class="infoRow"><span>Статус</span><b>${live ? "Сейчас" : past ? "Завершено" : "В расписании"}</b></div>` +
      (live && role === 0
        ? joinButton(0)
        : role === 2
          ? btn("К проверке работ " + next, "navigate(2)", "softBtn")
          : order.includes(i)
            ? btn(
                I("Paperclip", 17) +
                  label("Задания по предмету", workState(i)) +
                  next,
                `assignment(${i})`,
                "flat",
              )
            : "<small>Домашнее задание не задано.</small>"),
  );
}
function current() {
  return `<section class="skyline" style="background-image:linear-gradient(90deg,#10112bec 0%,#0b0f2755 49%,transparent 80%),url(${sky})"><div class="row nowTag"><span class="dot"></span>Идёт урок · 10:00–10:45</div><h2>Физика</h2><h3>Солнечная система</h3><p>Анна Сергеевна Орлова</p><div class="row">${role === 0 ? joinButton(0) : btn("Об уроке " + I("ArrowRight", 18), "lesson(1,1,2)", "btn")}<span class="remaining">Ещё 25 минут</span></div><div class="lessonProgress"><i></i></div></section>`;
}
function slotButton(o, kind) {
  const { i, j, d, t, live, past, name, from, to } = o;
  return btn(
    (kind === "cell"
      ? ""
      : `<span class="slotTime">${from} <em>– ${to}</em>${live ? '<span class="dot"></span>' : past ? I("Check", 16) : ""}</span>`) +
      `<span class="slotText">${kind === "cell" ? "" : ico(i)}<span class="grow"><b style="--subject:${palette[i]}">${name}</b><small>${t}</small>${kind === "line" ? `<small>${role === 2 ? "Математика" : teachers[i]}</small>` : ""}</span></span>${kind === "line" ? next : ""}`,
    `lesson(${i},${j},${d})`,
    `${kind} ${kind === "dash" ? "classSlot" : ""} ${live ? "now" : ""} ${past ? "past" : ""}`,
  );
}
function dayJump(d) {
  day = Math.max(0, Math.min(6, d));
  render();
}
function fullDay(d) {
  navigate(1);
  day = d;
  dayView = true;
  render();
}
const arrow = (side, act, disabled = false) =>
  `<button aria-label="${side ? "Вперёд" : "Назад"}" class="step" onclick="${act}" ${disabled ? "disabled" : ""}>${I(side ? "ChevronRight" : "ChevronLeft", 17)}</button>`;
function schedule(home) {
  const list = slots(day);
  let weekend = `<div class="rest">${I("Sun", 28)}<div><b>Выходной</b><small>На ${14 + day} сентября занятий нет</small></div>${btn("К сегодняшнему дню", "dayJump(2)", "titleBtn")}</div>`;
  if (home)
    return `<section class="panel ribbon daily"><div class="heading"><div class="row dayTitle"><h2>${day === 2 ? "Расписание на сегодня" : weekdays[day] + ", " + (14 + day) + " сентября"}</h2><span class="compactDate">${day === 2 ? "Сегодня" : dates[day] + ", " + (14 + day) + " сент."}</span>${arrow(0, "dayJump(day-1)", !day)}${arrow(1, "dayJump(day+1)", day === 6)}</div><div class="row">${day !== 2 ? btn("Сегодня", "dayJump(2)", "titleBtn resetDay") : ""}${link("На неделю", 1)}</div></div>${list.length ? `<div class="stripShell">${arrow(0, "pan(-1)")}<div class="classGrid" style="--len:${Math.min(5, list.length)}">${list.map((o) => slotButton(o, "dash")).join("")}</div>${arrow(1, "pan(1)")}</div>` : weekend}</section>`;
  let top = `<div class="toolbar"><div><h2>14–20 сентября <span>2026</span></h2><small>${role === 2 ? "Мои занятия" : "8 «А» · Первая смена"} · Екатеринбург, UTC+5</small></div><div class="row">${btn("Сегодня", "fullDay(2)", "todayReset")}<div class="options">${["Неделя", "День"].map((n, j) => btn(n, `dayView=${!!j};render()`, !!dayView === !!j ? "on" : "")).join("")}</div></div></div>`;
  if (dayView)
    return (
      top +
      `<div class="calendarDay"><section class="panel"><div class="days">${dates.map((d, i) => btn(`${d}<b>${14 + i}</b>`, `dayJump(${i})`, i === day ? "on" : "")).join("")}</div><div class="heading"><h2>${weekdays[day]}, ${14 + day} сентября</h2><small>${list.length ? plural(role === 2 ? staffWeek[day].filter((s) => s.g >= 0).length : list.length) : ""}</small></div>${list.length ? list.map((o) => slotButton(o, "line")).join("") : weekend}</section><aside>${role === 2 ? review() : work(true)}</aside></div>`
    );
  return (
    top +
    `<div class="weekSheet"><div class="weekGrid"><small class="corner">Время</small>${weekdays
      .slice(0, 5)
      .map((w, d) =>
        btn(
          `<b>${w}</b><small>${14 + d} сентября · ${plural(role === 2 ? staffWeek[d].filter((s) => s.g >= 0).length : slots(d).length)}</small>`,
          `fullDay(${d})`,
          d === 2 ? "weekHead isDay" : "weekHead",
        ),
      )
      .join("")}${time
      .slice(0, Math.max(...plans.map((_, d) => slots(d).length)))
      .map(
        (a, j) =>
          `<div class="weekTime ${j === 1 ? "lime" : ""}"><b>${a}</b><small>${a.slice(0, 3)}45</small></div>` +
          plans
            .slice(0, 5)
            .map((_, d) =>
              slots(d)[j]
                ? slotButton(slots(d)[j], "cell")
                : '<div class="spare"></div>',
            )
            .join(""),
      )
      .join(
        "",
      )}</div></div><div class="weekFoot">${I("Sun", 18)} 19 и 20 сентября — выходные ${btn("По дням", "fullDay(2)", "titleBtn mobileOnly")}</div>`
  );
}
function pan(dir) {
  let el = $(".daily .classGrid");
  el.scrollBy({
    left: dir * (el.children[0].offsetWidth + 10) * 2,
    behavior: "smooth",
  });
}
function assignment(i) {
  if (!order.includes(i)) return;
  closeModal();
  source = page === 2 ? 2 : page;
  selected = i;
  page = 2;
  entry = 0;
  render();
  scrollTo(0, 0);
}
function backTasks() {
  const n = source;
  selected = null;
  navigate(n);
}
function subjectDetail(i) {
  const j = order.indexOf(i),
    history = records.filter((r) => r.s === i).sort((a, b) => b.d - a.d),
    labelStatus = sent.has(i) ? verdict(i) : "К сдаче";
  return `<div class="subhead">${btn(I("ArrowLeft", 18) + ["Сегодня", "Расписание", "Все задания", "Дневник", "Профиль"][source], "backTasks()", "titleBtn")}${role === 2 ? "" : `<div class="subjectTabs">${order.map((k) => btn(sub[k], `selected=${k};render()`, k === i ? "on" : "")).join("")}</div>`}</div><div class="detailColumns"><section><div class="panel hwStory"><div class="hwArt" style="background-image:linear-gradient(90deg,#121419fa 4%,#121419af 40%,transparent 93%),url(${art(i)})"><small>${role === 2 ? "8 «А»" : teachers[i]}</small><h1>${sub[i]}</h1></div><div class="brief"><div class="row"><span class="flag ${sent.has(i) ? "sent" : ""}">${labelStatus}</span><small>${I("Clock", 15)} ${due[j]}</small></div><h2>${workTitles[j]}</h2><p>${briefs[j]}</p><div class="infoRow"><span>Дата выдачи</span><b>15 сентября 2026</b></div><div class="infoRow"><span>Срок сдачи</span><b>${[16, 17, 17][j]} сентября · ${["18:00", "10:00", "12:00"][j]}</b></div></div></div></section><aside class="panel upload"><h2>${role === 0 ? "Моя работа" : "Работа Артёма"}</h2>${submitPanel(i)}</aside><section class="panel recent"><div class="heading"><h2>Проверенные работы</h2>${role !== 2 ? btn("Дневник " + next, `openSubject(${i})`, "titleBtn") : ""}</div>${history.map((r) => `<details><summary>${label(r.title, r.d + " сентября · " + r.type)}<span class="gradeTag g${r.g}">${r.g}</span>${next}</summary><div class="comment">${r.note}</div></details>`).join("")}</section></div>`;
}
function homework() {
  let items = order.filter(
    (i) =>
      !filter ||
      (sent.has(i) && !(i === 0 && decision?.back)) === (filter === 2),
  );
  return `<div class="toolbar"><div class="options taskFilters">${["Все · " + (order.length + taskList10(0, 0).length), "К сдаче · " + count(), "Сданы · " + (order.length + taskList10(0, 0).length - count())].map((s, i) => btn(s, `filter=${i};render()`, filter === i ? "on" : "")).join("")}</div><small>По сроку сдачи</small></div><div class="hwShelf">${taskList10(0, filter).map(taskCard10).join("")}${
    items
      .map((i) => {
        let j = order.indexOf(i);
        return btn(
          `<div class="sleeve" style="background-image:url(${art(i)})"></div><div class="shelfBody"><div class="row">${ico(i)}${label(sub[i], teacher[i])}${next}</div><h2>${workTitles[j]}</h2><p>${briefs[j]}</p><div class="split"><span class="flag ${sent.has(i) ? "sent" : ""}">${sent.has(i) ? verdict(i) : role === 0 && drafts.get(i)?.files.length ? "Черновик" : "К сдаче"}</span><small>${due[j]}</small></div></div>`,
          `assignment(${i})`,
          "shelfCard",
        );
      })
      .join("") ||
    (taskList10(0, filter).length
      ? ""
      : '<p class="empty">Здесь пока нет работ.</p>')
  }</div>`;
}
function accountView(p, extra) {
  let tabs = [
    "Обзор",
    ["Мой класс", "Моя семья", "Мои занятия"][role],
    "Уведомления",
    "Вид и настройки",
  ];
  const pref = prefs[role],
    fields = (a) =>
      a
        .map(
          ([name, value]) =>
            `<div class="infoRow"><span>${name}</span><b>${value}</b></div>`,
        )
        .join("");
  let timetable = `<section class="panel"><h2>${tabs[1]}</h2>${fields(extra)}${btn(["Расписание класса", "Открыть дневник Артёма", "Перейти к проверке"][role] + I("ArrowRight", 17), `navigate(${[1, 3, 2][role]})`, "textAction")}</section>`;
  const sections = [
    () =>
      `<section class="panel bio"><div class="bioTop" style="background-image:linear-gradient(90deg,#171724f5,transparent 95%),url(${sky})">${avatar(role)}<div><h1>${p.name}</h1><p>${p.r} · ${p.description}</p></div></div><div class="bioInfo">${fields(
        [
          ["Учётная запись", accountLogin(role)],
          ["Учебный год", "2026 / 2027 · I четверть"],
          ["Часовой пояс", "Екатеринбург · UTC+5"],
        ],
      )}</div></section>${timetable}`,
    () =>
      timetable +
      `<section class="panel"><h2>${role === 2 ? "Нагрузка по классам" : "Преподаватели"}</h2>${fields(
        role === 2
          ? [
              ["8 «А»", "Алгебра · 6 ч в неделю"],
              ["8 «Б»", "Геометрия · 5 ч в неделю"],
              ["9 «А»", "Алгебра · 6 ч в неделю"],
            ]
          : teachers.map((t, i) => [sub[i], t]),
      )}</section>`,
    () =>
      `<section class="panel settings"><h2>Уведомления</h2><small>Какие события показывать под колокольчиком?</small>${(role === 2 ? ["Новые работы", "Изменения расписания", "Объявления"] : ["Оценки и комментарии", "Изменения расписания", "Домашние задания"]).map((s, i) => `<button role="switch" aria-checked="${settings[role][i]}" class="toggle" onclick="setting(${i},this)">${s}<i></i></button>`).join("")}</section><section class="panel"><h2>События</h2>${
        getNotices()
          .map(([i, s, t, d, stamp]) =>
            btn(
              ico(s) + label(t, d) + `<small>${stamp}</small>`,
              `follow(${i})`,
              "flat",
            ),
          )
          .join("") || '<p class="empty">Все категории выключены.</p>'
      }</section>`,
    () =>
      `<section class="panel settings"><h2>Вид и настройки</h2><small>Изменения сохраняются до выхода из демо.</small>${[["calendar", "Расписание сразу на день", "Вместо вида на неделю"], ["roomy", "Крупный текст", "В расписании и заданиях"], ...(role === 2 ? [] : [["feedback", "Последние оценки", "Показывать на главной"]])].map(([key, t, d]) => `<button role="switch" aria-checked="${pref[key]}" class="toggle" onclick="setPref('${key}')">${label(t, d)}<i></i></button>`).join("")}</section><section class="panel"><h2>Данные демоверсии</h2><p class="muted">Файлы и настройки хранятся в этой вкладке. Смена роли сохраняет их, выход очищает.</p>${btn("Вернуть стандартные настройки", "resetPreferences()", "textAction")}</section>`,
  ];
  return `<div class="account"><aside class="panel profileMenu"><div class="row">${avatar(role)}${label(p.name, p.r)}</div><nav>${tabs.map((t, i) => btn(I(["User", "School", "Bell", "SlidersHorizontal"][i], 19) + t, `profileTab=${i};render()`, profileTab === i ? "selectedTab" : "")).join("")}</nav><div class="accountActions">${btn(I("RefreshCw", 17) + "Сменить роль", "leave()")}${btn(I("LogOut", 17) + "Выйти из демо", "exitDemo()", "logout")}</div></aside><div class="profileMain">${sections[profileTab]()}</div></div>`;
}
function topline(names) {
  if (role === 2) return page === 0 ? teacherIntro() : "";
  if (page === 0)
    return `<div class="intro split"><h1>${["Привет, Артём!", "День Артёма", "Преподавательская"][role]}<span>Среда, 16 сентября · 10:20</span></h1><div class="todayInfo">${btn(I("CalendarDays", 17) + (role === 2 ? "3 занятия" : "5 уроков до 13:45"), "navigate(1)")}${role !== 2 ? btn(I("Paperclip", 16) + "К сдаче: " + count(), "navigate(2,1)") : ""}</div></div>`;
  return `<h1 class="srOnly">${page === 4 ? "Профиль" : names[page]}</h1>${page === 3 ? `<div class="toolbar"><div><h2>${period ? "14–16 сентября" : "Первая четверть"}</h2><small>${role === 0 ? "Мои результаты" : "Артём Иванов"} · 8 «А» · 2026</small></div>${periodControls()}</div>` : ""}`;
}
function content() {
  if (role === 2 && page !== 4)
    return [teacherHome, () => schedule(false), corrections, register][page]();
  if (page === 4) return profilePage();
  if (page === 1) return schedule(false);
  if (page === 2 && selected !== null) return subjectDetail(selected);
  if (page === 0) return home();
  if (page === 3) return diary();
  return homework();
}
function afterRender() {
  document.body.classList.toggle("bigPrint", prefs[role].roomy);
  document.body.classList.toggle("noRecent", !prefs[role].feedback);
  document
    .querySelectorAll(".nav .on,.bottomNav .on,.activeUser")
    .forEach((el) => el.setAttribute("aria-current", "page"));
  if (page === 2 && selected !== null) bindZone(selected);
  const strip = $(".stripShell .classGrid");
  if (strip) {
    let current = strip.querySelector(".now");
    if (current && strip.scrollWidth > strip.clientWidth)
      strip.scrollLeft = current.offsetLeft - strip.children[0].offsetLeft;
    let shell = strip.parentNode;
    const update = () => {
      shell.classList.toggle(
        "hasScroll",
        strip.scrollWidth > strip.clientWidth + 1,
      );
      shell.firstElementChild.disabled = strip.scrollLeft < 2;
      shell.lastElementChild.disabled =
        strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
    };
    strip.onscroll = update;
    update();
    window.onresize = update;
  } else window.onresize = null;
  const active = $(".profileMenu .selectedTab");
  if (active && innerWidth < 736)
    active.parentNode.scrollLeft =
      active.offsetLeft - active.parentNode.offsetLeft - 25;
}
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Escape" &&
    !dlg.open &&
    page === 2 &&
    selected !== null &&
    !["INPUT", "TEXTAREA"].includes(e.target.tagName)
  )
    backTasks();
});
