import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = process.env.PREVIEW_URL?.replace(/\/$/, "");
if (!base || !process.env.CHROME_PATH) throw new Error("Set PREVIEW_URL and CHROME_PATH");
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const url = base + "/sims/uwu/p4-ultima-early/index.html?theme=light";
  const read = (selector) => page.$eval(selector, (el) => el.textContent.trim());
  const choose = (i) => page.click(`#options [data-choice="${i}"]`);
  const directions = ["北", "東", "南", "西"];
  let runs = 0;
  for (const layout of [0, 1]) {
    await page.goto(url);
    assert.equal(await page.$eval("html", (el) => el.dataset.theme), "light");
    await page.click(layout ? "#pattern" : "#start");
    for (let rotation = 0; rotation < 4; rotation++) {
      if (rotation) await page.click("#rotate");
      const f = (n) => (n + rotation) % 4;
      const quadrant = layout ? 3 : 0;
      await choose((quadrant + 2) % 4);
      assert.match(await read("#feedback"), /不是風神的斜對面/);
      await choose(quadrant);
      await choose(1);
      assert.match(await read("#feedback"), /不在已選象限/);
      const expectedPair = layout ? directions[f(0)] + "／" + directions[f(3)] : directions[f(0)] + "／" + directions[f(1)];
      assert.ok((await read('#options [data-choice="0"]')).includes(expectedPair));
      await choose(0);
      await choose(0);
      assert.match(await read("#feedback"), /找「土」/);
      await choose(layout ? 1 : 3);
      assert.match(await read("#feedback"), /沒有判另一條為危險/);
      for (let i = 0; i < 4; i++) await choose(0);
      assert.equal(await read("#step"), "完成一運");
      runs++;
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "mobile overflow");
  }
  assert.deepEqual(errors, []);
  console.log(`PASS: ${runs} Predation layout × rotation runs, invalid quadrant/cardinal rejected, mobile layout and theme`);
} finally {
  await browser.close();
}
