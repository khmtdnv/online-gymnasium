// Shared state of the four demo accounts. Kept in memory only.
const groups = ["8 «А»", "8 «Б»", "9 «А»"],
  subjects = ["Алгебра", "Геометрия", "Алгебра"],
  assignments = [workTitles[0], "Углы треугольника", "Квадратные уравнения"],
  statements = [
    briefs[0],
    "Два угла треугольника равны 45° и 65°. Найди третий угол. Объясни решение.",
    "Реши уравнение x² − 5x + 6 = 0. Проверь оба корня.",
  ],
  mentors = ["Анна Орлова", "Ирина Ким", "Олег Соколов"],
  sequence = [
    [1, 0, 2, -1, -1],
    [0, 2, -1, 1, -1, 0],
    [0, -1, 1, 2, -1],
    [2, 1, 0, -1, 2],
    [-1, 0, 1, 2, -1],
  ],
  topics = [
    [
      "Прямые",
      "График функции",
      "Дискриминант",
      "Консультация",
      "Проверка работ",
    ],
    [
      "Координаты",
      "Корни уравнения",
      "Подготовка",
      "Треугольники",
      "Перерыв",
      "Оси координат",
    ],
    [
      "Линейные функции",
      "Подготовка к уроку",
      "Углы треугольника",
      "Квадратные уравнения",
      "Проверка работ",
    ],
    [
      "Теорема Виета",
      "Высота и медиана",
      "Задачи с графиками",
      "Консультация",
      "Практикум",
    ],
    [
      "Подготовка",
      "Уравнения",
      "Биссектриса",
      "Разбор задач",
      "Проверка работ",
    ],
  ];
const E = escapeHTML,
  badge = (v, k = 0) => `<span class="tag8 t${k}">${v}</span>`,
  initials = (u) =>
    `<span class="initial8 t${u.id % 5}">${E(
      u.name
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase(),
    )}</span>`,
  head8 = (name, action = "") =>
    `<div class="heading"><h2>${name}</h2>${action}</div>`,
  row8 = (name, value) =>
    `<div class="infoRow"><span>${name}</span><b>${value}</b></div>`,
  act = (s, f) => btn(s + next, f, "titleBtn"),
  groupTabs = (active, fn, all = false) =>
    `<div class="pills8">${(all ? [-1, 0, 1, 2] : [0, 1, 2]).map((i) => btn(groups[i] || "Все классы", `${fn}(${i})`, active === i ? "on" : "")).join("")}</div>`,
  groupList = (g) => students.filter((u) => u.g === g),
  submitted = (u) => (u.id === 0 ? sent.has(0) : u.submitted),
  outcome = (u) => (u.id === 0 ? decision : u.result),
  pending = () => students.filter((u) => submitted(u) && !outcome(u)),
  verdict = (i) =>
    i !== 0 || !decision
      ? "На проверке"
      : decision.back
        ? "Доработать"
        : "Оценка: " + decision.grade,
  attendance = ["Был", "Опоздал", "Отсутствовал", "Не отмечен"];
let students,
  staffWeek,
  decision,
  posts,
  events,
  team,
  queueFilter,
  statusFilter,
  focusId,
  adminGroup,
  query,
  editLog;
