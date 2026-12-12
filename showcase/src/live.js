// A local simulation: the class state survives role switches in this tab.
let rooms,
  live = null,
  tick9;
const teacher9 = (g) => (g ? "Олег Соколов" : "Анна Орлова");
function resetRooms() {
  rooms = [0, 1].map((g) => ({
    g,
    started: g ? 0 : Date.now() - 1200000,
    ended: false,
    index: 0,
    ink: [[], [], []],
    hands: new Set([g ? 7 : 1]),
    muted: new Set(),
    messages: g
      ? [
          [
            teacher9(1),
            "Начнём с суммы углов. Приготовьте тетрадь и транспортир.",
          ],
          ["Даша Петрова", "Нужно будет построить треугольник?"],
          ["Олег Соколов", "Да, сначала разберём пример на доске."],
        ]
      : [
          ["Анна Орлова", "Какие планеты называют газовыми гигантами?"],
          ["Марк Ким", "Юпитер и Сатурн!"],
          [
            "Анна Орлова",
            "Верно. Посмотрите на кольца Сатурна. Из чего они состоят?",
          ],
          ["Лиза Волкова", "В основном изо льда?"],
        ],
  }));
}
const joinButton = (g) =>
  btn(
    (rooms[g].ended
      ? role === 2
        ? "Повторить демо"
        : "Итоги урока"
      : role === 2
        ? "Открыть комнату"
        : "Войти в урок") + I("Video", 18),
    `enterRoom(${g})`,
    "btn",
  );
