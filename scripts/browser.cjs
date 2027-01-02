const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
async function smoke() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    page.setDefaultTimeout(12000);
    page.on("response", (r) => {
      if (r.status() >= 400)
        console.log("HTTP", r.status(), r.url().split("?")[0]);
    });
    page.on("pageerror", (e) => console.error(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 160));
    });
    const email = "collector" + Date.now() + "@example.org";
    await page.goto("http://127.0.0.1:5000");
    await page.locator("article").first().waitFor();
    const tabs = page.locator("nav button");
    assert.equal(await page.locator("nav .tab-icon:visible").count(), 5);
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".brand img")].every((i) => i.naturalWidth),
    );
    for (const i of [1, 2, 3, 4, 0]) {
      await tabs.nth(i).click();
      assert.equal(await tabs.nth(i).getAttribute("aria-current"), "page");
      assert.equal(
        await tabs
          .nth(i)
          .locator("svg")
          .evaluate(async (svg) => {
            await Promise.all(svg.getAnimations().map((a) => a.finished));
            return getComputedStyle(svg).fill;
          }),
        "rgb(255, 220, 9)",
      );
    }
    if (process.env.UI_SHOTS) {
      await page.waitForFunction(
        () => document.querySelector("article img")?.naturalWidth,
      );
      await page.screenshot({ path: process.env.UI_SHOTS + "/home.png" });
    }
    await require("./catalog-browser.cjs")(page);
    const search = page.getByRole("searchbox");
    await search.fill("京都 和服");
    assert.equal(await page.locator("article").count(), 4);
    await page.waitForFunction(
      () => document.querySelector("article img").naturalWidth > 0,
    );
    assert.equal(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      true,
    );
    await search.fill("4521329269948");
    assert.equal(await page.locator("article").count(), 1);
    await page.locator(".add").click();
    await page.getByText("忘記密碼？").waitFor();
    await page.getByText("建立帳號").click();
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill("test-password-1234");
    await page.locator("form .cta").click();
    await page.locator(".add.owned").waitFor();
    const card = page.locator("article.collected").first();
    const corner = await card.locator(".add").boundingBox();
    const heart = await card.locator(".heart").boundingBox();
    const box = await card.boundingBox();
    assert.ok(
      Math.abs(box.y - corner.y) < 3 &&
        Math.abs(box.x + box.width - corner.x - corner.width) < 3,
    );
    assert.ok(Math.abs(box.y + box.height - heart.y - heart.height) < 10);
    await card.locator(".heart").click();
    await card.locator(".heart.liked").waitFor();
    await card.locator(".heart").click();
    await card.locator(".heart:not(.liked)").waitFor();
    await page.reload();
    await page.getByText("我的收藏", { exact: true }).click();
    await page.getByRole("button", { name: "全部收藏", exact: true }).click();
    await page.locator("article .owned").waitFor();
    assert.equal(await page.locator("article").count(), 1);
    console.log(
      "PASS phone search, images, register, resume collection and reload",
    );
    await require("./friend-browser.cjs")(browser, page);
    const dialog = page.locator("dialog.product");
    const capture = async (name) => {
      if (process.env.UI_SHOTS) {
        await page.waitForTimeout(350);
        await page.screenshot({
          path: process.env.UI_SHOTS + "/" + name + ".png",
        });
      }
    };
    await page.locator(".open").first().click();
    await dialog.getByText("我的實物紀錄", { exact: false }).waitFor();
    assert.equal(await dialog.locator(".variants button").count(), 4);
    await dialog
      .locator(".variants button")
      .filter({ hasText: "♂ 標準娃娃" })
      .click();
    await dialog.getByText("4521329269917", { exact: true }).first().waitFor();
    await capture("detail");
    await dialog.locator(".enlarge").click();
    await page.locator(".zoom .dismiss").click();
    await dialog.locator(".actions .cta").click();
    await dialog.getByText("我的實物紀錄", { exact: false }).click();
    await dialog.locator(".entry").first().click();
    await page.locator("input[name=location]").fill("展示櫃");
    await page.locator(".editor .cta").click();
    await dialog.getByText(/展示櫃/).waitFor();
    await page.setViewportSize({ width: 1366, height: 900 });
    await capture("desktop");
    await dialog.locator(".dismiss").click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByText("我的帳號", { exact: true }).click();
    const profile = page.locator("dialog.profile");
    await profile.getByText("帳號管理").click();
    await profile.getByLabel("顯示名稱").fill("Sherry");
    await profile.getByText("儲存名稱").click();
    await profile.getByText("名稱已更新").waitFor();
    await profile.getByText("返回").click();
    await profile.getByText("Sherry", { exact: true }).waitFor();
    await capture("account");
    await profile.getByText("匯入收藏狀態與願望清單").click();
    await profile.locator("input[type=file]").setInputFiles({
      name: "data.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          pikadex: 3,
          state: {
            unknown: { status: 1 },
            "9b089d52": { status: 2, like: true },
          },
        }),
      ),
    });
    await profile.getByText(/略過 1 筆未知/).waitFor();
    await profile.getByText("確認合併").click();
    await profile.getByText(/已處理 1 筆/).waitFor();
    await profile.getByText("返回").click();
    await profile.getByText("登出").click();
    await page.locator("header").getByText("登入").click();
    await capture("login");
    await page.getByText("忘記密碼？").click();
    await page.getByText("返回登入").click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill("test-password-1234");
    await page.locator(".login .cta").click();
    await page.getByText("我的帳號", { exact: true }).click();
    await profile.getByText("Sherry", { exact: true }).waitFor();
    await profile
      .locator(".numbers button")
      .first()
      .filter({ hasText: "2" })
      .waitFor();
    await capture("accountDesktop");
    await profile.locator(".dismiss").click();
    await page.setViewportSize({ width: 320, height: 568 });
    await search.fill("4521329269917");
    await page.locator(".open").first().click();
    await dialog.getByText("我的實物紀錄", { exact: false }).waitFor();
    await dialog.evaluate((d) =>
      Promise.all(d.getAnimations().map((a) => a.finished)),
    );
    await capture("compact");
    assert(
      await dialog.evaluate(
        (d) =>
          d.scrollWidth <= d.clientWidth &&
          d.querySelector(".actions").getBoundingClientRect().bottom <=
            innerHeight + 1,
      ),
    );
    await dialog.locator(".want[aria-pressed=true]").waitFor();
    await dialog.getByText("商品資料", { exact: false }).first().click();
    await dialog.locator("dl").waitFor();
    await dialog.locator(".myUnits summary").click();
    await dialog.getByText(/展示櫃/).waitFor();
    console.log(
      "PASS variant switch, zoom, item edit, profile, import, logout & reset navigation",
    );
  } finally {
    await browser.close();
  }
}
smoke().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
