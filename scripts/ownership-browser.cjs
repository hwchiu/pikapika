const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }),
    errors = [];
  const l = (s) => p.locator(s),
    click = (s) => l(s).first().click(),
    wait = (s) => l(s).first().waitFor(),
    btn = (name) => p.getByRole("button", { name, exact: true }).click();
  p.setDefaultTimeout(16000);
  p.on("pageerror", (e) => errors.push(e.message));
  try {
    await p.goto("http://127.0.0.1:5000");
    await wait("article");
    await p.getByRole("searchbox").fill("4521329269948");
    await click("article .add");
    await p.getByText("建立帳號").click();
    await l("input[type=email]").fill("undo" + Date.now() + "@example.org");
    await l("input[type=password]").fill("test-password-1234");
    await click("form .cta");
    await wait(".owned");
    await click(".owned");
    await wait(".undoBar button");
    assert.equal(await l("dialog[open]").count(), 0);
    await click(".heart");
    await wait(".heart.liked");
    await btn("復原");
    await wait(".owned");
    await wait(".heart.liked");
    console.log("PASS quick remove and undo preserve independent wish");
    await click(".open");
    await click(".myUnits summary");
    await click(".myUnits .entry");
    await l("input[name=location]").fill("玻璃展示櫃");
    await click(".editor .cta");
    await p
      .getByText(/玻璃展示櫃/)
      .first()
      .waitFor();
    await click(".actions .cta");
    await wait(".removeChoice");
    await btn("取消收藏並保留紀錄");
    await wait(".undoBar button");
    await btn("復原");
    await wait(".myUnits");
    if (!(await l(".myUnits").evaluate((e) => e.open)))
      await click(".myUnits summary");
    await p
      .getByText(/玻璃展示櫃/)
      .first()
      .waitFor();
    await btn("＋ 新增一隻");
    await wait(".myUnits .entry:nth-of-type(3)");
    await click(".actions .cta");
    await wait(".unitList");
    await click(".unitList button");
    await wait(".undoBar button");
    await btn("復原");
    await wait(".myUnits .entry:nth-of-type(3)");
    await click(".actions .cta");
    await btn("取消整款收藏");
    await wait(".undoBar button");
    await click(".product .dismiss");
    await btn("復原");
    await wait(".qtyMark");
    console.log(
      "PASS recorded item archive, individual and whole product recovery across dialog",
    );
    await btn("徽章");
    await p.getByRole("searchbox").fill("台北");
    await click(".add");
    await wait(".owned");
    await click(".owned");
    await wait(".undoBar button");
    await btn("復原");
    await wait(".owned");
    await click(".open");
    await btn("記錄親自到訪");
    await click(".myUnits summary");
    await btn("＋ 新增一枚");
    await p.getByText(/我的徽章 · 2 枚/).waitFor();
    await click(".actions .cta");
    await btn("移除一枚");
    await p.getByText(/我的徽章 · 1 枚/).waitFor();
    await btn("復原");
    await p.getByText(/我的徽章 · 2 枚/).waitFor();
    await p.getByText("已到訪 · 取消紀錄").waitFor();
    await click(".actions .cta");
    await btn("取消整款收藏");
    await wait(".undoBar button");
    await btn("復原");
    await p.getByText(/我的徽章 · 2 枚/).waitFor();
    await click(".product .dismiss");
    await p.reload();
    await wait(".owned");
    assert.deepEqual(errors, []);
    console.log("PASS overseas pin and visit independence");
  } catch (e) {
    console.error(e, errors, (await l("body").innerText()).slice(-420));
    process.exitCode = 1;
  } finally {
    await b.close();
  }
})();
