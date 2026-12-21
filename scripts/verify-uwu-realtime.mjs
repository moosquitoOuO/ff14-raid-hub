import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = process.env.PREVIEW_URL?.replace(/\/$/, "");
const executablePath = process.env.CHROME_PATH;
if (!base || !executablePath) throw new Error("Set PREVIEW_URL and CHROME_PATH");
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const dist = (a, b) => Math.hypot(a.player.x - b.player.x, a.player.y - b.player.y);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  const report = [];
  for (const phase of ["p2", "p3", "p4a", "p4b"]) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 980 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/#/raid/uwu/" + phase + "/sim");
    const iframe = await page.waitForSelector("iframe", { visible: true });
    const frame = await iframe.contentFrame();
    await frame.waitForFunction(() => typeof window.__UWU_RT__?.snapshot === "function");
    const get = () => frame.evaluate(() => window.__UWU_RT__.snapshot());
    const clock = (seconds) => frame.waitForFunction((min) => window.__UWU_RT__.snapshot().time >= min, { timeout: 6000 }, seconds);
    await frame.click("#start");
    await clock(0.16);
    const before = await get();
    assert.equal(before.status, "running", phase);
    // Move toward centre to avoid testing a wall at an arbitrary spawn point.
    const p = before.player;
    const key = Math.abs(p.x) > Math.abs(p.y) ? (p.x > 0 ? "a" : "d") : (p.y > 0 ? "w" : "s");
    await page.keyboard.down(key);
    await clock(before.time + 0.27);
    const during = await get();
    await page.keyboard.up(key);
    assert.ok(dist(before, during) > 3, phase + " did not move on a held key");
    await clock(during.time + 0.19);
    const after = await get();
    assert.ok(dist(during, after) < 2, phase + " kept moving after release");
    assert.ok(after.time > before.time, phase + " timer did not advance without clicks");
    assert.equal(after.seed, before.seed);
    if (phase === "p2") {
      const cv = await frame.$("#arena");
      const b = await cv.boundingBox();
      const target = [b.x+b.width*(after.player.x>1?.35:.64),b.y+b.height*.5];
      await page.mouse.click(...target);
      await clock(after.time + 0.25);
      const byMouse = await get();
      assert.ok(dist(after, byMouse)>3, "TEA-style click-to-run did not continue after click");
      await page.keyboard.press("Escape");
      await clock(byMouse.time + 0.16);
      const stopped = await get();
      assert.ok(dist(byMouse, stopped)<2, "Escape did not cancel the move destination");
    }
    const buttonTexts = await frame.$$eval("button", (buttons) => buttons.filter((b) => b.getClientRects().length).map((b) => b.textContent.trim()));
    assert.ok(!buttonTexts.some((t) => /下一步|確認答案|提交答案/.test(t)), phase + " still exposes quiz stepping");
    await page.keyboard.press("r");
    const reset = await get();
    assert.equal(reset.seed, before.seed);
    assert.ok(reset.time < after.time - 0.12, phase + " R did not reset the scenario");
    assert.deepEqual(errors, []);
    report.push({ phase, displacement: Math.round(dist(before, during) * 10) / 10, retry: "same seed" });
    await page.close();
  }

  const phone = await browser.newPage();
  await phone.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await phone.goto(base + "/sims/uwu/p2-ifrit/index.html");
  await phone.waitForFunction(() => typeof window.__UWU_RT__?.snapshot === "function");
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await phone.tap("#start");
  const get = () => phone.evaluate(() => window.__UWU_RT__.snapshot());
  await phone.$eval("#arena", (el) => el.scrollIntoView({ block: "center" }));
  const box = await (await phone.$("#arena")).boundingBox();
  assert.ok(box && box.width > 250);
  const transform = (x, y) => [box.x + box.width*x, box.y + box.height*y];
  const before = await get();
  const [x, y] = transform(0.49, 0.50);
  const [toX, toY] = transform(before.player.x < 0 ? 0.78 : 0.22, 0.54);
  const cdp = await phone.target().createCDPSession();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: toX, y: toY }] });
  await pause(340);
  const after = await get();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.ok(dist(before, after) > 2, "touch drag did not move player");
  console.log(JSON.stringify({ report, touchDisplacement: Number(dist(before, after).toFixed(1)) }));
} finally {
  await browser.close();
}
