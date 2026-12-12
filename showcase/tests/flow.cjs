const { chromium } = require("playwright");
const { strict: assert } = require("node:assert");
(async () => {
  let b = await chromium.launch();
  try {
    let p = await b.newPage({ reducedMotion: "reduce" });
    let errors = [];
    p.on("pageerror", (e) => {
      errors.push(e);
      console.log(e);
    });
    p.setDefaultTimeout(2300);
    const click = (s) => p.locator(s).first().click();
    for (let width of [1440, 390]) {
      await p.setViewportSize({ width, height: 844 });
      await p.goto(process.env.DEMO_URL || "http://127.0.0.1:4173/");
      await click(".roleChoice");
      for (let [n, c] of [4, 7, 5, 6, 3, 0, 0].entries()) {
        await p.evaluate((n) => dayJump(n), n);
        assert.equal(await p.locator(".dash").count(), c);
        if (c === 7 && width > 1000) {
          await click(".stripShell button:last-child.step");
          await p.waitForTimeout(600);
          assert(await p.evaluate(() => $(".classGrid").scrollLeft > 0));
        }
      }
      await click(".rest button");
      await click(".daily .heading .row:last-child button:last-child");
      await click(".toolbar .options button:first-child");
      assert.equal(await p.locator(".cell").count(), 25);
      await click(".cell.now");
      await p.keyboard.press("Escape");
      await click(".todayReset");
      await click(".calendarDay .line");
      await click("dialog .flat");
      await p.setInputFiles("#pickFiles", {
        name: "test.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("abc"),
      });
      await p.fill(".noteField textarea", "Тест");
      await click(".subjectTabs button:last-child");
      await click(".subjectTabs button");
      assert.equal(await p.locator("textarea").inputValue(), "Тест");
      await click(".turnIn");
      assert.equal(await p.locator(".reviewState").innerText(), "На проверке");
      await click(".upload .softBtn");
      await click(".turnIn");
      await click(".recent summary");
      await click(".recent .titleBtn");
      await click(".diaryHead .options button:last-child");
      assert.equal(await p.locator(".dateGrade").count(), 20);
      await click(".dateGrade");
      await click(".tools .avatar");
      await click(".profileMenu nav button:nth-child(3)");
      await click(".toggle");
      await click(".profileMenu nav button:last-child");
      await click(".toggle");
      assert(await p.evaluate(() => prefs[0].calendar));
      await click(".toggle:nth-of-type(2)");
      assert(await p.evaluate(() => prefs[0].roomy));
      await click(".accountActions button");
      await click(".roleChoice:nth-child(3)");
      await click(".reviewRow");
      assert.equal(await p.locator(".response").innerText(), "Тест");
      await click(".tools .avatar");
      await click(".logout");
      await click(".roleChoice:nth-child(2)");
      await click(".work");
      assert.equal(await p.locator("#pickFiles").count(), 0);
      console.log(width, "OK");
    }
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
