// A local projection of progress, daily workload, journal and homework events.
let report10;
const reportNames10 = [
    "Сводка",
    "Успеваемость",
    "Посещения",
    "Задания",
    "Нагрузка",
    "Аудит",
  ],
  sources10 = {
    journal: "Журнал",
    schedule: "Расписание",
    homework: "Задания",
    backoffice: "Админка",
  },
  digits10 = (n) => n.toFixed(2).replace(".", ","),
  mean10 = (a) =>
    a.length ? digits10(a.reduce((s, n) => s + n, 0) / a.length) : "—",
  pct10 = (n, t) => (t ? Math.round((100 * n) / t) + "%" : "—");
function resetReport10() {
  report10 = {
    tab: 0,
    g: -1,
    from: 1,
    source: "",
    q: "",
    subject: "",
    filter: -1,
  };
}
function setReport10(tab, g = report10.g) {
  report10 = {
    ...report10,
    tab,
    g,
    filter: -1,
    q: "",
    subject: "",
    source: "",
  };
  render();
  scrollTo(0, 0);
}
function reportClass10(g) {
  setReport10(report10.tab, g);
}
function metricData10(g, from) {
  const matched = (x) => g === -1 || x === g,
    users = students.filter((u) => matched(u.g)),
    marks = [],
    roll = [],
    work = [],
    load = [];
  for (const u of users) {
    let subject = subjects[u.g];
    u.marks.forEach((value, i) => {
      const d = [2, 7, 14, 16][i];
      if (value && d >= from) marks.push({ u, subject, value, d });
    });
    const res = outcome(u);
    if (res?.grade) marks.push({ u, subject, value: res.grade, d: 16 });
    if (u.g !== 1) roll.push({ u, subject, n: u.att, info: "Журнал" });
    work.push({
      u,
      title: assignments[u.g],
      subject,
      status: stateOf(u),
      due: "16.09 · 18:00",
      grade: res?.grade,
    });
  }
  for (const r of rooms.filter((r) => matched(r.g))) {
    for (const u of groupList(r.g)) {
      const a = entry10(r, u.id);
      roll.push({
        u,
        subject: roomLabel(r),
        n: statusRoll10(r, u),
        info:
          a.manual != null
            ? "Вручную"
            : !r.started
              ? "До начала"
              : a.minute != null
                ? "Вход · +" + a.minute + " мин"
                : "Нет входа",
      });
    }
  }
  for (const t of tasks10.filter((t) => matched(t.g)))
    for (const id of t.ids) {
      let u = students[id],
        a = t.answers.get(id),
        subject = roomLabel(t);
      if (a?.grade) marks.push({ u, subject, value: a.grade, d: 16 });
      work.push({
        u,
        title: t.title,
        subject,
        status: !a ? 2 : a.grade ? 1 : 0,
        grade: a?.grade,
        due: deadline10(t),
        g: t.g,
      });
    }
  for (let d = Math.max(1, from); d <= 16; d++) {
    const i = d % 7;
    if (i > 4) continue;
    for (let g = 0; g < groups.length; g++)
      if (matched(g)) {
        let slots = staffWeek[i].filter((s) => s.g === g);
        if (slots.length)
          load.push({ d, g, n: slots.length, minutes: slots.length * 45 });
      }
  }
  const present = roll.filter((p) => p.n < 2).length,
    known = roll.filter((p) => p.n !== 3).length,
    submitted = work.filter((p) => p.status !== 2).length,
    checked = work.filter((p) => p.status === 1).length;
  return {
    users,
    marks,
    work,
    load,
    roll,
    present,
    known,
    checked,
    submitted,
    average: mean10(marks.map((m) => m.value)),
    events: history10.filter((e) => matched(e.g) && e.day >= from),
    minutes: load.reduce((s, v) => s + v.minutes, 0),
  };
}
function metricCards10(m, mini = false) {
  return `<div class="metrics10 ${mini ? "mini10" : ""}">${[
    [
      "ChartSpline",
      "Средний балл",
      m.average,
      `Оценок: ${m.marks.length}`,
      1,
      3,
    ],
    [
      "UserCheck",
      "Посещаемость",
      pct10(m.present, m.known),
      `${m.present} из ${m.known} отметок · 16.09`,
      2,
      0,
    ],
    [
      "ClipboardList",
      "Сдано ДЗ",
      pct10(m.submitted, m.work.length),
      `${m.submitted} из ${m.work.length} работ`,
      3,
      2,
    ],
    [
      "FileClock",
      "На проверке",
      m.work.filter((w) => w.status === 0).length,
      `Оценено: ${m.checked}`,
      3,
      1,
    ],
  ]
    .map(([icon, name, num, desc, t, c], i) =>
      btn(
        `<div class="row"><span class="initial8 t${c}">${I(icon, 19)}</span>${name}${next}</div><strong>${num}</strong><small>${desc}</small>`,
        `${mini ? "adminGo(5);resetReport10();" : ""}setReport10(${t});${i === 3 ? "report10.filter=0;render()" : ""}`,
        "panel metric10",
      ),
    )
    .join("")}</div>`;
}
function reportStrip10() {
  return `<div class="summary10">${head8("Показатели школы", act("Аналитика", "adminGo(5)"))}${metricCards10(metricData10(-1, 1), true)}</div>`;
}
const reportPeriod10 = () =>
  report10.from === 1
    ? "1–16 сентября"
    : report10.from === 14
      ? "14–16 сентября"
      : "16 сентября";
