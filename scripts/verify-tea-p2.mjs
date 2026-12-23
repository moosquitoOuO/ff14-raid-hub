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
  await page.setViewport({width:1440,height:980});
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.goto(`${base}/#/raid/tea/p2/guide`);
  await page.waitForFunction(() => document.body.innerText.includes("DPS 帶毒，TH 無毒"));
  const text = await page.evaluate(() => document.body.innerText);
  assert.match(text, /D找TH/);
  assert.match(text, /替代打法：疫苗找毒/);
  await page.goto(`${base}/#/raid/tea/p2/sim`);
  let frame = await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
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
  const deterministic = new URL(frame.url()); deterministic.searchParams.set("seed","123");deterministic.searchParams.set("pass3","dps_to_tn");await frame.goto(deterministic.href);await frame.waitForFunction(()=>Boolean(window.__TEA_SIM__));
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
  await frame.evaluate(() => window.__TEA_SIM__.testHooks.stepForTest(15));
  assert.equal(await frame.evaluate(() => window.__TEA_SIM__.getState().stageIdx), 10, JSON.stringify(await frame.evaluate(()=>window.__TEA_SIM__.testHooks.getLogs().slice(0,5))));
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
    await frame.evaluate(() => window.__TEA_SIM__.testHooks.elapseForTest());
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

  // Real clock stepping runs the production tick, not a manual answer/check button.
  async function runChakram(seed, leaveEdge) {
    simUrl.searchParams.set("seed",seed);
    simUrl.searchParams.set("role","D3");
    await frame.goto(simUrl.href);
    await frame.waitForFunction(()=>Boolean(window.__TEA_SIM__));
    return frame.evaluate(leaveEdge=>{
      const sim=window.__TEA_SIM__;
      sim.testHooks.jumpToStage(1);
      const {chakramSlotsDeg,playerRole}=sim.getState();
      const a=chakramSlotsDeg[playerRole]*Math.PI/180;
      sim.testHooks.setPos(playerRole,.84*Math.cos(a),.84*Math.sin(a));
      sim.testHooks.stepForTest(15.2);
      if(leaveEdge) sim.testHooks.setPos(playerRole,.38*Math.cos(a),.38*Math.sin(a));
      sim.testHooks.stepForTest(6.5);
      return {stage:sim.getState().stageIdx,ended:sim.getState().ended,logs:sim.testHooks.getLogs()};
    }, leaveEdge);
  }
  for(const seed of [1,2,3,123]){
    const ok=await runChakram(seed,true);
    assert.equal(ok.stage,2,JSON.stringify(ok.logs));
    const fail=await runChakram(seed,false);
    assert.equal(fail.ended,true);
    assert.match(JSON.stringify(fail.logs),/制導落地/);
  }
  for(const role of [...th,...dps]){
    simUrl.searchParams.set("seed","123");
    simUrl.searchParams.set("role",role);
    await frame.goto(simUrl.href);
    await frame.waitForFunction(()=>Boolean(window.__TEA_SIM__));
    const result=await frame.evaluate(()=>{
      const sim=window.__TEA_SIM__;
      document.querySelector("#demoBtn").click();
      sim.startChallenge();
      sim.testHooks.stepForTest(210);
      return {title:document.querySelector("#modalTitle").textContent,logs:sim.testHooks.getLogs()};
    });
    assert.match(result.title,/通關成功/,role+JSON.stringify(result.logs.slice(0,4)));
  }
  async function freshRole(role,stage){
    simUrl.searchParams.set("seed","123");
    simUrl.searchParams.set("role",role);
    simUrl.searchParams.set("pass3","dps_to_tn");
    await frame.goto(simUrl.href);
    await frame.waitForFunction(()=>Boolean(window.__TEA_SIM__));
    await frame.evaluate(stage=>window.__TEA_SIM__.testHooks.jumpToStage(stage),stage);
  }
  async function point(x,y){
    const arena=await frame.$("#arenaSvg"); await arena.scrollIntoView(); const b=await arena.boundingBox();
    await page.mouse.click(b.x+b.width*(120+100*x)/240,b.y+b.height*(120+100*y)/240);
  }
  await freshRole("D3",0);
  await page.keyboard.down("KeyD");
  await new Promise(r=>setTimeout(r,250));
  await page.keyboard.up("KeyD");
  assert.ok((await frame.evaluate(()=>window.__TEA_SIM__.getState().players.D3.x))>.05);
  await point(-.2,-.2);
  await frame.evaluate(()=>window.__TEA_SIM__.testHooks.stepForTest(1));
  assert.ok(await frame.evaluate(()=>Math.hypot(window.__TEA_SIM__.getState().players.D3.x+.2,window.__TEA_SIM__.getState().players.D3.y+.2)<.08));
  // Real pass 3 movement, failure on wrong partner. Use a short direct route to nearest wrong stationary role.
  await freshRole("D3",8);
  const wrong=await frame.evaluate(()=>{
    const s=window.__TEA_SIM__.getState(),p=s.players.D3;
    return s.pass3Stationary.filter(r=>r!==s.pass3Partners.D3).map(r=>s.players[r]).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
  });
  await point(wrong.x,wrong.y);
  await frame.evaluate(()=>window.__TEA_SIM__.testHooks.stepForTest(2));
  const mismatch=await frame.evaluate(()=>({ended:window.__TEA_SIM__.getState().ended,logs:window.__TEA_SIM__.testHooks.getLogs()}));
  assert.equal(mismatch.ended,true,JSON.stringify(mismatch.logs));
  assert.match(JSON.stringify(mismatch.logs),/毒色錯誤|異色毒/);
  // No movement to water role: leaving the healer/DPS missing results in failed actual count.
  await freshRole("H1",3);
  await frame.evaluate(()=>window.__TEA_SIM__.testHooks.setPos("H1",0,-.9));
  await point(0,-.9);
  await frame.evaluate(()=>window.__TEA_SIM__.testHooks.stepForTest(6.3));
  assert.ok(await frame.evaluate(()=>window.__TEA_SIM__.getState().ended && window.__TEA_SIM__.testHooks.getLogs().some(x=>/分攤/.test(x.text))));
  // ST stepping on a landmine without the action is fatal, not recoverable by late mitigation.
  await freshRole("ST",5);
  const mine=await frame.evaluate(()=>window.__TEA_SIM__.getState().mines[0]);
  await point(mine.x,mine.y);
  await frame.evaluate(()=>window.__TEA_SIM__.testHooks.stepForTest(2));
  assert.ok(await frame.evaluate(()=>window.__TEA_SIM__.getState().ended && window.__TEA_SIM__.testHooks.getLogs().some(x=>/未開減傷|即死區/.test(x.text))));
  // Boundary continuity: any valid non-canonical return location must remain unchanged after stage change.
  await freshRole("D3",1);
  const continuity=await frame.evaluate(()=>{
    const sim=window.__TEA_SIM__,s=sim.getState(),a=s.chakramSlotsDeg.D3*Math.PI/180;
    sim.testHooks.setPos("D3",.84*Math.cos(a),.84*Math.sin(a));sim.testHooks.stepForTest(15.2);
    const q={x:.46*Math.cos(a),y:.46*Math.sin(a)};
    sim.testHooks.setPos("D3",q.x,q.y);
    sim.testHooks.stepForTest(6.1);
    const n=sim.getState();
    return {stage:n.stageIdx,d:Math.hypot(n.players.D3.x-q.x,n.players.D3.y-q.y)};
  });
  assert.equal(continuity.stage,2);assert.ok(continuity.d<.04);
  // Unlike poison hit must be recognized immediately at stages outside third pass.
  await freshRole("D3",3);
  await frame.evaluate(()=>{const sim=window.__TEA_SIM__;sim.testHooks.setPoison("D3","alpha",30);sim.testHooks.setPoison("H1","beta",30);sim.testHooks.setPos("D3",0,0);sim.testHooks.setPos("H1",0,0);sim.testHooks.stepForTest(.05);});
  assert.ok(await frame.evaluate(()=>window.__TEA_SIM__.getState().ended&&window.__TEA_SIM__.testHooks.getLogs().some(l=>l.text.includes("異色毒"))));
  // Crossing a tornado must fail before the end of the mechanic.
  await freshRole("MT",4);
  const wt=await frame.evaluate(()=>window.__TEA_SIM__.getState().waterTornadoes[0]);
  await frame.evaluate(()=>{const sim=window.__TEA_SIM__;for(const r of Object.keys(sim.getState().players))sim.testHooks.setPoison(r,null,0);});
  await point(wt.x,wt.y);
  await frame.evaluate(()=>window.__TEA_SIM__.testHooks.stepForTest(2));
  assert.ok(await frame.evaluate(()=>window.__TEA_SIM__.getState().ended&&window.__TEA_SIM__.testHooks.getLogs().some(l=>l.text.includes("踩進水龍捲"))));
  await freshRole("H1",12);
  await point(0,0);
  await frame.evaluate(()=>window.__TEA_SIM__.testHooks.stepForTest(3));
  assert.ok(await frame.evaluate(()=>window.__TEA_SIM__.getState().ended&&window.__TEA_SIM__.testHooks.getLogs().some(l=>l.text.includes("末世宣言扇形命中"))));
  await freshRole("D3",10);
  await frame.evaluate(()=>window.__TEA_SIM__.testHooks.setPos("D3",.45,-.45));
  // Stay away from the ice until the independent wind snapshot; entering row afterwards may not rescue failure.
  await point(.45,-.45);
  await frame.evaluate(()=>window.__TEA_SIM__.testHooks.stepForTest(18.4));
  assert.ok(await frame.evaluate(()=>window.__TEA_SIM__.getState().ended&&window.__TEA_SIM__.testHooks.getLogs().some(l=>l.text.includes("螺旋槳強風"))));
  // Touch viewport: actual arena, action dock, party list do not overlap; pause clickable in either theme.
  for(const width of [320,390]) for(const theme of ["dark","light"]){
    await page.setViewport({width,height:844,isMobile:true,hasTouch:true});
    await page.goto(`${base}/#/raid/tea/p2/sim`);
    frame=await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
    simUrl.searchParams.set("theme",theme);
    await freshRole("ST",5);
    const bounds=await frame.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect(),a=rect("#arenaSvg"),d=rect(".tea-touch"),p=rect(".left-panel");
      return {overflow:document.documentElement.scrollWidth-innerWidth,width:a.width,arenaBottom:a.bottom,dockTop:d.top,dockBottom:d.bottom,partyTop:p.top};
    });
    assert.ok(bounds.overflow<=2 && bounds.width>=230 && bounds.dockTop>=bounds.arenaBottom && bounds.partyTop>=bounds.dockBottom,JSON.stringify(bounds));
    await frame.waitForSelector("#tea-pause");await frame.waitForFunction(()=>!document.querySelector("#tea-pause").disabled&&!window.__TEA_SIM__.getState().waitingStart);await (await frame.$("#tea-pause")).scrollIntoView();
    await frame.click("#tea-pause");
    await frame.waitForFunction(()=>window.__TEA_SIM__.getState().paused);
  }
  assert.deepEqual(errors, []);
  console.log("PASS portal guide, simulator default, four third-pass variants, third-lightning training pairing, final queue, timed chakram, all roles, movement and hazards");
} finally {
  await browser.close();
}