function resetWorkView() {
  team = 0;
  queueFilter = -1;
  statusFilter = 0;
  focusId = null;
}
function resetView() {
  resetWorkView();
  adminGroup = -1;
  query = "";
}
function resetStaff() {
  resetView();
  decision = null;
  records.splice(20);
  posts = [];
  editLog = [];
  staffWeek = sequence.map((a, d) =>
    a.map((g, j) => ({ g, group: groups[g], topic: topics[d][j] })),
  );
  events = [
    [
      "CalendarClock",
      "Обновлена тема по физике",
      "8 «А» · Солнечная система",
      "09:35",
    ],
    ["Users", "Добавлена ученица", "8 «Б» · София Лукина", "Вчера"],
    [
      "UserRoundCheck",
      "Назначен классный руководитель",
      "9 «А» · Олег Соколов",
      "14 сент.",
    ],
  ];
  students = [
    "Артём Иванов",
    "Лиза Волкова",
    "Марк Ким",
    "Соня Соколова",
    "Денис Котов",
    "Иван Смирнов",
    "Алиса Белова",
    "Даша Петрова",
    "Лев Орлов",
    "Никита Кузнецов",
    "София Лукина",
    "Илья Попов",
    "Маша Сидорова",
    "Кирилл Серов",
    "Вера Мельник",
    "Максим Фомин",
    "Ева Павлова",
    "Антон Новиков",
  ].map((name, id) => ({
    name,
    id,
    g: Math.floor(id / 6),
    marks: id
      ? [5 - (id % 2), 3 + (id % 3), 5 - (id % 3), 4 + (id % 2)]
      : [4, 5, 4, 5],
    att: id === 4 ? 2 : id === 1 ? 1 : 0,
    submitted: ![0, 4, 5, 9, 10, 14, 15, 16].includes(id),
    result: [3, 7, 11, 13, 17].includes(id)
      ? { grade: 5, note: "Верно, ход решения понятен." }
      : null,
  }));
}
function teacherIntro() {
  return `<div class="intro split"><h1>Добрый день, Олег!<span>Среда, 16 сентября · 10:20</span></h1><div class="todayInfo">${btn(I("CalendarDays", 17) + "3 урока до 12:45", "navigate(1)")}${btn(I("FileClock", 17) + "На проверке: " + pending().length, "navigate(2)")}</div></div>`;
}
function teacherHome() {
  return `<div class="grid8 teacherGrid"><section class="banner8" style="background-image:url(${facultyArt})"><small><i class="dot"></i>Через 40 минут · 11:00–11:45</small><h2>Геометрия <span>· 8 «Б»</span></h2><h3>${E(staffWeek[2][2].topic)}</h3><div class="row">${joinButton(1)}${btn("Журнал класса", "goTeam(1)", "ghost8")}</div></section><section class="panel timeline8">${head8("План дня", link("Неделя", 1))}${staffWeek[2].map(({ g, group, topic }, j) => btn(`<time>${time[j]}</time><i></i><span class="grow">${g < 0 ? E(topic) : subjects[g] + " · " + group}</span>${j === 0 ? I("Check", 16) : j === 1 ? badge("Сейчас") : next}`, `teachingSlot(2,${j})`, j === 1 ? "live8" : "")).join("")}</section>${queuePreview()}<section class="panel">${head8("Мои классы", link("Журнал", 3))}${groups.map((g, i) => classRow(i)).join("")}<small class="key8">${I("Paperclip", 15)} Сколько учеников сдали задание</small></section></div>`;
}
function classRow(i, admin = false) {
  let users = groupList(i),
    n = users.filter(submitted).length;
  return btn(
    `<span class="class8 t${[1, 3, 2][i]}">${groups[i].replace(/[ «»]/g, "")}</span>` +
      label(
        admin ? mentors[i] : subjects[i],
        admin ? "Классный руководитель" : assignments[i],
      ) +
      (admin
        ? badge(users.length + " уч.", 2)
        : `<span class="progress8">${n} из ${users.length}<i style="--v:${(100 * n) / (users.length || 1)}%"></i></span>`) +
      next,
    admin ? `goClass(${i})` : `goTeam(${i})`,
    "flat item8",
  );
}
function queuePreview() {
  let a = pending();
  return `<section class="panel queue8">${head8("К проверке " + badge(a.length), link("Все работы", 2))}${
    a
      .slice(0, 4)
      .map((u) => workRow(u))
      .join("") || '<p class="empty">Все полученные работы проверены</p>'
  }</section>`;
}
function workRow(u, mini = false, active = false) {
  let r = outcome(u);
  return btn(
    initials(u) +
      label(E(u.name), groups[u.g] + " · " + assignments[u.g]) +
      (r
        ? badge(r.back ? "На доработке" : r.grade, r.back ? 1 : 0)
        : !submitted(u)
          ? badge("Не сдано", 4)
          : mini
            ? ""
            : `<small>${I("Paperclip", 15)} ${u.id ? 1 : sent.get(0).files.length} · ${u.id ? "09:" + String(50 - u.id) : "10:20"}</small>`) +
      next,
    `openReview(${u.id})`,
    "flat item8 reviewRow " + (active ? "active8" : ""),
  );
}
function goTeam(g) {
  navigate(3);
  team = g;
  render();
}
function teachingSlot(d, j) {
  const { g, topic } = staffWeek[d][j];
  modal(
    g < 0 ? E(topic) : subjects[g] + " · " + groups[g],
    `<small>${weekdays[d]}, ${14 + d} сентября · ${time[j]}–${time[j].slice(0, 3)}45</small>` +
      (g < 0
        ? `<p>Время без уроков. В очереди работ: ${pending().length}.</p>`
        : `<div class="lesson8" style="background-image:url(${facultyArt})"><h2>${E(topic)}</h2></div>${row8("Кабинет", E(staffWeek[d][j].room || "Каб. " + (201 + g)))}${row8("Учеников", groupList(g).length)}${row8("Домашнее задание", assignments[g])}${d === 2 && j === 2 ? joinButton(1) : ""}${btn("Журнал класса " + next, `goTeam(${g})`, "softBtn")}`) +
      btn("Открыть работы " + next, `navigate(2);setQueue(${g})`, "softBtn"),
  );
}
function setQueue(g) {
  queueFilter = g;
  focusId = null;
  render();
}
function openReview(id) {
  if (page !== 2) navigate(2);
  focusId = id;
  render();
  if (innerWidth < 850) $("#detail8").scrollIntoView({ block: "start" });
}
const filterStates = ["Проверить", "Проверены", "Не сданы", "Доработка"];
function stateOf(u) {
  return !submitted(u) ? 2 : !outcome(u) ? 0 : outcome(u).back ? 3 : 1;
}
function corrections() {
  let all = students.filter((u) => queueFilter < 0 || u.g === queueFilter),
    a = all.filter((u) => stateOf(u) === statusFilter),
    u = a.find((u) => u.id === focusId) || a[0];
  return `${teacherTasks10(1)}<div class="toolbar8">${groupTabs(queueFilter, "setQueue", true)}<small>Срок сдачи · сегодня, 18:00</small></div><div class="checks8"><aside class="panel"><div class="filters8">${filterStates.map((s, i) => btn(s + " · " + all.filter((u) => stateOf(u) === i).length, `statusFilter=${i};focusId=null;render()`, statusFilter === i ? "on" : "")).join("")}</div>${a.map((v) => workRow(v, true, v === u)).join("") || '<p class="empty">В этом списке нет работ</p>'}</aside><section id="detail8" class="panel">${u ? reviewDetail(u) : `<div class="empty">${I("CheckCircle2", 32)}<p>Выберите другой статус или класс</p></div>`}</section></div>`;
}
function example(u) {
  const answer = [
    `y = 2x + 1 &nbsp; и &nbsp; y = −x + 4<br>2x + 1 = −x + 4 &nbsp; → &nbsp; x = 1<br>y = 2 · 1 + 1 = 3 &nbsp; → &nbsp; A(1; 3)`,
    `∠A + ∠B + ∠C = 180°<br>∠C = 180° − 45° − 65°<br>Ответ: ${u.id === 8 ? 60 : 70}°`,
    `D = 25 − 4 · 6 = 1<br>x₁ = (5 − 1) / 2 = 2 &nbsp; &nbsp; x₂ = 3<br>4 − 10 + 6 = 0 &nbsp; &nbsp; 9 − 15 + 6 = 0`,
  ][u.g];
  return `<div class="paper8">${u.g === 0 ? `<svg viewBox="0 0 170 130" width="155" aria-hidden="true"><path d="M4 92H168 M50 1V129" stroke="#2e466c"/><path d="M20 112L76 0" stroke="#4669ac" stroke-width="2"/><path d="M28 0L150 122" stroke="#d26541" stroke-width="2"/><circle cx="60" cy="32" r="4" fill="#25345a"/><text x="69" y="27">A</text></svg>` : ""}<div>${answer}</div></div>`;
}
let urls = [];
function releaseFiles() {
  urls.forEach((s) => URL.revokeObjectURL(s));
  urls = [];
}
function viewFiles(d) {
  return (
    d.files
      .map((f, i) => {
        const url = URL.createObjectURL(f);
        urls.push(url);
        return `<div class="attachment8">${/^image\/(png|jpeg|webp)$/.test(f.type) ? `<img alt="Страница ${i + 1}" src="${url}">` : ""}<a href="${url}" download="${E(f.name)}">${I("Paperclip", 16)} ${E(f.name)} · ${size(f)} · Скачать</a></div>`;
      })
      .join("") + (d.text ? `<p class="response">${E(d.text)}</p>` : "")
  );
}
function reviewDetail(u) {
  let g = u.g,
    r = outcome(u);
  return `<div class="row">${initials(u)}${label(E(u.name), groups[g] + " · " + subjects[g])}${badge(filterStates[stateOf(u)], stateOf(u) === 0 ? 1 : 2)}</div><h2>${assignments[g]}</h2><details class="details8"><summary>Условие задания</summary><p>${statements[g]}</p></details>${submitted(u) ? (u.id ? example(u) : viewFiles(sent.get(0))) + (r ? `<div class="result8">${badge(r.back ? "На доработке" : "Оценка: " + r.grade)}<p>${E(r.note)}</p></div>` : `<form class="form8" onsubmit="event.preventDefault();assess(${u.id},false)"><div class="grade8"><b>Оценка</b>${[2, 3, 4, 5].map((m) => `<label><input type="radio" name="grade" value="${m}"><span>${m}</span></label>`).join("")}</div><label>Комментарий ученику<textarea id="remark8" rows="2" maxlength="500" placeholder="Что получилось и что стоит поправить?"></textarea></label><small class="warn8" role="alert"></small><div class="actions8"><button class="btn">Поставить оценку ${I("Check", 16)}</button><button type="button" class="ghost8" onclick="assess(${u.id},true)">На доработку ${I("CornerUpLeft", 16)}</button></div></form>`) : '<p class="empty">Ученик ещё не прикрепил работу</p>'}`;
}
function assess(id, back) {
  const u = students[id],
    grade = Number($("input[name=grade]:checked")?.value),
    note = $("#remark8").value.trim();
  if ((!back && !grade) || (back && !note)) {
    $(".warn8").textContent = back
      ? "Напишите, что нужно исправить."
      : "Выберите оценку от 2 до 5.";
    return;
  }
  const r = { grade: back ? null : grade, note, back };
  audit10(
    "homework",
    back ? "Возврат на доработку" : "Оценка за ДЗ · " + grade,
    u.name,
    u.g,
  );
  if (id) u.result = r;
  else {
    decision = r;
    if (!back)
      records.push({
        s: 0,
        d: 16,
        g: grade,
        title: assignments[0],
        type: "Домашняя работа",
        note: E(note) || "Работа проверена.",
        id: records.length,
      });
  }
  focusId = null;
  render();
  flash8(
    E(u.name) +
      (back
        ? " · Возвращено на доработку"
        : " · Оценка " + grade + " в журнале"),
  );
  if (innerWidth < 850) $("#detail8").scrollIntoView();
}
function decisionPanel() {
  const data = sent.get(0);
  return `<div class="result8">${badge(verdict(0), decision.back ? 1 : 0)}<p>${E(decision.note)}</p></div>${fileList(data.files, false, 0)}${data.text ? `<p class="response">${E(data.text)}</p>` : ""}${decision.back && !role ? btn("Исправить работу", "replaceWork(0)", "softBtn") : ""}`;
}
function flash8(t) {
  document.querySelector(".flash8")?.remove();
  const el = document.createElement("div");
  el.className = "flash8";
  el.setAttribute("role", "status");
  el.innerHTML = I("CheckCircle2", 18) + t;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2900);
}
function setTeam(g) {
  team = g;
  render();
}
function register() {
  let a = groupList(team),
    here = a.filter((u) => u.att < 2).length,
    n = a.filter((u) => outcome(u)?.grade).length;
  return `<div class="toolbar8">${groupTabs(team, "setTeam")}${act("Работы класса", `navigate(2);setQueue(${team})`)}</div><section class="panel register8">${head8(subjects[team] + " · " + groups[team], badge("I четверть", 3))}<div class="stats8"><span>${I("CalendarDays", 18)}16 сентября</span><span>${I("Users", 18)}На уроке: ${here} из ${a.length}</span><span>${I("ClipboardCheck", 18)}ДЗ проверено: ${n} из ${a.length}</span></div><div class="book8"><div class="bookRow8 bookTop"><span>Ученик</span><span>02.09</span><span>07.09</span><span>14.09</span><span>16.09</span><span>ДЗ</span><span>Средний</span><span>Посещение · 16.09</span></div>${a
    .map((u) => {
      const r = outcome(u),
        grades = u.marks.concat(r?.grade, extraGrades10(u)).filter(Boolean);
      return `<div class="bookRow8"><span class="row">${initials(u)}<b>${E(u.name)}</b></span>${u.marks.map((m) => `<span>${m ? `<span class="gradeTag g${m}">${m}</span>` : "—"}</span>`).join("")}<span>${btn(r?.grade || ["•••", "", "—", "↩"][stateOf(u)], `navigate(2);statusFilter=${stateOf(u)};openReview(${u.id})`, r?.grade ? "gradeTag g" + r.grade : "hw8", "Домашняя работа: " + E(u.name))}</span><b>${avg(grades.map((g) => ({ g })))}</b><select aria-label="Посещение: ${E(u.name)}" class="att8 t${[0, 1, 4, 2][u.att]}" onchange="setAttend(${u.id},+this.value)">${attendance.map((s, i) => `<option value="${i}" ${u.att === i ? "selected" : ""}>${s}</option>`).join("")}</select></div>`;
    })
    .join(
      "",
    )}</div>${team === 1 ? teacherTasks10(1) : ""}<small class="hint">В столбце ДЗ: ••• — на проверке, ↩ — на доработке, — нет работы. Нажмите, чтобы открыть.</small></section>`;
}
function setAttend(id, n) {
  students[id].att = n;
  if (students[id].g === 1) override10(rooms[1], id, n);
  else
    audit10(
      "journal",
      "Посещение · " + attendance[n],
      students[id].name,
      students[id].g,
    );
  render();
  flash8("Посещение сохранено");
}
function staffSearch() {
  modal(
    "Поиск учеников",
    '<input placeholder="Имя или фамилия" aria-label="Ученик" oninput="findStaff(this.value)"><div id="matches8"></div>',
  );
  findStaff("");
  $("dialog input").focus();
}
function findStaff(q) {
  $("#matches8").innerHTML =
    students
      .filter((u) => match8(u, q))
      .map((u) =>
        btn(
          initials(u) +
            label(E(u.name), groups[u.g] + " · " + filterStates[stateOf(u)]) +
            next,
          `navigate(2);statusFilter=${stateOf(u)};openReview(${u.id})`,
          "flat item8",
        ),
      )
      .join("") || "<p>Никого не нашли</p>";
}
function facultyNotices() {
  return [
    [0, 0, "Работы учеников", `На проверке: ${pending().length}`, "10:20"],
    [1, 0, "Следующий урок", "Геометрия · 8 «Б» в 11:00", "11:00"],
    [
      2,
      0,
      "Учебная часть",
      E(posts[0]?.title || "Методический день"),
      "Сегодня",
    ],
  ].filter(([i]) => settings[2][i] || (i === 2 && posts.length));
}
function openBulletin() {
  if (role === 3 && !posts.length)
    return modal(
      "Объявления",
      "<p>Пока нет опубликованных объявлений.</p>" +
        btn("Создать объявление", "publishForm()", "btn fill"),
    );
  modal(
    "Объявления",
    (posts.length
      ? posts
      : [
          {
            title: "Методический день",
            text: "18 сентября в 15:00 · встреча кафедры математики.",
          },
        ]
    )
      .map(
        (p) =>
          `<article class="result8"><b>${E(p.title)}</b><p>${E(p.text)}</p></article>`,
      )
      .join(""),
  );
}
// School office
const adminTitles = [
    "Обзор",
    "Люди",
    "Классы",
    "Расписание",
    "Профиль",
    "Аналитика",
  ],
  adminIcons = [
    "PanelsTopLeft",
    "Users",
    "School",
    "CalendarDays",
    "CircleUserRound",
    "ChartNoAxesCombined",
  ];
