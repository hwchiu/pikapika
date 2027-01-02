const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
async function test() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const errors = [];
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(7000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e);
    });
    const el = (s) => p.locator(s),
      click = async (s) => el(s).first().click(),
      shot = async (name) => {
        if (process.env.UI_SHOTS)
          await p.screenshot({
            path: process.env.UI_SHOTS + "/" + name + ".png",
          });
      };
    await p.goto(
      "http://127.0.0.1:" + (process.env.JOURNEY_PORT || 5000) + "/#trial",
    );
    await el("#jSim").waitFor();
    const expectIsland = async () => {
      await el(".place").first().waitFor();
      assert.equal(await el(".place").count(), 8);
      assert.equal(await el(".station").count(), 0);
    };
    await expectIsland();
    await shot("journey");
    for (let width of [320, 375, 390, 430, 1200]) {
      await p.setViewportSize({ width, height: 844 });
      for (let i = 0; i < 8; i++) {
        await el("#jGym").selectOption(String(i));
        const issues = await p.evaluate(() => {
          let bad = [],
            rect = (e) => e.getBoundingClientRect(),
            host = rect(document.querySelector(".jWorld")),
            buttons = Array.from(document.querySelectorAll(".station")).map(
              rect,
            );
          if (
            document.body.scrollWidth > innerWidth ||
            document.querySelector(".jRoute").scrollWidth >
              document.querySelector(".jRoute").clientWidth
          )
            bad.push("overflow");
          for (const [i, b] of buttons.entries()) {
            if (
              b.left < host.left - 1 ||
              b.right > host.right + 1 ||
              b.top < host.top ||
              b.bottom > host.bottom
            )
              bad.push("outside " + i);
            if (
              buttons
                .slice(i + 1)
                .some((a) => Math.hypot(a.x - b.x, a.y - b.y) < 40)
            )
              bad.push("overlap " + i);
          }
          return bad;
        });
        if (width === 320) await shot("zone" + i);
        if (issues.length) console.log(width, i + 1, issues);
        errors.push(...issues);
      }
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await click("[data-do=world]");
    await shot("whole");
    await p.setViewportSize({ width: 320, height: 700 });
    await shot("world320");
    await p.setViewportSize({ width: 390, height: 844 });
    assert.equal(await el(".place").count(), 8);
    await click(".place");
    await click("[data-do=zoom]");
    await click("[data-do=zoom]");
    for (const n of [4, 9, 14, 19, 159]) {
      await el("#jSim").selectOption(String(n));
      await click("[data-do=step]");
      await el("#jPop[open] .jAward").waitFor();
      assert.equal(await el(".jFive img").count(), 5);
      if (n === 19) {
        await click("#jPop [data-do^=card]");
        await el("#jStatus")
          .getByText(/1080 × 1350/)
          .waitFor();
        await click('[data-do="side:1"]');
        await el("#jNote").fill("收藏的記憶");
        for (const h of [1920, 1080, 1350]) {
          await el("#jRatio").selectOption(String(h));
          await el("#jStatus")
            .getByText("1080 × " + h)
            .waitFor();
        }
        const [download] = await Promise.all([
          p.waitForEvent("download"),
          click("[data-do=save]"),
        ]);
        assert.equal(await download.failure(), null);
      }
      if (n === 159) {
        await click("#jPop [data-do=cert]");
        await el("#jStatus")
          .getByText(/1080 × 1350/)
          .waitFor();
        await shot("certificate");
      }
      await click("[data-do=close]");
    }
    await click('[data-do="tab:1"]');
    assert.equal(await el(".jGrid canvas").count(), 4);
    await click('[data-do="tab:2"]');
    assert.equal(await el(".jBox .unwon").count(), 0);
    await click("[data-do=real]");
    await expectIsland();
    await click(".place");
    assert.equal(await el(".visited").count(), 0);
    await click("[aria-label=返回]");
    await shot("home");
    await click("article .add");
    await p.getByText("建立帳號").click();
    await el("input[type=email]").fill("trip" + Date.now() + "@example.com");
    await el("input[type=password]").fill("test-password-1234");
    await click("form .cta");
    await el("article .owned").first().waitFor();
    for (let i = 2; i <= 5; i++) {
      await click("article .add:not(.owned)");
      await el("article .owned")
        .nth(i - 1)
        .waitFor({ state: "attached" });
    }
    await el("article .owned").nth(4).click();
    await el(".undoBar button").waitFor();
    await p.waitForTimeout(8500);
    assert.equal(await el("#jPop[open]").count(), 0);
    assert.equal(await el("article .owned").count(), 4);
    await click("article .add:not(.owned)");
    await el("#jPop[open]").waitFor({ timeout: 18000 });
    assert.match(await el("#jPop").innerText(), /草原日出/);
    await click("[data-do=close]");
    await p.reload();
    await el("article .owned").nth(4).waitFor();
    await click("[aria-label=我的旅程]");
    await expectIsland();
    await click("[data-do=world]");
    await el(".visited").waitFor();
    assert.equal(await el("dialog[open]").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS mobile layouts, 8 routes, 5 milestones, postcard, certificate, account registration, collection persistence",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
