const assert = require("node:assert/strict");
module.exports = async function catalog(page) {
  const click = (s) => page.getByText(s, { exact: true }).first().click();
  const choose = (s) =>
    page.locator(".choices").getByText(s, { exact: true }).click();
  const count = () => page.locator("#discover .count").textContent();
  const initial = await count();
  await click("地區");
  await choose("日本");
  await click("類型");
  assert.equal((await page.locator("#lens .pictures img").count()) > 0, true);
  await choose("吊飾");
  await click("年份");
  await choose("2026");
  const before = await count();
  assert.notEqual(before, initial);
  assert.equal(await page.locator("#lens").count(), 0);
  await click("更多");
  await page.getByPlaceholder("搜尋主題").fill("母皮卡丘");
  assert.equal(await page.locator(".choices button").count(), 1);
  await click("完整篩選 ↗");
  await choose("帽子");
  assert.equal(await page.locator("#grid").isVisible(), false);
  await click("‹ 返回");
  assert.equal(await count(), before);
  await click("更多");
  await click("品牌");
  await page.getByPlaceholder("搜尋品牌").fill("pokemon");
  assert.ok(await page.locator(".choices button").count());
  await click("完整篩選 ↗");
  await page.locator("summary").filter({ hasText: "主題" }).click();
  await choose("帽子");
  const expected = (await page.locator("#viewList").textContent()).replace(
    "查看 ",
    "",
  );
  await page.locator("#viewList").click();
  assert.equal(await count(), expected);
  assert.ok(await page.locator("article").count());
  await page.getByLabel("移除主題帽子").click();
  assert.equal(await count(), before);
  await click("全部清除");
  assert.equal(await count(), initial);
  await click("補充型錄");
  await page.locator("a.ref").first().waitFor();
  await click("來源");
  await page.locator("#lens .choices button:enabled").first().click();
  assert.ok(await page.locator("a.ref").count());
  await click("全部");
  assert.equal(await count(), initial);
  const close = page.locator("dialog[open] .dismiss");
  await page.locator("article .open").first().click();
  const position = () =>
    close.evaluate(async (b) => {
      await Promise.all(
        b
          .closest("dialog")
          .getAnimations()
          .map((a) => a.finished),
      );
      const { right, top } = b.getBoundingClientRect();
      return [innerWidth - right, top];
    });
  const pos = await position();
  await close.click();
  await page.locator(".bar .pill").click();
  const other = await position();
  if (page.viewportSize().width <= 740) assert.deepEqual(pos, other);
  await close.click();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  console.log(
    "PASS catalog",
    page.viewportSize().width,
    initial,
    before,
    expected,
    pos,
    other,
  );
};
