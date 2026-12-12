// Local portfolio demo. Role shortcuts are intentionally independent of issued credentials.
let accessTab = false,
  accessFilter = -1,
  accessQuery = "",
  activeAccount = null,
  accounts = [],
  contacts = [];
const types9 = ["Ученик", "Родитель", "Преподаватель"];
function resetNine() {
  accounts = [];
  contacts = [
    { r: 1, name: people[1].name, child: 0 },
    ...teachers.map((n, i) => ({
      r: 2,
      name: i ? n : people[2].name,
      subject: i ? sub[i] : "Алгебра и геометрия",
      index: i,
    })),
  ];
  activeAccount = null;
  accessTab = false;
  resetRooms();
  resetTen();
}
const entities = () =>
  [
    ...students.map((u) => ({ r: 0, name: u.name, child: u.id })),
    ...contacts,
  ].map((p, i) => {
    const k = p.r === 0 ? "s" + p.child : "c" + (i - students.length);
    const core =
      p.r === 0 ? p.child === 0 : p === contacts[0] || p === contacts[1];
    return {
      ...p,
      k,
      core,
      detail:
        p.r === 2
          ? p.subject
          : p.r === 1
            ? students[p.child].name + " · " + groups[students[p.child].g]
            : groups[students[p.child].g],
      account: accounts.find((a) => a.k === k),
    };
  });
const entity = (k) => entities().find((p) => p.k === k),
  accountLogin = (r) =>
    entities().find((p) => p.core && p.r === r)?.account?.login ||
    "Демовход по роли";
