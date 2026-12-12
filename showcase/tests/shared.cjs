const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ reducedMotion: "reduce" }),
      errors = [];
    p.setDefaultTimeout(2500);
    p.on("pageerror", (e) => {
      errors.push(e);
      console.error(e);
    });
    await p.goto(process.env.DEMO_URL || "http://127.0.0.1:4173/");
    const run = (f) => p.evaluate(f),
      click = (s) => p.locator(s).first().click();
    async function grant(k) {
      await run(() => {
        leave();
        signin(3);
        openAccess();
      });
      await p.evaluate((k) => accountForm(k), k);
      await click("dialog .btn");
      await p.waitForSelector("#temp9");
      const temp = await p.innerText("#temp9"),
        name = await p.innerText("#issued9");
      await click("dialog .btn");
      await run(() => leave());
      await click(".loginTabs button:last-child");
      await p.fill("#who9", name);
      await p.fill("#pass9", temp);
      await click(".portal .btn");
      await p.fill("#new9", "test-only42");
      await p.fill("#repeat9", "test-only42");
      await click("dialog .btn");
      await p.waitForSelector("body.inside");
    }
    await grant("c0");
    assert.equal(await run(() => role), 1);
    assert.equal(await p.locator(".skyline .btn").innerText(), "Об уроке");
    await grant("c1");
    assert.equal(await run(() => role), 2);
    await click(".banner8 .btn");
    await click(".exit9 .btn");
    await click(".page9 button:last-child");
    await p.fill("#say9", "Возьмите карандаши");
    await p.press("#say9", "Enter");
    await click(".hang9");
    await click("dialog .softBtn");
    await grant("s6");
    await click(".grid8 .btn");
    assert.equal(await run(() => live.room.index), 1);
    assert((await p.innerText("#messages9")).includes("Возьмите карандаши"));
    await click(".hang9");
    await grant("c2");
    await click(".grid8 .btn");
    await click(".page9 button:last-child");
    await run(() => back9());
    await run(() => {
      leave();
      signin(0);
    });
    await click(".skyline .btn");
    assert.equal(await run(() => live.room.index), 1);
    assert.equal(errors.length, 0);
    console.log("Shared rooms and roles passed");
  } finally {
    await b.close();
  }
})();
