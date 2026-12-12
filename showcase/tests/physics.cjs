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
    await p.goto(process.env.DEMO_URL || "http://127.0.0.1:4173/");
    const run = (f) => p.evaluate(f),
      click = (s) => p.locator(s).first().click();
    await run(() => {
      signin(0);
      enterRoom(0);
      back9();
    });
    assert(
      await run(
        () =>
          !live &&
          !entry10(rooms[0], 0).online &&
          statusRoll10(rooms[0], students[0]) === 1,
      ),
    );
    await run(() => {
      leave();
      activeAccount = {
        core: false,
        r: 2,
        index: 1,
        name: "Анна Орлова",
        account: { login: "test" },
      };
      signin(2);
      enterRoom(0);
      override10(rooms[0], 0, 0);
      panel9("tasks");
      template10();
      publish10();
      back9();
      leave();
      signin(0);
      enterRoom(0);
      back9();
    });
    assert(await run(() => statusRoll10(rooms[0], students[0]) === 0));
    await click(".queue .classTask10");
    await p.setInputFiles("#pickFiles", {
      name: "work.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("DEMO"),
    });
    await click("dialog .turnIn");
    assert.equal(await run(() => count()), 3);
    await run(() => {
      leave();
      activeAccount = {
        core: false,
        r: 2,
        index: 1,
        name: "Анна Орлова",
        account: { login: "test" },
      };
      signin(2);
      openTask10(1000);
      answer10(1000, 0);
    });
    await p.selectOption("#grade10", "5");
    await click("dialog .btn");
    await run(() => {
      leave();
      signin(1);
      navigate(3);
    });
    assert.equal(await run(() => records.at(-1).s), 1);
    assert(await run(() => metricData10(-1, 1).load.every((x) => x.d % 7 < 5)));
    assert.equal(errors.length, 0);
    console.log("Physics, return after exit, diary, weekdays OK");
  } finally {
    await b.close();
  }
})();