function openAccess() {
  adminGo(1);
  accessTab = true;
  accessFilter = -1;
  accessQuery = "";
  render();
}
function accessNav() {
  return `<div class="nav9">${btn(I("Users", 17) + "Люди", "adminGo(1)", !accessTab ? "on" : "")}${btn(I("KeyRound", 17) + "Доступы", "openAccess()", accessTab ? "on" : "")}</div>`;
}
function personAccess(id) {
  return btn(
    I("KeyRound", 17) +
      (entity("s" + id).account ? "Управлять доступом" : "Выдать доступ"),
    `accountForm('s${id}')`,
    "softBtn",
  );
}
function askAccount(id) {
  modal(
    "Ученик добавлен",
    `<p>${E(students[id].name)} · ${groups[students[id].g]}</p><p>Создать логин и временный пароль для входа в кабинет?</p>${personAccess(id)}${btn("Позже", "closeModal()", "softBtn")}`,
  );
}
function accessPage() {
  return `<div class="access9"><section class="panel"><div class="heading"><div><h2>Учётные записи</h2><small>Выдано доступов: ${accounts.length} из ${entities().length}</small></div>${btn(I("KeyRound", 17) + "Выдать доступ", "chooseAccess()", "btn")}</div><div class="pills8">${["Все", ...types9].map((s, i) => btn(s, `accessFilter=${i - 1};render()`, accessFilter === i - 1 ? "on" : "")).join("")}</div><label class="find8">${I("Search", 18)}<input id="query9" value="${E(accessQuery)}" placeholder="Поиск по имени или логину" aria-label="Поиск по имени или логину" oninput="accessQuery=this.value;$('#accounts9').innerHTML=accessRows()"></label><div id="accounts9">${accessRows()}</div></section><aside><section class="panel guide9"><span class="key9">${I("KeyRound", 26)}</span><h2>Первый вход</h2><p>Выберите человека из списка. Проверьте его роль и создайте логин.</p><p>Передайте временный пароль лично. Он появится один раз и будет действовать 24 часа.</p><p>При первом входе пользователь задаст свой пароль. Если забудет его, выдайте новый временный.</p></section><section class="panel">${head8("Связи и роли")}${btn(I("Users", 20) + label("Добавить родителя", "Связать с учеником") + next, "contactForm(1)", "flat item8")}${btn(I("BookOpen", 20) + label("Добавить преподавателя", "Указать предмет") + next, "contactForm(2)", "flat item8")}${btn(I("GraduationCap", 20) + label("Добавить ученика", "Выбрать класс") + next, "personForm()", "flat item8")}<small class="hint">Администраторов здесь создать нельзя. Демоаккаунты доступны по выбору роли.</small></section></aside></div>`;
}
function accessRows() {
  return (
    entities()
      .filter(
        (p) =>
          (accessFilter < 0 || accessFilter === p.r) &&
          [p.name, p.account?.login || "", p.detail]
            .join(" ")
            .toLowerCase()
            .includes(accessQuery.trim().toLowerCase()),
      )
      .sort(
        (a, b) =>
          Number(!!b.account) - Number(!!a.account) ||
          Number(b.core) - Number(a.core),
      )
      .map((p, i) => {
        const a = p.account;
        return btn(
          initials({ name: p.name, id: [0, 3, 1][p.r] }) +
            label(
              E(p.name),
              types9[p.r] +
                " · " +
                E(p.detail) +
                (a ? "<br>" + E(a.login) : ""),
            ) +
            (a
              ? badge(
                  a.temp
                    ? a.until < Date.now()
                      ? "Истёк"
                      : "Первый вход"
                    : "Активен",
                  a.temp ? 1 : 0,
                )
              : badge("Нет доступа", 2)) +
            next,
          `accountForm('${p.k}')`,
          "flat item8",
        );
      })
      .join("") || '<p class="empty">Нет совпадений</p>'
  );
}
function contactForm(r) {
  if (role !== 3 || ![1, 2].includes(r)) return;
  modal(
    r === 1 ? "Новый родитель" : "Новый преподаватель",
    form8(
      `addContact(${r})`,
      text8("Имя и фамилия", "newContact", "", 42) +
        (r === 1
          ? `<label>Ребёнок<select id="child9">${students.map((s) => `<option value="${s.id}">${E(s.name)} · ${groups[s.g]}</option>`).join("")}</select></label>`
          : text8("Предмет", "subject9", "", 38)) +
        "<small>Только вымышленные данные. Новая запись откроет базовый профиль в демо.</small>",
      "Добавить",
    ),
  );
}
function addContact(r) {
  if (role !== 3 || ![1, 2].includes(r)) return;
  const name = $("#newContact").value.trim().replace(/\s+/g, " "),
    subject = $("#subject9")?.value.trim();
  if (!name.includes(" ") || (r === 2 && !subject))
    return warn8("Заполните все поля, укажите имя и фамилию.");
  const k = "c" + contacts.length;
  contacts.push({
    r,
    name,
    child: r === 1 ? +$("#child9").value : null,
    subject,
  });
  log8("Users", "Добавлен профиль", name + " · " + types9[r]);
  accessFilter = -1;
  accessQuery = "";
  render();
  accountForm(k);
}
function chooseAccess(r = accessFilter < 0 ? 0 : accessFilter) {
  if (role !== 3) return;
  const a = entities().filter((p) => p.r === r && !p.account);
  modal(
    "Выдать доступ",
    `<div class="pills8">${types9.map((s, i) => btn(s, `chooseAccess(${i})`, i === r ? "on" : "")).join("")}</div>${a.length ? `<div class="form8"><label>Профиль<select id="select9">${a.map((p) => `<option value="${p.k}">${E(p.name)} · ${E(p.detail)}</option>`).join("")}</select></label>${btn("Продолжить " + next, `accountForm($('#select9').value)`, "btn fill")}</div>` : "<p>Все профили этой роли уже получили доступ.</p>"}${btn("Добавить профиль", r ? `contactForm(${r})` : "personForm()", "softBtn")}`,
  );
}
function accountForm(k) {
  const p = entity(k);
  if (role !== 3 || !p) return;
  const a = p.account;
  const login = p.core
    ? people[p.r].id + "@orbita.example"
    : ["student", "parent", "teacher"][p.r] +
      "." +
      (+k.slice(1) + 1) +
      "@orbita.example";
  modal(
    a ? "Управление доступом" : "Новый доступ",
    `<div class="flat item8">${initials({ name: p.name, id: 2 })}${label(E(p.name), types9[p.r] + " · " + E(p.detail))}</div>` +
      (a
        ? row8("Логин", E(a.login)) +
          row8(
            "Статус",
            a.temp
              ? a.until < Date.now()
                ? "Срок истёк"
                : "Ожидает первого входа"
              : "Активен",
          ) +
          "<p>Текущий пароль недоступен. При выдаче нового предыдущий сразу перестанет действовать.</p>" +
          btn("Сбросить пароль", `issue9('${k}')`, "btn fill")
        : form8(
            `issue9('${k}')`,
            text8("Логин", "login9", login, 60) +
              "<small>Латинские буквы и цифры, точка, дефис, @ или подчёркивание. Пароль создаётся автоматически.</small>",
            "Создать доступ",
          )),
  );
}
const random9 = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(14)),
    (x) => "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x % 56],
  ).join("");
