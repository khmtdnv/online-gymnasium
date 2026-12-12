// Session state is separate from the maths register: 8A also has a physics lesson.
let tasks10, history10;
const newDraft10 = () => ({
  title: "",
  body: "",
  date: "2026-09-17",
  time: "18:00",
});
function resetTen() {
  tasks10 = [];
  resetReport10();
  history10 = events.map(([icon, title, detail, stamp], i) => ({
    source: i ? "backoffice" : "schedule",
    title,
    detail,
    day: 16 - i,
    stamp: i ? "12:30" : stamp,
    g: [0, 1, 2][i],
    actor: "Учебная часть",
  }));
  for (const r of rooms) {
    r.draft = newDraft10();
    r.roll = new Map();
    const ids = r.g ? [6, 7, 8, 9] : [1, 2, 3, 5];
    ids.forEach((id, j) =>
      r.roll.set(id, { minute: r.g ? 0 : [1, 0, 8, 0][j], online: true }),
    );
    if (r.g) groupList(1).forEach((u) => (u.att = 3));
  }
}
function audit10(source, title, detail, g = -1) {
  history10.unshift({
    source,
    title,
    detail,
    g,
    day: 16,
    stamp: "Сейчас",
    actor: activeAccount?.name || people[role]?.name || "Система",
  });
}
const entry10 = (r, id) => r.roll.get(id) || {},
  attendees10 = (r) => groupList(r.g).filter((u) => entry10(r, u.id).online),
  statusRoll10 = (r, u) => {
    const a = entry10(r, u.id);
    return (
      a.manual ??
      (!r.started
        ? 3
        : a.minute != null
          ? (a.late ?? a.minute > 5)
            ? 1
            : 0
          : r.ended
            ? 2
            : 3)
    );
  },
  present10 = (r, u) => statusRoll10(r, u) < 2;
