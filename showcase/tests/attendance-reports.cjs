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
    for (let width of [1440, 390, 320, 768, 920, 1024]) {
      await p.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
      await p.goto(process.env.DEMO_URL || "http://127.0.0.1:4173/");
      const run = (f) => p.evaluate(f),
        click = (s) => p.locator(s).first().click(),
        login = async (r) => {
          await run(() => leave());
          await click(`.roleChoice:nth-child(${r + 1})`);
        },
        shot = async (name) => {
          const x = await run(() => [
            document.body.scrollWidth - innerWidth,
            ...[
              ...document.querySelectorAll(
                ".panel,.controls9,.roomTop9,.console9,.tabs9,.pills8,dialog[open],.top header,.roomPanel10,.due10,.bottomNav",
              ),
            ]
              .filter(
                (el) => el.offsetWidth && el.scrollWidth > el.clientWidth + 3,
              )
              .map((el) => el.className),
          ]);
          if (x[0] || x.length > 1) console.log(width, name, "overflow", x);
          if (process.env.SCREENSHOTS && [390, 1440].includes(width))
            await p.screenshot({ path: `${name}-${width}.jpg`, quality: 92 });
        };
      await login(3);
      await shot("overview");
      await click(".summary10 .titleBtn");
      await shot("summary");
      for (let i = 1; i <= 5; i++) {
        await click(".reportTabs10 button:nth-child(" + (i + 1) + ")");
        await shot("stats" + i);
      }
      await login(2);
      await click(".banner8 .btn");
      await click(".exit9 .btn");
      await click(".tabs10 button:nth-child(3)");
      await run(() => $(".flash8")?.remove());
      await shot("roll");
      assert.equal(await run(() => students[6].att), 0);
      await click(".rollActions10 button");
      assert.equal(await run(() => students[11].att), 0);
      await click(".rollActions10 button:last-child");
      assert.equal(await run(() => students[11].att), 3);
      await p.locator(".rollItem10 select").first().selectOption("1");
      await click(".tabs10 button:last-child");
      await click(".taskForm10 .textAction");
      await shot("tasks");
      await click(".taskForm10 .btn");
      await click(".hang9");
      await shot("finish");
      await click("dialog .btn");
      assert.equal(await run(() => students[11].att), 2);
      assert.equal(await run(() => students[6].att), 1);
      await run(() => {
        leave();
        activeAccount = {
          core: false,
          r: 0,
          child: 6,
          name: students[6].name,
          account: { login: "test" },
        };
        signin(0);
      });
      await click(".classTask10");
      await p.setInputFiles("#pickFiles", {
        name: "work.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("DEMO"),
      });
      await click(".turnIn");
      assert.equal(await run(() => tasks10[0].answers.size), 1);
      await login(2);
      await run(() => navigate(2));
      await click(".lessonTasks10 button");
      await click("dialog .item8");
      await p.selectOption("#grade10", "5");
      await click("dialog .btn");
      assert.equal(await run(() => tasks10[0].answers.get(6).grade), 5);
      await login(3);
      await run(() => adminGo(5));
      assert.equal(await run(() => metricData10(1, 1).work.length), 12);
      await run(() => setReport10(3, 1));
      const d = p.waitForEvent("download");
      await click(".export10");
      await d;
      console.log(width, "passed");
    }
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
