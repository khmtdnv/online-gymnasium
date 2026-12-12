const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ reducedMotion: "reduce" }),
      errors = [];
    p.setDefaultTimeout(2800);
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    for (let width of [1440, 390, 320, 768, 1024]) {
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
                ".panel,.controls9,.roomTop9,.console9,.tabs9,.pills8,dialog[open]",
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
      await login(0);
      await click(".skyline .btn");
      await shot("physics");
      await click(".controls9 button:nth-child(3)");
      await p.fill("#say9", "Видно доску");
      await p.press("#say9", "Enter");
      await click(".tabs9 button:nth-child(2)");
      await shot("participants");
      await click(".hang9");
      await login(2);
      await click(".banner8 .btn");
      await shot("math");
      await click(".exit9 .btn");
      await click(".pens9 button");
      const rect = await p.locator("#ink9").boundingBox();
      await p.mouse.move(
        rect.x + rect.width * 0.65,
        rect.y + rect.height * 0.5,
      );
      await p.mouse.down();
      await p.mouse.move(
        rect.x + rect.width * 0.7,
        rect.y + rect.height * 0.44,
        { steps: 10 },
      );
      await p.mouse.up();
      assert(await run(() => live.room.ink[0].length));
      await click(".page9 button:last-child");
      await click(".tabs9 button:nth-child(2)");
      await click(".members9 .hand9");
      await click(".hang9");
      await click("dialog .softBtn");
      await login(3);
      await click(".adminGrid .banner8 .btn");
      await shot("accounts");
      await click(".access9 .heading .btn");
      await click("dialog .btn");
      await shot("issue");
      await click("dialog .btn");
      await p.waitForSelector("#temp9");
      const temp = await p.innerText("#temp9"),
        name = await p.innerText("#issued9");
      await click("dialog .btn");
      await run(() => leave());
      await click(".loginTabs button:last-child");
      await shot("login");
      const auth = async (pass) => {
        await p.fill("#who9", name);
        await p.fill("#pass9", pass);
        await click(".portal .btn");
      };
      await auth(temp);
      await p.waitForSelector("#new9");
      await shot("first");
      await p.fill("#new9", "test-only42");
      await p.fill("#repeat9", "test-only42");
      await click("dialog .btn");
      await p.waitForSelector(".skyline");
      await run(() => leave());
      await click(".loginTabs button:last-child");
      await auth(temp);
      await p.waitForSelector("#error9:not(:empty)");
      await auth("test-only42");
      await p.waitForSelector(".skyline");
      await login(3);
      await run(() => openAccess());
      await click("#accounts9 button");
      await click("dialog .btn");
      await p.waitForSelector("#temp9");
      assert.notEqual(temp, await p.innerText("#temp9"));
      await click("dialog .btn");
      await run(() => leave());
      await click(".loginTabs button:last-child");
      await auth("test-only42");
      await p.waitForSelector("#error9:not(:empty)");
      console.log(width, "passed");
    }
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
