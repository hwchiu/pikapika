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
    await page.goto("http://127.0.0.1:5000");
    await page.locator("article").first().waitFor();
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
    await page.getByText("註冊帳號").click();
    await page.locator("input[type=email]").fill("smoke@example.org");
    await page.locator("input[type=password]").fill("test-password-1234");
    await page.locator("form .cta").click();
    await page.locator(".add.owned").waitFor();
    await page.reload();
    await page.getByText("我的收藏", { exact: true }).click();
    await page.locator("article .owned").waitFor();
    assert.equal(await page.locator("article").count(), 1);
    console.log(
      "PASS phone search, images, register, resume collection and reload",
    );
  } finally {
    await browser.close();
  }
}
smoke().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
