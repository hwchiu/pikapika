const assert = require("node:assert/strict");
module.exports = async function friends(browser, a) {
  const b = await browser.newPage({ viewport: { width: 390, height: 844 } });
  b.setDefaultTimeout(12000);
  const click = (page, t) => page.getByText(t, { exact: true }).first().click();
  async function init(page, name) {
    await page.getByPlaceholder("公開暱稱").fill(name);
    await click(page, "建立名片");
    if (name === "Alpha") await click(page, "＋ 新增好友");
    await page.locator(".pc canvas").waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await a.locator("article .heart").first().click();
  await a.locator(".heart.liked").first().waitFor();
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
  await b.locator(".pc input[type=file]").setInputFiles({
    name: "collector.png",
    mimeType: "image/png",
    buffer: Buffer.from(image, "base64"),
  });
  await click(b, "送出好友申請");
  await a.locator(".friend-dot").waitFor();
  const shut = (page) => page.locator(".hub dialog [aria-label=關閉]").click();
  const section = (page, i) =>
    page.locator(".hub .sections button").nth(i).click();
  await shut(a);
  await section(a, 1);
  await click(a, "接受");
  await click(b, "查看好友申請與回覆 ›");
  await b.getByText("對方分享 · 尚未分享").waitFor();
  await a.locator("button.member").first().click();
  await a.locator(".hub .switch").nth(2).click();
  await b.getByText("對方分享 · 圖鑑狀態").waitFor();
  await b.locator("button.member").first().click();
  await b.locator(".hub .switch").first().click();
  await click(b, "查看圖鑑");
  await b.getByPlaceholder("搜尋名稱、標籤、條碼").fill("4521329269948");
  await b.getByText("Alpha · 已擁有", { exact: true }).first().waitFor();
  await a.locator(".hub .switch").nth(2).click();
  await b.getByText("對方尚未分享。").waitFor();
  assert.equal(await b.getByText("Alpha · 已擁有").count(), 0);
  await shut(b);
  await a.locator(".hub .switch").nth(1).click();
  await b.getByText("對方分享 · 願望清單").first().waitFor();
  await section(b, 0);
  await b.locator(".tiles button").first().click();
  await click(b, "詢問代購");
  await click(b, "送出詢問");
  await shut(a);
  await section(a, 2);
  await a.locator(".hub button.member").first().click();
  await click(a, "同意代購");
  await click(b, "標記為已買到");
  await click(a, "確認收貨");
  await b
    .locator(".hub h3")
    .getByText("已收貨")
    .or(b.locator(".hub h3").filter({ hasText: "已收貨" }))
    .first()
    .waitFor();
  await shut(a);
  // A plush grant must never grant access to pins.
  await shut(b);
  for (const page of [a, b]) {
    await click(page, "徽章");
    await section(page, 1);
    await page.getByText("對方分享 · 尚未分享").first().waitFor();
  }
  await a.locator("button.member").first().click();
  await a.locator(".hub .switch").nth(1).click();
  await b.getByText("對方分享 · 願望清單").first().waitFor();
  await a.locator(".hub .switch").nth(1).click();
  await b.getByText("對方分享 · 尚未分享").first().waitFor();
  await shut(a);
  await click(a, "娃娃");
  await b.close();
  await a.locator("nav button").nth(4).click();
  console.log(
    "PASS friend QR, auth return, invitation, badge, two-way consent, share, revoke and complete bilateral purchase",
  );
};
