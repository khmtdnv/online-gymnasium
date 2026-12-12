const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ reducedMotion: "reduce" }),
      errors = [];
    p.setDefaultTimeout(5500);
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    for (let width of [1440, 390]) {
      await p.setViewportSize({ width, height: 844 });
      await p.goto(process.env.DEMO_URL || "http://127.0.0.1:4173/");
      const run = (f) => p.evaluate(f),
        click = (s) => p.locator(s).first().click(),
        is = async (s, t) =>
          assert(
            (await p.locator(s).first().innerText()).includes(t),
            s + " " + t,
          ),
        login = async (r) => {
          await run(() => leave());
          await click(`.roleChoice:nth-child(${r + 1})`);
        };
      await login(3);
      await click(".banner8 .ghost8");
      await p.fill("#newName", "Оля Демидова");
      await p.selectOption("#newGroup", "1");
      await click("dialog .btn");
      await p.keyboard.press("Escape");
      await click(".todayInfo button:last-child");
      await p.fill("#postTitle", "Собрание");
      await p.fill("#postText", "17 сентября");
      await click("dialog .btn");
      await click(".adminGrid .item8");
      await p.fill("#newTopic", "Решение задач");
      await p.fill("#room", "Каб. 303");
      await click("dialog .btn");
      await run(() => adminGo(3));
      await is(".directory8", "Решение задач");
      await login(0);
      await click("#bell");
      await click(".alertItem");
      await is("dialog", "17 сентября");
      await p.keyboard.press("Escape");
      await click(".dash");
      await is("dialog", "Каб. 303");
      await p.keyboard.press("Escape");
      await click(".work");
      await p.setInputFiles("#pickFiles", {
        name: "work.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("DEMO"),
      });
      await p.fill(".noteField textarea", "Моя работа");
      await click(".turnIn");
      await login(2);
      await run(() => goTeam(1));
      await is(".register8", "Оля Демидова");
      await run(() => goTeam(0));
      await p.locator(".att8").first().selectOption("2");
      await run(() => navigate(0));
      await click(".reviewRow");
      await is("#detail8", "Моя работа");
      await p.fill("#remark8", "Уточни ответ");
      await click(".actions8 .ghost8");
      await login(0);
      await click(".work");
      await is(".result8", "Уточни ответ");
      await click(".upload .softBtn");
      await click(".turnIn");
      await login(2);
      await click(".reviewRow");
      await click(".grade8 label:last-child");
      await p.fill("#remark8", "Очень хорошо!");
      await click(".actions8 .btn");
      await login(1);
      await is(".feedback", "Очень хорошо!");
      await run(() => navigate(3));
      await is(".attendance", "59 из 61");
      await click(".subjectLine .mark:nth-child(5)");
      await is(".history", "Очень хорошо!");
      await login(3);
      await run(() => adminGo(4));
      await click(".logout");
      assert(
        await run(
          () =>
            students.length === 18 &&
            !posts.length &&
            !sent.size &&
            records.length === 20,
        ),
      );
      console.log("cross OK", width);
    }
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