async function hash9(value, salt) {
  const enc = new TextEncoder(),
    key = await crypto.subtle.importKey(
      "raw",
      enc.encode(value),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
  return Array.from(
    new Uint8Array(
      await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          hash: "SHA-256",
          iterations: 120000,
          salt: enc.encode(salt),
        },
        key,
        256,
      ),
    ),
  ).join(".");
}
async function issue9(k) {
  const p = entity(k);
  if (role !== 3 || !p) return;
  const old = p.account,
    login = old?.login || $("#login9").value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._@-]{2,59}$/.test(login))
    return warn8("Проверьте логин: от 3 до 60 символов.");
  if (
    accounts.some((a) => a.k !== k && a.login === login) ||
    ["admin", "vera@orbita.example"].includes(login)
  )
    return warn8("Логин занят. Выберите другой.");
  const b = $("dialog .btn");
  b.disabled = true;
  const temp = random9(),
    salt = random9(),
    hash = await hash9(temp, salt);
  if (!b.isConnected || !dlg.open || role !== 3) return;
  const a = { k, login, salt, hash, temp: true, until: Date.now() + 86400000 };
  accounts = accounts.filter((x) => x.k !== k).concat(a);
  log8(
    "KeyRound",
    old ? "Сброшен пароль" : "Выдан доступ",
    p.name + " · " + types9[p.r],
  );
  accessQuery = "";
  accessFilter = -1;
  render();
  modal(
    "Доступ готов",
    `<div class="flat item8">${initials({ name: p.name, id: 0 })}${label(E(p.name), types9[p.r] + " · " + E(p.detail))}</div><div class="slip9"><small>Логин</small><b id="issued9">${E(login)}</b><small>Временный пароль · 24 часа</small><b id="temp9">${temp}</b></div><p>Показываем пароль только сейчас. Передайте его лично. В демо данные действуют до выхода или перезагрузки вкладки.</p>${btn(I("Copy", 18) + "Скопировать данные", "copySlip(this)", "softBtn")}${btn("Готово", "clearSlip()", "btn fill")}`,
  );
}
function clearSlip() {
  closeModal();
  dlg.replaceChildren();
}
dlg.addEventListener("close", () => {
  if (!dlg.open && $("#temp9")) dlg.replaceChildren();
});
async function copySlip(b) {
  try {
    await navigator.clipboard.writeText(
      `Логин: ${$("#issued9").textContent}\nВременный пароль: ${$("#temp9").textContent}`,
    );
    b.textContent = "Скопировано";
  } catch {
    const r = document.createRange();
    r.selectNodeContents($(".slip9"));
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
    b.textContent = "Скопируйте выделенный текст";
  }
}
function accessLogin() {
  return `<form autocomplete="off" onsubmit="event.preventDefault();check9()"><label class="field">Логин<span>${I("Mail", 18)}<input required id="who9" autocomplete="off" maxlength="60" placeholder="Логин от администратора"></span></label><div class="field">Пароль<span>${I("LockKeyhole", 18)}<input required type="password" aria-label="Пароль" maxlength="100" id="pass9" autocomplete="off" placeholder="Введите пароль"><button type="button" aria-label="Показать или скрыть пароль" onclick="reveal9(this)">${I("Eye", 18)}</button></span></div><small role="alert" id="error9"></small><button class="btn fill">Войти ${I("ArrowRight", 17)}</button></form><small class="loginHelp9">Доступ выдаётся в этой вкладке: Администратор → Люди → Доступы. Можно просто выбрать роль.</small>`;
}
function reveal9(b) {
  const i = $("#pass9");
  i.type = i.type === "text" ? "password" : "text";
  b.innerHTML = I(i.type === "text" ? "EyeOff" : "Eye", 18);
}
async function check9() {
  const a = accounts.find(
      (a) => a.login === $("#who9").value.trim().toLowerCase(),
    ),
    input = $("#pass9"),
    error = $("#error9");
  if (!a || (await hash9(input.value, a.salt)) !== a.hash) {
    error.textContent = "Неверный логин или пароль.";
    return;
  }
  if (!input.isConnected || role !== -1 || !accounts.includes(a)) return;
  input.value = "";
  if (!a.temp) return enter9(a);
  if (a.until < Date.now()) {
    error.textContent = "Срок действия истёк. Попросите новый пароль.";
    return;
  }
  modal(
    "Задайте свой пароль",
    form8(
      `change9('${a.k}')`,
      '<small>Первый вход · от 8 символов. Это демо, не используйте настоящие пароли.</small><label>Новый пароль<input type="password" id="new9" autocomplete="new-password" minlength="8" maxlength="100" required></label><label>Повторите пароль<input type="password" id="repeat9" autocomplete="new-password" maxlength="100" required></label>',
      "Сохранить и войти",
    ),
  );
}
async function change9(k) {
  const a = entity(k)?.account,
    input = $("#new9"),
    v = input.value;
  if (!a?.temp || a.until < Date.now() || role !== -1) return;
  if (v.trim().length < 8 || v !== $("#repeat9").value)
    return warn8("Проверьте длину и совпадение паролей.");
  const hash = await hash9(v, a.salt);
  if (!dlg.open || !input.isConnected || !a.temp) return;
  if (hash === a.hash) return warn8("Выберите другой пароль.");
  a.hash = hash;
  a.temp = false;
  clearSlip();
  enter9(a);
}
function enter9(a) {
  activeAccount = entity(a.k);
  signin(activeAccount.r);
}
function miniHome() {
  const p = activeAccount,
    u = students[p.child],
    r = p.r,
    g = r === 2 ? (p.index === 1 ? 0 : null) : u.g;
  document.body.className = "inside";
  $("#root").innerHTML =
    `<div class="top"><div class="wrap"><header>${logo()}${btn("Сменить роль", "leave()", "ghost8")}</header></div></div><main class="wrap"><div class="intro"><h1>${E(p.name)}<span>${types9[r]}</span></h1></div><div class="grid8 directory8"><section class="panel">${head8("Мой профиль", badge("Базовое демо", 2))}${row8("Логин", E(p.account.login))}${row8(["Класс", "Ребёнок", "Предмет"][r], E(p.detail))}${r !== 2 ? row8("Классный руководитель", mentors[g]) + row8(subjects[g] + " · оценки", u.marks.filter(Boolean).join(" · ") || "Пока нет") : ""}<p class="muted">Для новых профилей доступен сокращённый кабинет. Полные примеры открываются через выбор роли.</p>${btn("Выйти из кабинета", "leave()", "softBtn")}</section><section class="panel">${head8("Сегодня")}${r !== 1 && [0, 1].includes(g) ? `<div class="lesson8" style="background-image:url(${g ? facultyArt : sky})"><h2>${g ? "Геометрия" : "Физика"}</h2><p>${groups[g]} · ${g ? "11:00" : "10:00"}</p></div>${joinButton(g)}` : "<p>Нет доступных комнат.</p>"}${miniTasks10(p, g)}${posts.length ? btn("Объявления", "openBulletin()", "softBtn") : ""}</section></div></main>`;
}