function stopRoom() {
  clearInterval(tick9);
  live = null;
}
function enterRoom(g) {
  if (![0, 2].includes(role)) return;
  const id = role === 0 ? (activeAccount?.child ?? 0) : null;
  if (
    (role === 0 && students[id]?.g !== g) ||
    (role === 2 && g !== (activeAccount?.index === 1 ? 0 : 1))
  )
    return;
  let room = rooms[g];
  if (room.ended) {
    if (role !== 2)
      return modal(
        "Урок завершён",
        `<p>${g ? "Геометрия" : "Физика"} · ${groups[g]}</p><p>Длительность: ${room.duration}. Сообщений в чате: ${room.messages.length}.</p>`,
      );
    room.roll.clear();
    room.started = 0;
    syncRoll10(room);
    room.ended = false;
    room.index = 0;
    room.hands.clear();
    room.muted.clear();
  }
  if (role === 0) checkIn10(room, id);
  closeModal();
  stopRoom();
  window.onresize = null;
  live = {
    room,
    id,
    host: role === 2,
    mic: false,
    cam: false,
    panel: "chat",
    draw: false,
    color: "#d2fc6a",
    focus: false,
    draft: "",
    scroll: scrollY,
  };
  document.body.className = "room9";
  scrollTo(0, 0);
  drawRoom();
  tick9 = setInterval(() => {
    if ($("#elapsed9")) $("#elapsed9").textContent = clock9();
  }, 1000);
}
function clock9() {
  const r = live.room;
  if (!r.started) return "До начала";
  const t = Math.max(0, Math.floor((Date.now() - r.started) / 1000));
  return [Math.floor(t / 60), t % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
const roomLabel = (r) => (r.g ? "Геометрия" : "Физика"),
  roomTopic = (r) => (r.g ? staffWeek[2][2].topic : "Солнечная система");
function drawRoom() {
  const { room: r, id, host, panel, focus } = live;
  const old = $(".roomPanel10");
  if (old?.dataset.p === panel) live.listScroll = old.scrollTop;
  const group = attendees10(r);
  const student = !host && !r.started;
  $("#root").innerHTML =
    `<main class="studio9 ${focus ? "wide9" : ""}"><header class="roomTop9"><div class="row"><span class="brand">${I("Orbit", 35)}</span><div><h1>${roomLabel(r)} <span>· ${groups[r.g]}</span></h1><small>${E(roomTopic(r))} · ${r.g ? "11:00–11:45" : "10:00–10:45"}</small></div></div><div class="row"><span class="demo">ДЕМО</span>${r.started ? `<span class="onair9"><i class="dot"></i>В эфире <time id="elapsed9">${clock9()}</time></span>` : badge("Подготовка", 3)}${btn(I("X", 19), "exitRoom()", "round", "Выйти из комнаты")}</div></header><div class="meeting9"><section class="stage9"><div class="board9">${student ? `<div class="wait9"><h2>Ожидаем преподавателя</h2><p>Урок начнётся, когда преподаватель откроет эфир.</p></div>` : slide9(r)}${host ? `<canvas id="ink9" width="1440" height="810" class="${live.draw ? "inking" : ""}"></canvas>` : !student ? '<canvas id="ink9" width="1440" height="810"></canvas>' : ""}<div class="boardTop9"><span>${I("Presentation", 17)} ${host ? "Ваша доска" : "Доска преподавателя"}</span>${btn(I(focus ? "Minimize2" : "Maximize2", 17), "live.focus=!live.focus;drawRoom()", "round", focus ? "Вернуть чат" : "Развернуть доску")}</div>${!student ? slideTools(r) : ""}</div><div class="film9">${filmTile(null)}${[
      ...group,
    ]
      .sort(
        (a, b) =>
          Number(b.id === id) - Number(a.id === id) ||
          Number(r.hands.has(b.id)) - Number(r.hands.has(a.id)),
      )
      .slice(0, 4)
      .map((u) => filmTile(u))
      .join(
        "",
      )}${group.length > 4 ? btn("+" + (group.length - 4), `panel9('people')`, "rest9", "Показать всех") : ""}</div></section><aside class="side9">${roomSidebar10(r, host, panel, group)}</aside></div><div class="console9"><div class="sim9">${I("ShieldCheck", 18)}<span>Демо без передачи <br>аудио и видео</span></div><div class="controls9">${control9(live.mic ? "Mic" : "MicOff", "Микрофон", `toggle9('mic')`, live.mic)}${control9(live.cam ? "Video" : "VideoOff", "Камера", `toggle9('cam')`, live.cam)}${host ? control9("PenLine", "Рисовать", `toggle9('draw')`, live.draw) : control9("Hand", r.hands.has(id) ? "Опустить" : "Поднять руку", "hand9()", r.hands.has(id))}${control9("Users", "Участники", `panel9('people')`, panel === "people", "peopleCtl9")}${control9("MessageCircle", "Чат", `panel9('chat')`, panel === "chat", "chatCtl9")}</div><div class="exit9">${host && !r.started ? btn(I("CirclePlay", 18) + "Начать урок", "start9()", "btn") : btn(I("PhoneOff", 18) + `<span>${host ? "Завершить" : "Выйти"}</span>`, "exitRoom()", "hang9", host ? "Завершить урок" : "Выйти из урока")}</div></div></main>`;
  const chat = $("#messages9");
  const scroller = $(".roomPanel10");
  if (scroller) scroller.scrollTop = live.listScroll || 0;
  if (chat) chat.scrollTop = chat.scrollHeight;
  if ($("#ink9")) bindInk9();
}
function slide9(r) {
  const j = r.index;
  if (!r.g) {
    const titles = ["Сатурн", "Кольца Сатурна", "Спутники"],
      desc = [
        "Шестая планета от Солнца",
        "Лёд, пыль и частицы пород",
        "Титан — самый крупный спутник",
      ],
      info = [
        ["116 460 км", "средний диаметр"],
        ["9,5 а. е.", "расстояние от Солнца"],
        ["5 150 км", "диаметр Титана"],
      ];
    return `<div class="space9" style="background-image:linear-gradient(90deg,#0d0e25df,#19163255 48%,transparent 77%),url(${sky})"><div class="lecture9"><strong>ФИЗИКА &nbsp; / &nbsp; СОЛНЕЧНАЯ СИСТЕМА</strong><h2>${titles[j]}</h2><p>${desc[j]}</p><div class="measure9"><b>${info[j][0]}</b><small>${info[j][1]}</small></div></div></div>`;
  }
  return `<div class="geometry9"><div class="lecture9"><strong>ГЕОМЕТРИЯ &nbsp; / &nbsp; 8 КЛАСС</strong><h2>${["Углы<br>треугольника", "Сумма<br>углов", "Проверка"][j]}</h2><p>${["Найдите угол C", "Сложим три угла", "Подставим значения"][j]}</p><div class="formula9">${["45° + 65° + ? = 180°", "∠A + ∠B + ∠C = 180°", "∠C = 70°"][j]}</div></div><svg class="triangle9" viewBox="0 0 480 390" aria-label="Треугольник с углами 45 и 65 градусов"><path d="M50 320L296 74L411 320Z" stroke="#e9e9ff" stroke-width="4" stroke-linejoin="round" fill="#9c8bff27"/><path d="M50 320L107 263A80 80 0 0 1 130 320Z" fill="#fec3916b" stroke="#ffbe90" stroke-width="3"/><path d="M411 320L343 320A68 68 0 0 1 382 258Z" fill="#b099ff7a" stroke="#bdacff" stroke-width="3"/><path d="M296 74L328 142A75 75 0 0 1 243 127Z" fill="#d2fc6a4d" stroke="#d2fc6a" stroke-width="3"/><g fill="#f2f1ff" font-size="26" font-weight="800"><text x="23" y="355">A</text><text x="409" y="355">B</text><text x="285" y="51">C</text><text x="143" y="292" fill="#ffbb88">45°</text><text x="296" y="282" fill="#c7b5ff">65°</text><text x="${j === 2 ? 254 : 274}" y="189" fill="#d2fc6a">${j === 2 ? "70°" : "?"}</text></g></svg></div>`;
}
function slideTools(r) {
  return (
    `<div class="page9">${live.host ? arrow(0, "changeSlide9(-1)", r.index === 0) : ""}<span>${r.index + 1} / 3</span>${live.host ? arrow(1, "changeSlide9(1)", r.index === 2) : ""}</div>` +
    (live.host
      ? `<div class="pens9">${btn(I("PenLine", 18), `toggle9('draw')`, live.draw ? "on" : "", "Рисовать")}${["#d2fc6a", "#ffab89", "#ffffff"].map((c) => btn(`<i style="background:${c}"></i>`, `live.color='${c}';live.draw=true;drawRoom()`, live.draw && c === live.color ? "picked" : "", "Цвет линии " + c)).join("")}${btn(I("Undo2", 17), "undo9()", "", "Отменить линию")}${btn(I("Eraser", 17), "undo9(true)", "", "Очистить доску")}</div>`
      : "")
  );
}
function changeSlide9(v) {
  live.room.index = Math.min(2, Math.max(0, live.room.index + v));
  drawRoom();
}
function bindInk9() {
  const c = $("#ink9"),
    ctx = c.getContext("2d"),
    r = live.room,
    lines = r.ink[r.index];
  let line = null;
  const paint = (l) => {
    ctx.beginPath();
    ctx.strokeStyle = l.color;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    l.points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
  };
  lines.forEach(paint);
  if (!live.host || !live.draw) return;
  function add(e) {
    const b = c.getBoundingClientRect();
    line.points.push([
      ((e.clientX - b.left) * c.width) / b.width,
      ((e.clientY - b.top) * c.height) / b.height,
    ]);
    paint(line);
  }
  c.onpointerdown = (e) => {
    if (line) return;
    c.setPointerCapture(e.pointerId);
    line = { color: live.color, points: [] };
    lines.push(line);
    add(e);
  };
  c.onpointermove = (e) => {
    if (line && c.hasPointerCapture(e.pointerId)) add(e);
  };
  c.onlostpointercapture = () => (line = null);
}
function undo9(clear = false) {
  const r = live.room;
  if (clear) r.ink[r.index] = [];
  else r.ink[r.index].pop();
  drawRoom();
}
function start9() {
  live.room.started = Date.now();
  startRoll10(live.room);
  drawRoom();
  flash8("Урок начался · демо");
}
function control9(icon, name, fn, on, extra = "") {
  return btn(
    `<span>${I(icon, 21)}</span><small>${name}</small>`,
    fn,
    `${on ? "active9" : ""} ${extra}`,
    name,
  );
}
function toggle9(k) {
  if (k === "mic" && live.room.muted.has(live.id))
    return flash8("Микрофон выключен преподавателем");
  live[k] = !live[k];
  drawRoom();
}
function hand9() {
  const { room: r, id } = live;
  if (r.hands.has(id)) r.hands.delete(id);
  else r.hands.add(id);
  drawRoom();
}
function filmTile(u) {
  const r = live.room,
    me = (u?.id ?? null) === live.id,
    n = u?.name || teacher9(r.g),
    speaking = me ? live.mic : !u,
    raised = r.hands.has(u?.id);
  return `<div class="tile9 ${u ? "" : "lead9"} ${speaking ? "speaking9" : ""} ${me && live.cam ? "camera9" : ""}">${u ? (u.id === 0 ? avatar(0) : initials(u)) : avatar(r.g ? 2 : 1)}<span class="tileName9">${me ? "Вы" : E(n.split(" ")[0])}${!u ? " · Учитель" : ""}</span><span class="tileIcon9">${raised ? I("Hand", 16) : I(speaking ? "Mic" : "MicOff", 14)}</span>${me && live.cam ? `<span class="camicon9">${I("Video", 16)}</span>` : ""}</div>`;
}
function chat9() {
  const r = live.room;
  return `<div class="chatInfo9">${I("MessageCircle", 15)} Сообщения видны всему классу</div><div id="messages9" role="log" aria-label="Сообщения урока">${r.messages.map(([name, text, stamp], i) => `<article>${name === teacher9(r.g) ? avatar(r.g ? 2 : 1) : initials({ name, id: students.find((u) => u.name === name)?.id ?? 0 })}<div><b>${E(name)}</b><time>${stamp || "10:" + (r.g ? 15 + i : 16 + i)}</time><p>${E(text)}</p></div></article>`).join("")}</div><form class="send9" onsubmit="event.preventDefault();sendChat9()"><input id="say9" placeholder="Сообщение классу" aria-label="Сообщение классу" autocomplete="off" maxlength="350" value="${E(live.draft)}" oninput="live.draft=this.value"><button aria-label="Отправить">${I("SendHorizontal", 18)}</button></form>`;
}
function sendChat9() {
  const { draft, room: r, id } = live;
  if (!draft.trim()) return;
  r.messages.push([
    live.host ? teacher9(r.g) : students[id].name,
    draft.trim(),
    "Сейчас",
  ]);
  live.draft = "";
  drawRoom();
  $("#say9").focus({ preventScroll: true });
}
function participants9() {
  const { room: r, id, host } = live;
  return `<div class="members9"><small>Подняли руку: ${r.hands.size}</small><div class="flat item8">${avatar(r.g ? 2 : 1)}${label(teacher9(r.g), "Преподаватель")}${I("Mic", 17)}</div>${attendees10(
    r,
  )
    .sort((a, b) => Number(r.hands.has(b.id)) - Number(r.hands.has(a.id)))
    .map(
      (u) =>
        `<div class="flat item8">${initials(u)}${label(E(u.name) + (u.id === id ? " · Вы" : ""), r.hands.has(u.id) ? "Поднята рука" : "Ученик")}${r.hands.has(u.id) ? (host ? btn(I("Hand", 17), `live.room.hands.delete(${u.id});drawRoom()`, "hand9", "Опустить руку") : I("Hand", 17)) : ""}${host ? btn(I(r.muted.has(u.id) ? "MicOff" : "Mic", 17), `mute9(${u.id})`, "round", r.muted.has(u.id) ? "Разрешить микрофон" : "Запретить микрофон") : I(u.id === id && live.mic ? "Mic" : "MicOff", 17)}</div>`,
    )
    .join(
      "",
    )}${host ? btn("Выключить микрофоны всем", "muteAll9()", "softBtn") : ""}</div>`;
}
function mute9(id) {
  const m = live.room.muted;
  if (m.has(id)) m.delete(id);
  else m.add(id);
  drawRoom();
}
function muteAll9() {
  live.room.muted = new Set(groupList(live.room.g).map((u) => u.id));
  drawRoom();
}
function panel9(p) {
  live.listScroll = 0;
  live.panel = p;
  live.focus = false;
  drawRoom();
  if (innerWidth < 900) $(".side9").scrollIntoView({ block: "start" });
}
function exitRoom() {
  if (!live.host || !live.room.started) return back9();
  modal(
    "Завершить урок?",
    `${finishSummary10(live.room)}${btn("Завершить для всех", "back9(true)", "btn fill")}${btn("Только выйти", "back9()", "softBtn")}`,
  );
}
function back9(end = false) {
  $(".flash8")?.remove();
  const { room: r, scroll } = live;
  if (!live.host) entry10(r, live.id).online = false;
  if (end) {
    finishRoll10(r);
    r.duration = clock9();
    r.ended = true;
  }

  closeModal();
  stopRoom();
  render();
  scrollTo(0, scroll);
  if (end) flash8("Урок завершён · " + r.duration);
}
document.addEventListener("keydown", (e) => {
  if (live && live.focus && e.key === "Escape" && !dlg.open) {
    live.focus = false;
    drawRoom();
  }
});
resetStaff();
resetNine();
render();