function reports10() {
  const { tab, g, from } = report10,
    m = metricData10(g, from);
  return `<div class="reports10"><div class="toolbar8"><div class="pills8 reportTabs10">${reportNames10.map((n, i) => btn(n, `setReport10(${i})`, i === tab ? "on" : "")).join("")}</div>${btn(I("Download", 16) + "Скачать CSV", "export10()", "ghost8 export10")}</div><div class="toolbar8">${groupTabs(g, "reportClass10", true)}${
    tab === 2
      ? "<small>Посещения за 16 сентября 2026</small>"
      : `<label class="range10">${I("CalendarDays", 16)}<select aria-label="Период" onchange="report10.from=+this.value;setReport10(${tab})">${[
          [1, "1–16 сентября"],
          [14, "14–16 сентября"],
          [16, "Сегодня · 16 сентября"],
        ]
          .map(
            ([d, n]) =>
              `<option value="${d}" ${d === from ? "selected" : ""}>${n}</option>`,
          )
          .join("")}</select></label>`
  }</div>${tab ? detailsReport10(m) : overview10(m)}<small class="hint">Демо · 2026 · В отчёт входят оценки и задания журнала математики и живых уроков, плановая нагрузка по математике. Посещения — за 16 сентября, только по выставленным отметкам.</small></div>`;
}
function overview10(m) {
  const nums = [5, 4, 3, 2].map(
      (n) => m.marks.filter((p) => p.value === n).length,
    ),
    total = m.marks.length,
    colors = ["#cffa74", "#89ceff", "#ffbf83", "#ff889c"];
  let pct = 0;
  const segments = nums
    .map((n, i) => {
      const start = pct;
      pct += (100 * n) / (total || 1);
      return `${colors[i]} ${start}% ${pct}%`;
    })
    .join(",");
  return `${metricCards10(m)}<div class="grid8 statsGrid10"><section class="panel">${head8("Динамика оценок", act("По ученикам", "setReport10(1)"))}${chart10(m)}</section><section class="panel">${head8("Распределение оценок", badge(total + " шт.", 3))}<div class="dist10"><div class="pie10" style="background:conic-gradient(${total ? segments : "#2c2d34,#2c2d34"})"><div><strong>${pct10(nums[0] + nums[1], total)}</strong><small>4 и 5</small></div></div><div>${nums.map((n, i) => `<div class="split"><span><i style="background:${colors[i]}"></i>${5 - i}</span><b>${n}</b><small>${pct10(n, total)}</small></div>`).join("")}</div></div></section><section class="panel">${head8("Классы", act("Нагрузка", "setReport10(4)"))}<div class="compare10 muted"><span>Класс</span><span>Балл</span><span>Посещения</span><span>Сдали ДЗ</span></div>${groups
    .map((s, g) => {
      if (report10.g >= 0 && g !== report10.g) return "";
      const a = metricData10(g, report10.from);
      return btn(
        `<b>${s}</b><b>${a.average}</b>${meter10(a.present, a.known, 0)}${meter10(a.submitted, a.work.length, 2)}`,
        `setReport10(1,${g})`,
        "compare10",
      );
    })
    .join(
      "",
    )}</section><section class="panel">${head8("Требуют внимания", act("Аудит", "setReport10(5)"))}${[
    ["Clock", "Опоздания", m.roll.filter((x) => x.n === 1).length, 2, 1],
    ["User", "Пропуски", m.roll.filter((x) => x.n === 2).length, 2, 2],
    [
      "NotebookPen",
      "Ещё не сдали ДЗ",
      m.work.filter((x) => x.status === 2).length,
      3,
      2,
    ],
  ]
    .map(([k, n, c, t, f]) =>
      btn(
        I(k, 18) +
          `<span class="grow">${n}</span>` +
          badge(c, c ? 1 : 2) +
          next,
        `setReport10(${t});report10.filter=${f};render()`,
        "flat issue10",
      ),
    )
    .join("")}</section></div>`;
}
function meter10(n, t, c) {
  return `<span class="meter10">${pct10(n, t)}<i style="--pct:${(100 * n) / (t || 1)}%;--paint:${c ? "#89ceff" : "var(--lime)"}"></i></span>`;
}
function chart10(m) {
  const days = [...new Set(m.marks.map((x) => x.d))].sort((a, b) => a - b);
  if (!days.length) return '<p class="empty">Нет оценок за период</p>';
  const points = days.map((d, i) => {
    let a = m.marks.filter((x) => x.d === d);
    const y = a.reduce((s, p) => s + p.value, 0) / a.length;
    return {
      d,
      x: days.length > 1 ? 55 + (i * 490) / (days.length - 1) : 300,
      y: 150 - 55 * (y - 2),
      v: digits10(y),
      n: a.length,
    };
  });
  const path = points.map((p) => p.x + "," + p.y + 22).join(" ");
  return `<div class="line10"><svg viewBox="0 0 600 207" role="img" aria-label="Средний балл по датам"><defs><linearGradient id="shade10" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b99aff" stop-opacity=".35"/><stop offset="1" stop-color="#b99aff" stop-opacity="0"/></linearGradient></defs>${[5, 4, 3, 2].map((n, i) => `<path d="M38 ${7 + i * 55} H583" stroke="#34353f" stroke-dasharray="5 5"/><text x="3" y="${13 + i * 55}" fill="#afb1bf">${String(n).replace(".", ",")}</text>`).join("")}<polygon points="55,176 ${path} 545,176" fill="url(#shade10)"/><polyline points="${path}" fill="none" stroke="#ba9bff" stroke-width="3.5"/>${points.map((p) => `<g transform="translate(${p.x},${p.y + 22})"><circle r="6" fill="#d5bcff" stroke="#282331" stroke-width="3"/><text y="${p.y < 6 ? 25 : -13}" fill="#fafafa" text-anchor="middle" font-weight="800">${p.v}</text><text y="${198 - p.y + 22}" fill="#b1b2c2" text-anchor="middle">${p.d}.09</text></g>`).join("")}</svg></div>`;
}
function tableData10(m) {
  let h, rows;
  const { tab, filter, source, q } = report10;
  if (tab === 1) {
    h = ["Ученик", "Класс", "Предмет", "Оценок", "Средний балл"];
    const a = new Map();
    for (const { u, subject, value } of m.marks) {
      const k = u.id + ":" + subject;
      if (!a.has(k)) a.set(k, { u, subject, marks: [] });
      a.get(k).marks.push(value);
    }
    rows = Array.from(a.values(), ({ u, subject, marks }) => [
      u.name,
      groups[u.g],
      subject,
      marks.length,
      mean10(marks),
    ]);
  } else if (tab === 2) {
    h = ["Ученик", "Класс", "Урок", "Статус", "Источник"];
    rows = m.roll
      .filter((p) => filter < 0 || filter === p.n)
      .map((p) => [
        p.u.name,
        groups[p.u.g],
        p.subject,
        attendance[p.n],
        p.info,
      ]);
  } else if (tab === 3) {
    h = ["Ученик", "Класс", "Задание", "Сдать до", "Статус"];
    rows = m.work
      .filter((p) => filter < 0 || filter === p.status)
      .map((p) => [
        p.u.name,
        groups[p.g ?? p.u.g],
        p.title,
        p.due,
        p.grade
          ? "Оценка: " + p.grade
          : ["На проверке", "", "Не сдано", "Доработка"][p.status],
      ]);
  } else if (tab === 4) {
    h = ["Дата", "Класс", "Предмет", "Уроков", "Минут"];
    rows = m.load.map((p) => [
      p.d + ".09",
      groups[p.g],
      subjects[p.g],
      p.n,
      p.minutes,
    ]);
  } else {
    h = ["Дата", "Раздел", "Событие", "Объект", "Автор"];
    rows = m.events
      .filter((e) => !source || source === e.source)
      .map((e) => [
        e.day + ".09 · " + e.stamp,
        sources10[e.source],
        e.title,
        e.detail,
        e.actor,
      ]);
  }
  return {
    h,
    rows: rows.filter((r) =>
      r.join(" ").toLowerCase().includes(q.toLowerCase().trim()),
    ),
  };
}
function detailsReport10(m) {
  const { tab, filter, source } = report10;
  const opts =
    tab === 2
      ? attendance
      : tab === 3
        ? ["На проверке", "Проверены", "Не сданы", "Доработка"]
        : null;
  return `<section class="panel data10">${head8(reportNames10[tab], badge(["", m.average + " · средний балл", pct10(m.present, m.known) + " · были", m.submitted + " из " + m.work.length + " сданы", m.minutes + " мин · " + m.minutes / 45 + " ур.", "Событий: " + m.events.length][tab], 2))}${tab === 4 ? loadBars10(m) : ""}<div class="filter10"><label class="find8">${I("Search", 18)}<input value="${E(report10.q)}" placeholder="Поиск по отчёту" aria-label="Поиск по отчёту" oninput="report10.q=this.value;refreshTable10()"></label>${
    opts
      ? `<select aria-label="Статус" onchange="report10.filter=+this.value;refreshTable10()"><option value="-1">Все статусы</option>${opts.map((n, i) => `<option value="${i}" ${filter === i ? "selected" : ""}>${n}</option>`).join("")}</select>`
      : tab === 5
        ? `<select aria-label="Источник" onchange="report10.source=this.value;refreshTable10()"><option value="">Все разделы</option>${Object.entries(
            sources10,
          )
            .map(
              ([v, n]) =>
                `<option value="${v}" ${v === source ? "selected" : ""}>${n}</option>`,
            )
            .join("")}</select>`
        : ""
  }</div><div id="rows10">${table10(m)}</div></section>`;
}
function loadBars10(m) {
  const days = [...new Set(m.load.map((p) => p.d))],
    a = days.map((d) =>
      m.load.filter((p) => p.d === d).reduce((s, v) => s + v.n, 0),
    );
  return `<div class="load10">${days.map((d, i) => `<div><b>${a[i]}</b><i style="height:${(85 * a[i]) / Math.max(...a)}px"></i><small>${d}.09</small></div>`).join("")}</div>`;
}
function refreshTable10() {
  $("#rows10").innerHTML = table10(metricData10(report10.g, report10.from));
}
function table10(m) {
  const { h, rows } = tableData10(m);
  return `<small>Строк: ${rows.length}</small><table><thead><tr>${h.map((t) => `<th>${t}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v, i) => `<td data-label="${h[i]}">${E(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>${rows.length ? "" : '<p class="empty">Нет данных по выбранным условиям.</p>'}`;
}
function export10() {
  if (role !== 3) return;
  const m = metricData10(report10.g, report10.from),
    { h, rows } = report10.tab
      ? tableData10(m)
      : {
          h: [
            "Класс",
            "Период",
            "Средний балл",
            "Посещения 16.09",
            "Сдали ДЗ",
            "Минут по плану",
          ],
          rows: [
            [
              groups[report10.g] || "Все классы",
              reportPeriod10(),
              m.average,
              pct10(m.present, m.known),
              pct10(m.submitted, m.work.length),
              m.minutes,
            ],
          ],
        };
  if (!rows.length) return flash8("Нет строк для выгрузки");
  const csv = [h, ...rows]
      .map((r) =>
        r
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^([\s]*[=+@-])/gu, "'$1")
                .replaceAll('"', '""') +
              '"',
          )
          .join(";"),
      )
      .join("\r\n"),
    a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "Орбита — " + reportNames10[report10.tab] + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
