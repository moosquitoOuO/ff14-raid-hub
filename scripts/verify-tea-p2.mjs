import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = process.env.PREVIEW_URL || "http://127.0.0.1:4173";
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const th = ["H1", "H2", "MT", "ST"];
const dps = ["D1", "D2", "D3", "D4"];
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.goto(`${base}/#/raid/tea/p2/guide`);
  await page.waitForFunction(() => document.body.innerText.includes("DPS 帶毒，TH 無毒"));
  const text = await page.evaluate(() => document.body.innerText);
  assert.match(text, /D找TH/);
  assert.match(text, /替代打法：疫苗找毒/);
  await page.goto(`${base}/#/raid/tea/p2/sim`);
  const frame = await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
  await frame.waitForFunction(() => Boolean(window.__TEA_SIM__));
  assert.equal(await frame.$eval("#pass3Select", el => el.value), "dps_to_tn");

  const sample = await frame.evaluate(() => {
    const sim = window.__TEA_SIM__;
    const stage = () => {
      sim.testHooks.jumpToStage(8);
      const { players, pass3Stationary, pass3Partners } = sim.getState();
      return { players, pass3Stationary, pass3Partners };
    };
    const pick = (selector, value) => {
      const el = document.querySelector(selector);
      el.value = value;
      el.dispatchEvent(new Event("change"));
    };
    const cases = {};
    for (const mode of ["dps_to_tn", "vaccine_to_poison"]) {
      pick("#pass3Select", mode);
      for (let attempts = 0; attempts < 50; attempts++) {
        const result = stage();
        const poison = Object.keys(result.players).filter(role => result.players[role].poison && !result.players[role].poisonExpiring);
        const side = poison.includes("MT") ? "th" : "dps";
        cases[mode + "_" + side] = result;
        if (cases[mode + "_th"] && cases[mode + "_dps"]) break;
        document.querySelector("#startBtn").click();
      }
    }
    return cases;
  });
  for (const [mode, side] of [["dps_to_tn","th"],["dps_to_tn","dps"],["vaccine_to_poison","th"],["vaccine_to_poison","dps"]]) {
    const result = sample[mode+"_"+side];
    assert.ok(result, `missing ${mode}/${side}`);
    const { players, pass3Stationary, pass3Partners } = result;
    assert.deepEqual([...pass3Stationary].sort(), mode === "dps_to_tn" || side === "th" ? th : dps);
    assert.equal(Object.keys(pass3Partners).length, 8);
    for (const [role, partner] of Object.entries(pass3Partners)) {
      assert.equal(pass3Partners[partner], role);
      assert.notEqual(Boolean(players[role].poison), Boolean(players[partner].poison));
      const [giver, receiver] = players[role].poison ? [players[role], players[partner]] : [players[partner], players[role]];
      assert.equal(giver.poison, receiver.vaccine);
    }
  }
  const pairing = await frame.evaluate(() => {
    const sim = window.__TEA_SIM__;
    document.querySelector("#roleSelect").value = "ST";
    document.querySelector("#roleSelect").dispatchEvent(new Event("change"));
    sim.testHooks.jumpToStage(9);
    sim.testHooks.setPos("ST", -0.72, 0.34);
    const { players } = sim.getState();
    const lightning = Object.keys(players).find(role => players[role].lightning);
    const waterWeak = Object.keys(players).find(role => players[role].waterVuln);
    return {
      published: sim.testHooks.hasSepThirdLightningPartner([lightning, waterWeak]),
      alternative: sim.testHooks.hasSepThirdLightningPartner([lightning, "ST"]),
    };
  });
  assert.deepEqual(pairing, { published: true, alternative: false });
  await new Promise(resolve => setTimeout(resolve, 400));
  await frame.evaluate(() => document.querySelector("#resolveBtn").click());
  assert.equal(await frame.evaluate(() => window.__TEA_SIM__.getState().stageIdx), 10);
  const simUrl = new URL(frame.url());
  async function exerciseQueue(mode, seed, testCase) {
    simUrl.searchParams.set("seed", seed);
    simUrl.searchParams.set("pass3", mode);
    simUrl.searchParams.set("role", "D3");
    await frame.goto(simUrl.href);
    await frame.waitForFunction(() => Boolean(window.__TEA_SIM__));
    const roster = await frame.evaluate((testCase) => {
      const sim = window.__TEA_SIM__;
      sim.testHooks.jumpToStage(10);
      document.querySelector("#pauseBtn").click();
      const { finalQueue, players, playerRole } = sim.getState();
      const rows = {
        alpha: [-0.19, -0.80, -0.58],
        beta: [-0.39, -0.76, -0.54],
        delta: [-0.58, -0.66, -0.44],
        gamma: [-0.76, -0.50, -0.28],
      };
      for (const { color, donor, receiver } of finalQueue) {
        const [y, left, right] = rows[color];
        sim.testHooks.setPos(donor, left, y);
        sim.testHooks.setPos(receiver, right, y);
      }
      const pair = finalQueue.find(({ donor, receiver }) => donor !== playerRole && receiver !== playerRole);
      if (testCase === "not-near") {
        sim.testHooks.setPos(pair.receiver, players[pair.receiver].x + 0.20, players[pair.receiver].y);
      } else if (testCase === "expired") {
        sim.testHooks.setPoison(pair.donor, pair.color, 1);
      } else if (testCase === "missing-partner") {
        // Practice setup must freeze identities from actual current statuses, never infer a fallback.
        const lost = finalQueue.find(({ donor }) => donor === playerRole) || pair;
        players[lost.receiver].vaccine = null;
      } else if (testCase === "all-poisons-cleared") {
        // Regression: a lone D3 on the correct vaccine row used to pass with no poison on the raid.
        for (const role of Object.keys(players)) sim.testHooks.setPoison(role, null, 0);
        const [y, , x] = rows[players.D3.vaccine];
        sim.testHooks.setPos("D3", x, y);
      } else if (testCase === "wrong-vaccine") {
        players[pair.donor].vaccine = pair.color === "alpha" ? "beta" : "alpha";
      } else if (testCase === "wrong-row") {
        sim.testHooks.setPos(pair.receiver, players[pair.receiver].x, players[pair.receiver].y - 0.12);
      }
      return finalQueue;
    }, testCase);
    assert.equal(roster.length, 4);
    assert.equal(new Set(roster.flatMap(({ donor, receiver }) => [donor, receiver])).size, 8);
    await new Promise(resolve => setTimeout(resolve, 400));
    await frame.evaluate(() => document.querySelector("#resolveBtn").click());
    return frame.evaluate(() => ({
      ...window.__TEA_SIM__.getState(),
      logs: window.__TEA_SIM__.testHooks.getLogs(),
    }));
  }

  for (const mode of ["dps_to_tn", "vaccine_to_poison"]) {
    for (const seed of [1, 123]) {
      const close = await exerciseQueue(mode, seed, "ok");
      assert.equal(close.stageIdx, 11, JSON.stringify(close.logs));
      assert.ok(Object.values(close.players).every(p => !p.vaccine && !p.poison));
    }
  }
  for (const [testCase, reason] of [
    ["not-near", "沒有貼緊"],
    ["expired", "[毒到期]"],
    ["missing-partner", "未保有同色疫苗與毒"],
    ["wrong-vaccine", "未保有同色疫苗與毒"],
    ["all-poisons-cleared", "終審閉庭失敗"],
    ["wrong-row", "終審排隊順序錯誤"],
  ]) {
    const close = await exerciseQueue("dps_to_tn", 123, testCase);
    assert.equal(close.stageIdx, 10, JSON.stringify(close.logs));
    assert.ok(close.ended && close.logs.some(entry => entry.text.includes(reason)), JSON.stringify(close.logs));
  }

  assert.deepEqual(errors, []);
  console.log("PASS portal guide, simulator default, four third-pass variants, third-lightning training pairing, and final queue close validation");
} finally {
  await browser.close();
}