function adminGo(n) {
  accessTab = false;
  closeModal();
  page = n;
  query = "";
  adminGroup = n === 2 ? 0 : -1;
  day = 2;
  render();
  scrollTo(0, 0);
}
function renderAdmin() {
  document.body.className = "inside admin8";
  window.onresize = null;
  const nav = (m) =>
    [0, 1, 2, 3, 5]
      .map((i) =>
        btn(
          (m ? I(adminIcons[i]) : "") + adminTitles[i],
          `adminGo(${i})`,
          i === page ? "on" : "",
        ),
      )
      .join("");
  $("#root").innerHTML =
    `<div class="top"><div class="wrap"><header>${logo()}<nav class="nav">${nav(false)}</nav><div class="tools">${btn(I("Search"), `adminGo(1);$('#query8').focus()`, "", "Поиск учеников")}${btn(I("Megaphone"), "openBulletin()", "", "Объявления")}${btn(avatar(3) + "<span>Вера<small>Администратор</small></span>", "adminGo(4)", "avatar " + (page === 4 ? "activeUser" : ""), "Профиль")}</div></header></div></div><main class="wrap"><div class="screen adminMain">${[adminHome, directory8, classPage, adminSchedule, adminAccount, reports10][page]()}</div><footer><span>Учебная часть · Все данные вымышлены</span>${btn("Сменить роль", "leave()")}</footer></main><nav class="bottomNav">${nav(true)}</nav>`;
  afterRender();
}
function adminHome() {
  return `<div class="intro split"><h1>Учебная часть<span>Среда, 16 сентября · 10:20</span></h1><div class="todayInfo">${btn(I("KeyRound", 18) + "Доступы", "openAccess()")}${btn(I("Megaphone", 18) + "Объявление", "publishForm()")}</div></div>${reportStrip10()}<div class="grid8 adminGrid"><section class="banner8" style="background-image:url(${adminArt})"><small><i class="dot"></i> Математика · I четверть</small><h2>8–9 классы</h2><h3>${students.length} ${plural(students.length, "ученик", "ученика", "учеников").split(" ")[1]} · 3 класса</h3><div class="row">${btn("Управление доступом " + I("KeyRound", 17), "openAccess()", "btn")}${btn("Добавить ученика", "personForm()", "ghost8")}</div></section><section class="panel">${head8("Сегодня", link("Расписание", 3))}${staffWeek[2].map((s, j) => (s.g < 0 ? "" : slot8(s, j))).join("")}</section><section class="panel">${head8("Последние изменения", act("Вся история", "allEvents()"))}${eventRows(4)}${posts.length ? btn(I("Megaphone", 17) + "Читать объявления", "openBulletin()", "textAction") : ""}</section><section class="panel">${head8("Классы", link("Все ученики", 1))}${groups.map((_, g) => classRow(g, true)).join("")}</section></div>`;
}
function slot8(s, j) {
  return btn(
    `<span class="time8">${time[j]}<small>${time[j].slice(0, 3)}45</small></span>` +
      label(subjects[s.g] + " · " + s.group, E(s.topic)) +
      badge(s.room || "Каб. " + (201 + s.g), [1, 3, 2][s.g]) +
      I("Pencil", 16),
    `slotForm(${j})`,
    "flat item8",
  );
}
function log8(...e) {
  events.unshift([...e, "Сейчас"]);
  audit10(e[0] === "CalendarClock" ? "schedule" : "backoffice", e[1], e[2]);
}
function eventRows(n) {
  return events
    .slice(0, n)
    .map(
      ([icon, title, sub, stamp], i) =>
        `<div class="flat item8"><span class="initial8 t${icon === "Megaphone" ? 1 : icon === "CalendarClock" ? 2 : 3}">${I(icon, 19)}</span>${label(E(title), E(sub))}<small>${stamp}</small></div>`,
    )
    .join("");
}
function allEvents() {
  modal("История изменений", eventRows(events.length));
}
const text8 = (label, id, value = "", max = 60) =>
    `<label>${label}<input required maxlength="${max}" id="${id}" value="${E(value)}"></label>`,
  form8 = (f, body, save) =>
    `<form class="form8" onsubmit="event.preventDefault();${f}">${body}<small class="warn8" role="alert"></small><button class="btn fill">${save} ${I("Check", 17)}</button></form>`,
  warn8 = (s) => {
    $("dialog .warn8").textContent = s;
  };