function syncRoll10(r) {
  if (r.g) groupList(1).forEach((u) => (u.att = statusRoll10(r, u)));
}
function startRoll10(r) {
  syncRoll10(r);
  audit10("journal", "Урок начат", roomLabel(r), r.g);
}
function checkIn10(r, id) {
  let a = entry10(r, id);
  a.online = true;
  if (a.minute == null) {
    a.late = !!r.started && Date.now() - r.started > 300000;
    a.minute = r.started ? Math.floor((Date.now() - r.started) / 60000) : 0;
    audit10(
      "journal",
      "Вход на урок · " + roomLabel(r),
      students[id].name,
      r.g,
    );
  }
  r.roll.set(id, a);
  syncRoll10(r);
}
function override10(r, id, n) {
  const a = entry10(r, id);
  if (n === -1) delete a.manual;
  else a.manual = n;
  r.roll.set(id, a);
  syncRoll10(r);
  audit10(
    "journal",
    "Посещение · " + roomLabel(r),
    students[id].name + " · " + (attendance[n] || "Автоматически"),
    r.g,
  );
  if (live) drawRoom();
}
function bulk10(reset = false) {
  if (!live?.host) return;
  let r = live.room;
  for (const u of groupList(r.g)) {
    let a = entry10(r, u.id);
    if (reset) delete a.manual;
    else a.manual = 0;
    r.roll.set(u.id, a);
  }
  syncRoll10(r);
  audit10(
    "journal",
    reset ? "Автоотметки восстановлены" : "Все отмечены присутствующими",
    roomLabel(r),
    r.g,
  );
  drawRoom();
}
function finishRoll10(r) {
  r.ended = true;
  syncRoll10(r);
  audit10(
    "journal",
    "Урок завершён · " + roomLabel(r),
    rollCount10(r) + " присутствовали",
    r.g,
  );
}
function rollCount10(r) {
  const a = groupList(r.g);
  return a.filter((u) => present10(r, u)).length + " из " + a.length;
}
function attendanceSummary10() {
  const missed =
    Number(students[0].att === 2) +
    Number(statusRoll10(rooms[0], students[0]) === 2);
  return `<small>Посещаемость</small><b>${(period ? 11 : 60) - missed} из ${period ? 11 : 61} занятий</b><small>${missed ? `16 сентября · пропусков: ${missed}` : period ? "Без пропусков" : "1 пропуск · 9 сентября"}</small>`;
}
function finishSummary10(r) {
  const unmarked = groupList(r.g).filter(
    (u) => statusRoll10(r, u) === 3,
  ).length;
  return (
    row8("Присутствовали", rollCount10(r)) +
    row8("Выдано заданий", tasks10.filter((t) => t.g === r.g).length) +
    `<p>${unmarked ? "Не отмечены: " + unmarked + ". При завершении им будет поставлен пропуск." : "Все ученики отмечены."} ${r.draft.title || r.draft.body ? "Есть неопубликованное ДЗ. Черновик останется в этой вкладке." : ""}</p>${btn("Проверить отметки", "closeModal();panel9('roll')", "textAction")}${btn("К заданиям", "closeModal();panel9('tasks')", "textAction")}`
  );
}
function roomSidebar10(r, host, panel, group) {
  const tabs = [
    ["chat", "Чат"],
    ["people", "Люди · " + (group.length + 1)],
    ...(host ? [["roll", "Журнал"]] : []),
    ["tasks", "ДЗ"],
  ];
  return `<div class="tabs9 tabs10">${tabs.map(([k, t]) => btn(t, `panel9('${k}')`, (panel === k ? "on " : "") + (k === "tasks" && tasks10.some((t) => t.g === r.g) ? "marked10" : ""))).join("")}</div>${panel === "chat" ? chat9() : panel === "people" ? participants9() : `<div class="roomPanel10" data-p="${panel}">${panel === "roll" && host ? rollPanel10(r) : taskPanel10(r, host)}</div>`}`;
}
function rollPanel10(r) {
  const a = groupList(r.g);
  return `<div class="heading"><h2>Посещаемость</h2>${badge(rollCount10(r))}</div><small>${r.started ? "Вход после 5-й минуты — опоздание. Ручная отметка важнее автоматической." : "Участники в ожидании. Автоотметки появятся при старте урока."}</small><div class="rollActions10">${btn(I("CheckCheck", 15) + " Все были", "bulk10()", "ghost8")}${btn("Вернуть авто", "bulk10(true)", "titleBtn")}</div>${a
    .map((u) => {
      const e = entry10(r, u.id),
        n = statusRoll10(r, u),
        stamp =
          e.minute == null
            ? "Нет входа"
            : !r.started
              ? "В ожидании"
              : `${e.online ? "В комнате" : "Выход"} · вход ${String((r.g ? 11 : 10) + Math.floor(e.minute / 60)).padStart(2, "0")}:${String(e.minute % 60).padStart(2, "0")}`;
      return `<div class="rollItem10">${label(E(u.name), stamp + (e.manual != null ? " · вручную" : ""))}<select aria-label="Отметка: ${E(u.name)}" class="att8 t${[0, 1, 4, 2][n]}" onchange="override10(live.room,${u.id},+this.value)"><option value="-1" ${e.manual == null ? "selected" : ""}>${e.manual == null ? ["Был", "Опоздал", "Не был", "—"][n] : "Авто"}</option>${["Был", "Опоздал", "Не был"].map((s, i) => `<option value="${i}" ${e.manual === i ? "selected" : ""}>${s} · вручную</option>`).join("")}</select></div>`;
    })
    .join(
      "",
    )}<small class="key8">${I("CheckCircle2", 15)} Отметки сохраняются сразу</small>`;
}
const task10 = (id) => tasks10.find((t) => t.id === id),
  taskList10 = (uid, f) =>
    tasks10.filter(
      (t) =>
        t.ids.includes(uid) && (!f || Number(t.answers.has(uid)) + 1 === f),
    ),
  deadline10 = (t) =>
    t.date.slice(8) + "." + t.date.slice(5, 7) + " · " + t.time,
  status10 = (t, id) =>
    t.answers.get(id)?.grade
      ? "Оценка: " + t.answers.get(id).grade
      : t.answers.has(id)
        ? "На проверке"
        : "К сдаче",
  extraGrades10 = (u) =>
    tasks10
      .filter((t) => t.g === u.g && u.g === 1)
      .map((t) => t.answers.get(u.id)?.grade)
      .filter(Boolean);
