const assert = require("node:assert/strict");
module.exports = async function friends(browser, a) {
  const b = await browser.newPage({ viewport: { width: 390, height: 844 } });
  b.setDefaultTimeout(12000);
  const click = (page, t) => page.getByText(t, { exact: true }).first().click();
  async function init(page, name) {
    await page.getByPlaceholder("公開暱稱").fill(name);
    await click(page, "建立名片");
    await page.locator(".pc canvas").waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await a.locator("nav button").nth(2).click();
  await init(a, "Alpha");
  const code = (
    await a.locator(".pc canvas").getAttribute("aria-label")
  ).replace(/\D/g, "");
  assert.equal(code.length, 12);
  await b.goto("http://127.0.0.1:5000/#invite=" + code);
  await click(b, "登入或註冊");
  await click(b, "建立帳號");
  await b
    .locator("input[type=email]")
    .fill("buyer" + Date.now() + "@example.org");
  await b.locator("input[type=password]").fill("test-password-1234");
  await b.locator("form .cta").click();
  await init(b, "Beta");
  assert.equal(await b.getByLabel("好友代碼").inputValue(), code);
  const image = await a
    .locator(".pc canvas")
    .evaluate((el) => el.toDataURL().split(",")[1]);
  await b.getByLabel("好友代碼").fill("");
  await b
    .locator(".pc input[type=file]")
    .setInputFiles({
      name: "collector.png",
      mimeType: "image/png",
      buffer: Buffer.from(image, "base64"),
    });
  await click(b, "送出好友申請");
  await a.locator(".friend-dot").waitFor();
  await click(a, "接受");
  await b.getByText("對方分享 · 未分享").waitFor();
  await a.locator(".row summary").click();
  await a.locator(".row input[type=checkbox]").nth(1).click();
  await b.getByText("對方分享 · 圖鑑狀態").waitFor();
  await click(b, "查看圖鑑");
  await b.getByPlaceholder("搜尋名稱、標籤、條碼").fill("4521329269948");
  await b.getByText("Alpha · 已擁有", { exact: true }).first().waitFor();
  await a.locator(".row input[type=checkbox]").nth(1).click();
  await b.getByText("對方尚未分享。").waitFor();
  assert.equal(await b.getByText("Alpha · 已擁有").count(), 0);
  await b.close();
  await a.locator("nav button").nth(4).click();
  console.log(
    "PASS friend QR, auth return, invitation, badge, two-way consent, share and revoke",
  );
};
