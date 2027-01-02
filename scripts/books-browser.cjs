const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      locale: "zh-TW",
    });
    p.setDefaultTimeout(6500);
    const l = (x) => p.locator(x),
      click = (x) => p.getByRole("button", { name: x, exact: true }).click(),
      q = p.getByRole("searchbox"),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 130));
    });
    await p.goto("http://127.0.0.1:5000");
    await l("article").first().waitFor();
    for (let width of [320, 390, 768, 1280, 390]) {
      await p.setViewportSize({ width, height: 844 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (width === 390)
        assert.equal((await l(".search").boundingBox()).y, 168);
    }
    await q.fill("Pokétabi");
    await click("地區");
    await l(".choices").getByText("日本", { exact: true }).click();
    await click("下一頁");
    let prev = await l(".open").first().innerText();
    await click("徽章");
    assert.equal(await l("article").count(), 36);
    await click("明文限定");
    assert.equal(await l("article").count(), 5);
    await click("全部");
    await q.fill("廣島");
    assert.equal(await l("article").count(), 1);
    await l(".open").first().click();
    await click("2025 背卡");
    assert.equal(
      await p
        .getByRole("button", { name: "2025 背卡" })
        .getAttribute("aria-pressed"),
      "true",
    );
    if (process.env.PIN_ARCHIVE_TEST) {
      await l(".pinDetail img").evaluate((img) => img.decode());
      assert.match(await l(".pinDetail img").getAttribute("src"), /2025/);
    }
    await click("關閉");
    await q.fill("臺北 快龍");
    assert.equal(await l("article").count(), 1);
    await q.fill("東京灣");
    assert.equal(await l("article").count(), 2);
    await q.fill("東京灣 2024");
    assert.equal(await l("article").count(), 1);
    await click("娃娃");
    assert.equal(await q.inputValue(), "Pokétabi");
    assert.equal(await l(".open").first().innerText(), prev);
    await p.getByLabel("移除地區日本").click();
    await q.fill("4521329269948");
    await l(".add").click();
    await p.getByText("建立帳號").click();
    await l("input[type=email]").fill("tester" + Date.now() + "@example.org");
    await l("input[type=password]").fill("local-test-1234");
    await l("form .cta").click();
    await l(".add.owned").waitFor({ timeout: 30000 });
    await click("徽章");
    assert.equal(await q.inputValue(), "東京灣 2024");
    await q.fill("");
    await l(".add").first().click();
    await l(".add.owned").waitFor();
    await l("article .open").first().click();
    await l(".myUnits summary").click();
    await click("＋ 新增一枚");
    await p.getByText(/我的徽章 · 2 枚/).waitFor();
    await click("記錄親自到訪");
    await click("已到訪 · 取消紀錄").then(() =>
      p.getByText("記錄親自到訪").waitFor(),
    );
    await click("關閉");
    await p.reload();
    await l(".add.owned").waitFor();
    await click("我的收藏");
    await p.getByText(/收藏 1 店.*1 款.*2 枚/).waitFor();
    await click("地圖");
    await click("台北");
    await l(".bookMap article").getByText("台北").waitFor();
    await click("橫濱");
    await l(".bookMap article").getByText("橫濱").waitFor();
    await click("娃娃");
    await p.getByText(/已收藏 1 款.*共 1 隻/).waitFor();
    await l(".stage button").click();
    await p.getByText(/目前只有這一款/).waitFor();
    await click("查看這款 ›");
    await l("dialog.product").waitFor();
    await click("關閉");
    await click("完成");
    await click("我的成就");
    await l(".pickerBook button").first().click();
    await l(".pickerBook").getByText("#1").waitFor();
    await p.reload();
    await click("我的收藏");
    await click("我的成就");
    await l(".pickerBook").getByText("#1").waitFor();
    await click("圖鑑");
    await q.fill("");
    for (let i = 0; i < 3; i++) {
      await l(".add:not(.owned)").nth(i).click();
      await l(".add.owned").nth(i).waitFor({ state: "attached" });
      await l(".add:not(.owned):enabled").first().waitFor();
      if (!i) {
        await click("我的收藏");
        await l(".stage button").nth(1).click();
        await click("完成");
        await click("圖鑑");
      }
    }
    await click("我的收藏");
    const stage = l(".stage button"),
      images = () =>
        l(".stage img").evaluateAll((els) => els.map((e) => e.src));
    await stage.nth(2).waitFor();
    const initial = await images();
    for (const width of [320, 390, 768, 1280]) {
      await p.setViewportSize({ width, height: 844 });
      for (const i of [0, 1, 2]) {
        await stage.nth(i).click();
        assert.equal(await stage.nth(i).getAttribute("aria-pressed"), "true");
        assert.equal(await l("dialog[open]").count(), 0);
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
    }
    await p.setViewportSize({ width: 390, height: 844 });
    if (process.env.UI_SHOTS)
      await p.screenshot({ path: process.env.UI_SHOTS + "/cover.png" });
    await l(".coverPicker input").fill("4521329269948");
    assert.equal(await l(".coverPicker .pickerBook button").count(), 1);
    await l(".coverPicker input").fill("");
    await l(".coverPicker button").filter({ hasText: "左側 · 互換" }).click();
    await p.waitForFunction(
      (src) => document.querySelector(".stage img").src === src,
      initial[2],
    );
    assert.deepEqual(await images(), [initial[2], initial[1], initial[0]]);
    await stage.nth(1).click();
    const choice = l(
      ".coverPicker .pickerBook button:not(:has(small))",
    ).first();
    const replacement = await choice.locator("img").evaluate((e) => e.src);
    await choice.click();
    await p.waitForFunction(
      (src) => document.querySelectorAll(".stage img")[1].src === src,
      replacement,
    );
    await click("完成");
    await p.reload();
    await click("我的收藏");
    await stage.nth(2).waitFor();
    assert.deepEqual(await images(), [initial[2], replacement, initial[0]]);
    await click("編輯代表作");
    assert.equal(await stage.nth(1).getAttribute("aria-pressed"), "true");
    assert.deepEqual(errors, []);
    console.log(
      "PASS dual catalog: responsive header, independent filters, page and query, login, transaction, visits, map, cover and ranks",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