function template10() {
  let r = live.room;
  r.draft.title = roomTopic(r);
  r.draft.body = r.g
    ? "Постройте треугольник с углами 40° и 75°. Вычислите третий угол. Подпишите вершины и приложите фото решения."
    : "Сравните Землю и Сатурн по диаметру и расстоянию от Солнца. Составьте таблицу и прикрепите фото или документ.";
  drawRoom();
}
function taskPanel10(r, host) {
  const d = r.draft;
  if (!host)
    return (
      head8("Домашнее задание") +
      (taskList10(live.id, 0)
        .filter((t) => t.g === r.g)
        .map((t) => taskLink10(t, live.id))
        .join("") || "<small>Учитель ещё не опубликовал задание.</small>")
    );
  return `${head8("Задание классу", badge(groups[r.g], 3))}<small>${roomLabel(r)} · ${groupList(r.g).length} учеников · сдача файлом</small><form class="form8 taskForm10" onsubmit="event.preventDefault();publish10()">${btnTemplate10()}<label>Название<input required maxlength="72" id="taskName10" value="${E(d.title)}" placeholder="${E(roomTopic(r))}" oninput="live.room.draft.title=this.value"></label><label>Что сделать<textarea required rows="4" maxlength="1200" placeholder="Условие и формат ответа" oninput="live.room.draft.body=this.value">${E(d.body)}</textarea></label><div class="due10"><label>Сдать до<input type="date" min="2026-09-16" max="2027-06-30" required value="${d.date}" oninput="live.room.draft.date=this.value"></label><label>Время<input required type="time" value="${d.time}" oninput="live.room.draft.time=this.value"></label></div><small class="warn8" role="alert"></small><button class="btn fill">Выдать задание ${I("SendHorizontal", 17)}</button></form><small>Черновик сохранится при смене вкладки урока.</small>${teacherTasks10(r.g)}`;
}
function btnTemplate10() {
  return `<button class="textAction" type="button" onclick="template10()">${I("ClipboardPenLine", 16)} Пример по теме урока</button>`;
}
function publish10() {
  if (!live?.host) return;
  const r = live.room,
    d = r.draft,
    title = d.title.trim(),
    body = d.body.trim();
  const fail = (s) => ($(".taskForm10 .warn8").textContent = s);
  if (!title || !body) return fail("Заполните название и условие.");
  if (d.date === "2026-09-16" && d.time <= (r.g ? "11:00" : "10:20"))
    return fail("Выберите срок после начала урока.");
  if (!groupList(r.g).length) return fail("В классе нет учеников.");
  const t = {
    ...d,
    title,
    body,
    id: 1000 + tasks10.length,
    g: r.g,
    ids: groupList(r.g).map((u) => u.id),
    answers: new Map(),
  };
  tasks10.unshift(t);
  r.messages.push([
    teacher9(r.g),
    "Новое ДЗ: " +
      title +
      ". Срок: " +
      deadline10(t) +
      ". Откройте вкладку «ДЗ».",
    "Сейчас",
  ]);
  audit10("homework", "Задание выдано · " + roomLabel(r), title, r.g);
  r.draft = newDraft10();
  drawRoom();
  $(".roomPanel10").scrollTop = 99999;
  flash8("Задание опубликовано · " + groups[r.g]);
}
function taskLink10(t, uid) {
  return btn(
    ico(t.g ? 0 : 1) +
      label(
        E(t.title),
        roomLabel(t) + " · " + deadline10(t) + " · " + status10(t, uid),
      ) +
      next,
    `openTask10(${t.id})`,
    "flat item8 classTask10",
  );
}
function taskCard10(t) {
  return btn(
    `<div class="sleeve" style="background-image:url(${sky})"></div><div class="shelfBody"><div class="row">${ico(1)}${label("Физика", teacher[1])}${next}</div><h2>${E(t.title)}</h2><p>${E(t.body.slice(0, 120))}</p><div class="split">${badge(status10(t, 0))}<small>${deadline10(t)}</small></div></div>`,
    `openTask10(${t.id})`,
    "shelfCard classTask10",
  );
}
function teacherTasks10(g) {
  let a = tasks10.filter((t) => t.g === g);
  return a.length
    ? `<section class="panel lessonTasks10">${head8("ДЗ с урока")}${a.map((t) => btn(label(E(t.title), `${groups[g]} · ${deadline10(t)} · сдали ${t.answers.size} из ${t.ids.length}`) + next, `openTask10(${t.id})`, "flat item8")).join("")}</section>`
    : "";
}
function miniTasks10(p, g) {
  return p.r === 2
    ? g === 0
      ? teacherTasks10(0)
      : ""
    : taskList10(p.child, 0)
        .map((t) => taskLink10(t, p.child))
        .join("");
}
const pupil10 = () => activeAccount?.child ?? 0,
  uploadKey10 = (id) => id * 10000 + pupil10();