function publishForm() {
  modal(
    "Новое объявление",
    form8(
      "publish()",
      text8("Заголовок", "postTitle") +
        `<label>Текст<textarea id="postText" maxlength="600" rows="4" required></textarea></label><small>Появится под колокольчиком у ученика, родителя и преподавателя в этой вкладке.</small>`,
      "Опубликовать",
    ),
  );
}
function publish() {
  let title = $("#postTitle").value.trim(),
    text = $("#postText").value.trim();
  if (!title || !text) return warn8("Заполните заголовок и текст.");
  posts.unshift({ title, text });
  log8("Megaphone", "Опубликовано объявление", title);
  closeModal();
  render();
  flash8("Объявление опубликовано");
}
const match8 = (u, q) =>
  u.name.toLocaleLowerCase("ru").includes(q.toLocaleLowerCase("ru").trim());
function personRow(u) {
  return btn(
    initials(u) +
      label(E(u.name), groups[u.g] + " · Ученик") +
      (u.id === 0 ? badge("Демо", 0) : I("Pencil", 16)),
    `personForm(${u.id})`,
    "flat item8",
  );
}
function peopleRows() {
  return (
    students
      .filter((u) => (adminGroup < 0 || adminGroup === u.g) && match8(u, query))
      .map(personRow)
      .join("") || '<p class="empty">Никого не нашли</p>'
  );
}
function setAdminGroup(g) {
  adminGroup = g;
  render();
}
function directory8() {
  return accessNav() + (accessTab ? accessPage() : rosterPage());
}
function rosterPage() {
  return `<div class="toolbar8">${groupTabs(adminGroup, "setAdminGroup", true)}${btn(I("UserRoundPlus", 17) + " Добавить ученика", "personForm()", "btn")}</div><div class="grid8 directory8"><section class="panel">${head8("Ученики", badge(students.length + " в школе", 2))}<label class="find8">${I("Search", 18)}<input aria-label="Поиск" id="query8" placeholder="Имя или фамилия" value="${E(query)}" oninput="query=this.value;$('#people8').innerHTML=peopleRows()"></label><div id="people8">${peopleRows()}</div></section><aside class="panel">${head8("Преподаватели", badge(teachers.length))}${teachers.map((n, i) => `<div class="flat item8">${ico(i)}${label(n, i === 0 ? "Алгебра и геометрия" : sub[i])}</div>`).join("")}</aside></div>`;
}
function personForm(id = -1) {
  let u = students[id];
  if (id === 0) {
    modal(
      "Артём Иванов",
      row8("Класс", groups[0]) +
        row8("Родитель", people[1].name) +
        "<p>Профиль связан с демовходом ученика и родителя. Смена класса недоступна.</p>" +
        personAccess(0),
    );
    return;
  }
  modal(
    u ? "Карточка ученика" : "Новый ученик",
    form8(
      `savePerson(${id})`,
      text8("Имя и фамилия", "newName", u?.name || "", 40) +
        `<label>Класс<select id="newGroup">${groups.map((s, g) => `<option value="${g}" ${g === (u?.g ?? adminGroup) ? "selected" : ""}>${s}</option>`).join("")}</select></label><small>${u ? "После перевода оценки и работы из прежнего класса будут скрыты до обратного перевода." : "Только для демонстрации. Используйте вымышленные имена."}</small>`,
      u ? "Сохранить" : "Добавить в класс",
    ) + (u ? personAccess(id) : ""),
  );
}
function savePerson(id) {
  let name = $("#newName").value.trim().replace(/\s+/g, " "),
    g = +$("#newGroup").value,
    u = students[id];
  if (!name.includes(" ")) return warn8("Укажите имя и фамилию.");
  if (
    students.some(
      (s) => s.id !== id && s.name.toLowerCase() === name.toLowerCase(),
    )
  )
    return warn8("Такой ученик уже есть в списке.");
  if (!u) {
    u = { name, g, id: students.length, archive: {} };
    students.push(u);
  }
  if (u.g !== g) {
    u.archive ??= {};
    u.archive[u.g] = {
      marks: u.marks,
      att: u.att,
      submitted: u.submitted,
      result: u.result,
    };
    Object.assign(
      u,
      { marks: [], att: 0, submitted: false, result: null },
      u.archive[g],
    );
  }
  u.marks ??= [];
  while (u.marks.length < 4) u.marks.push(null);
  u.att ??= 0;
  log8(
    "Users",
    id === -1
      ? "Добавлен ученик"
      : u.g !== g
        ? "Перевод в другой класс"
        : "Обновлён профиль",
    name + " · " + groups[g],
  );
  u.name = name;
  u.g = g;
  if (g === 1) syncRoll10(rooms[1]);
  query = "";
  if (adminGroup >= 0) adminGroup = g;
  closeModal();
  render();
  flash8("Сохранено · " + groups[g]);
  if (id === -1) askAccount(u.id);
}
function goClass(g) {
  adminGo(2);
  setAdminGroup(g);
}
function classPage() {
  let g = adminGroup,
    a = groupList(g);
  return `<div class="toolbar8">${groupTabs(g, "setAdminGroup")}${btn(I("UserRoundPlus", 16) + " Добавить ученика", "personForm()", "btn")}</div><div class="grid8 directory8"><section class="panel">${head8("Состав " + groups[g], badge(a.length + " уч.", 2))}${peopleRows()}</section><aside class="panel">${head8("Карточка класса")}${row8("Руководитель", mentors[g])}${row8("Предмет", subjects[g])}${row8("Преподаватель", "Олег Соколов")}${row8("Уроков в неделю", sequence.flat().filter((x) => x === g).length)}${row8("Сдали работу", a.filter(submitted).length + " из " + a.length)}${btn("Расписание " + I("ArrowRight", 16), "adminGo(3)", "textAction")}</aside></div>`;
}
function adminSchedule() {
  return `<div class="toolbar8"><h2>14–18 сентября 2026</h2><small>Математика · Олег Викторович Соколов</small></div><div class="grid8 directory8"><section class="panel"><div class="days">${dates
    .slice(0, 5)
    .map((s, i) =>
      btn(`${s}<b>${14 + i}</b>`, `dayJump(${i})`, day === i ? "on" : ""),
    )
    .join(
      "",
    )}</div>${head8(weekdays[day], badge("I смена"))}${staffWeek[day].map((s, j) => (s.g >= 0 ? slot8(s, j) : "")).join("")}<small class="hint">Нажмите на урок, чтобы изменить тему или кабинет.</small></section><div class="adminStats8"><section class="panel">${head8("Нагрузка за неделю", badge(sequence.flat().filter((x) => x >= 0).length + " уроков", 2))}${groups
    .map((s, g) =>
      btn(
        `<span class="class8 t${[1, 3, 2][g]}">${s.replace(/[ «»]/g, "")}</span>` +
          label(
            subjects[g],
            sequence
              .map((a, i) => (a.includes(g) ? dates[i] : ""))
              .filter(Boolean)
              .join(" · "),
          ) +
          badge(sequence.flat().filter((x) => x === g).length + " ч", 3) +
          next,
        `goClass(${g})`,
        "flat item8",
      ),
    )
    .join(
      "",
    )}</section><aside class="panel">${head8("Изменения расписания")}${editLog.map((s) => `<div class="flat item8">${label(E(s[0]), E(s[1]))}</div>`).join("") || "<small>На этой неделе изменений по математике пока нет.</small>"}</aside></div></div>`;
}
function slotForm(j) {
  let s = staffWeek[day][j];
  modal(
    subjects[s.g] + " · " + s.group,
    form8(
      `saveSlot(${j})`,
      `<small>${weekdays[day]}, ${14 + day} сентября · ${time[j]}–${time[j].slice(0, 3)}45</small>` +
        text8("Тема урока", "newTopic", s.topic, 40) +
        text8("Кабинет", "room", s.room || "Каб. " + (201 + s.g), 14),
      "Сохранить",
    ),
  );
}
function saveSlot(j) {
  const s = staffWeek[day][j],
    title = $("#newTopic").value.trim(),
    room = $("#room").value.trim();
  if (!title || !room) return warn8("Укажите тему и кабинет.");
  s.topic = title;
  s.room = room;
  const event = [
    s.group + " · " + dates[day] + " " + time[j],
    title + " · " + room,
  ];
  editLog.unshift(event);
  log8("CalendarClock", "Изменён урок · " + event[0], event[1]);
  closeModal();
  render();
  flash8("Урок обновлён");
}
function adminAccount() {
  return `<section class="panel adminAccount">${head8(people[3].name, badge("Учебная часть", 2))}${row8("Роль", "Администратор")}${row8("Демоаккаунт", "vera@orbita.example")}${row8("Учебный год", "2026 / 2027")}<p class="muted">Смена роли сохраняет данные в этой вкладке. Выход из демо или перезагрузка очистят изменения.</p>${btn(I("RefreshCw", 17) + "Сменить роль", "leave()", "softBtn")}${btn(I("LogOut", 17) + "Выйти из демо", "exitDemo()", "softBtn logout")}</section>`;
}