function openTask10(id) {
  const t = task10(id),
    uid = pupil10();
  if (!t || role === 3 || role < 0 || (role !== 2 && !t.ids.includes(uid)))
    return;
  const a = t.answers.get(uid),
    key = uploadKey10(id);
  const text = `<small>${roomLabel(t)} · ${groups[t.g]} · ${teacher9(t.g)}</small><p class="taskText10">${E(t.body)}</p>${row8("Срок сдачи", deadline10(t))}`;
  modal(
    E(t.title),
    text +
      (role === 2
        ? `<small>Сдали ${t.answers.size} из ${t.ids.length}</small>` +
          t.ids
            .map((i) =>
              btn(
                initials(students[i]) +
                  label(E(students[i].name), status10(t, i)) +
                  next,
                `answer10(${id},${i})`,
                "flat item8",
              ),
            )
            .join("")
        : a
          ? `<div class="result8">${badge(status10(t, uid))}${fileList(a.files, false, key)}<p>${E(a.text)}</p>${a.grade ? `<small>Учитель: ${E(a.note || "Проверено")}</small>` : ""}</div>`
          : role === 1
            ? "<p>Работа ещё не сдана.</p>"
            : `<div class="upload taskUpload10">${submitPanel(key)}</div>`),
  );
  if (!role && !a) bindZone(key);
}
function submit10(key, d) {
  const t = task10(Math.floor(key / 10000)),
    id = pupil10();
  if (!t?.ids.includes(id) || key !== uploadKey10(t.id) || t.answers.has(id))
    return;
  t.answers.set(id, d);
  drafts.delete(key);
  audit10("homework", "Сдана работа · " + t.title, students[id].name, t.g);
  live ? drawRoom() : render();
  openTask10(t.id);
}
function answer10(id, i) {
  if (role !== 2) return;
  const t = task10(id),
    a = t.answers.get(i);
  if (!a) return flashInside10("Работа ещё не сдана");
  releaseFiles();
  modal(
    E(students[i].name),
    `<small>${E(t.title)}</small>` +
      viewFiles(a) +
      (a.grade
        ? `<p>Оценка: ${a.grade} · ${E(a.note)}</p>`
        : form8(
            `mark10(${id},${i})`,
            `<label>Оценка<select required id="grade10"><option value="">Выберите оценку</option>${[5, 4, 3, 2].map((n) => `<option>${n}</option>`).join("")}</select></label><label>Комментарий<textarea id="note10" maxlength="500"></textarea></label>`,
            "Поставить оценку",
          )) +
      btn("К списку", `openTask10(${id})`, "softBtn"),
  );
}
function flashInside10(s) {
  if (!$(".notice10"))
    dlg
      .querySelector(".heading")
      .insertAdjacentHTML("afterend", '<small class="notice10"></small>');
  $(".notice10").textContent = s;
  dlg.scrollTop = 0;
}
function mark10(id, i) {
  if (role !== 2) return;
  const t = task10(id),
    a = t.answers.get(i);
  if (!a || a.grade) return;
  a.grade = +$("#grade10").value;
  a.note = $("#note10").value.trim();
  if (i === 0)
    records.push({
      id: records.length,
      d: 16,
      s: 1,
      g: a.grade,
      title: E(t.title),
      note: E(a.note || "Проверено"),
      type: "Домашняя работа",
    });
  audit10("homework", "Оценка за ДЗ · " + a.grade, students[i].name, t.g);
  live ? drawRoom() : render();
  openTask10(id);
}
