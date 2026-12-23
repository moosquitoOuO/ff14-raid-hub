import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = (process.env.PREVIEW_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1440,1100"],
});
const arena = '[data-testid="arena-canvas"]';
async function pick(frame,selector,value){await frame.waitForFunction((s,v)=>Array.from(document.querySelector(s)?.options||[]).some(o=>o.value===v),{},selector,value);await frame.select(selector,value);}

async function controlClock(page, random) {
  const setupClock = () => {
    // The UI remains unmodified: this fixture chooses a mirrored side and two equal swords.
    Math.random = () => FIXTURE_RANDOM;
    let id = 0;
    let now = null;
    const frames = new Map();
    window.requestAnimationFrame = fn => (frames.set(++id, fn), id);
    window.cancelAnimationFrame = handle => frames.delete(handle);
    window.tickTestFrames = count => {
      now ??= performance.now();
      for (let i = 0; i < count; i++) {
        now += 50;
        const work = Array.from(frames.values());
        frames.clear();
        work.forEach(fn => fn(now));
      }
    };
  };
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    if (!new URL(request.url()).pathname.endsWith("/ff14-tea-p4-simulator.html")) {
      return request.continue();
    }
    const original = await fetch(request.url());
    assert.ok(original.ok);
    const html = await original.text();
    const clock = setupClock.toString().replace("FIXTURE_RANDOM", String(random));
    await request.respond({ status: 200, contentType: "text/html", body: html.replace("<script>", () => "<script>(" + clock + ")();</script><script>") });
  });
}

function controls(page, frame) {
  async function step(count, atLeast) {
    await frame.evaluate((count) => window.tickTestFrames(count), count);
    await frame.waitForFunction((sel, min) => Number(document.querySelector(sel)?.dataset.simTime) >= min, { polling: 50, timeout: 4000 }, arena, atLeast);
  }
  async function move(x, y) {
    const element=await frame.waitForSelector(arena);await element.scrollIntoView();const box=await element.boundingBox();
    assert.ok(box);
    await page.mouse.click(box.x + (x + 320) / 640 * box.width, box.y + (y + 320) / 640 * box.height);
  }

  return { step, move };
}

async function scenario({ leaveSafePocket, motion, wrongSide = false, circle = false, hugEdge = false, offPocket = false }) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  try {
    await page.setViewport({ width: 1440, height: 1100 });
    await controlClock(page, motion ? 0.25 : 0.75);
    await page.goto(base + "/#/raid/tea/p4/sim");
    const handle = await page.waitForSelector("iframe.sim-frame");
    const frame = await handle.contentFrame();
    await frame.waitForSelector('#tea-checkpoint');
    await frame.waitForSelector('#tea-checkpoint');await pick(frame,'#tea-checkpoint','alpha');
    await pick(frame,'#tea-pattern', circle ? "bigCircle" : "share");
    await frame.waitForSelector('#tea-speed');await pick(frame,'#tea-speed','1.0');
    await frame.waitForSelector('[data-testid="btn-speed"][data-speed="1.0"]');
    await frame.click('#tea-start');

    const { step, move } = controls(page, frame);

    if (circle) await move(...(hugEdge ? [74, -236] : [68, -212]));
    else if (offPocket) await move(...(motion ? [181, 187] : [25, 219]));
    else if (motion) await move(...(wrongSide ? [68, 206] : [118, 175])); // Southeast.
    else await move(...(wrongSide ? [-85, 192] : [-42, 195])); // Southwest.
    await frame.click(`#tea-skills button[data-source='[data-testid="btn-aa"]']`);
    if (motion) {
      await step(464, 23.15);
      await frame.click(`#tea-skills button[data-source='[data-testid="btn-jump"]']`);
      await step(62, (wrongSide || hugEdge || offPocket) ? 26 : 26.1);
    } else {
      await step(526, (wrongSide || hugEdge || offPocket) ? 26 : 26.1);
    }
    if (wrongSide || hugEdge || offPocket) {
      const result = await (await frame.waitForSelector('[data-testid="result-banner"]')).evaluate(el => el.innerText);
      assert.match(result, hugEdge ? /大圈站位錯誤/ : /未進安全區右側分攤/);
      assert.deepEqual(errors, []);
      return;
    }
    const middle = await frame.$eval(arena, el => ({ phase: el.dataset.phase, outcome: el.dataset.outcome }));
    assert.equal(middle.outcome, "playing");
    assert.match(middle.phase, /第 2 次動靜劍與十字聖禮/);
    assert.match(await frame.$eval('[data-testid="event-log"]', el => el.textContent), /罪罰通過/);

    if (leaveSafePocket) await move(0, 0); // Center crosses the active laser lanes.
    if (motion) {
      await step(48, 28.65);
      await frame.click(`#tea-skills button[data-source='[data-testid="btn-jump"]']`);
      await step(17, 29);
    } else {
      await step(65, 29);
    }
    const result = await frame.waitForSelector('[data-testid="result-banner"]');
    const message = await result.evaluate(el => el.innerText);
    if (leaveSafePocket) assert.match(message, /命中十字聖禮雷射/);
    else assert.match(message, /未來觀測 α（一測）通關/);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
async function betaH1(outOfPosition) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  try {
    await page.setViewport({ width: 1440, height: 1100 });
    await controlClock(page, 0.75); // Spread cue, clone D safe.
    await page.goto(base + "/#/raid/tea/p4/sim");
    const frame = await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
    await frame.waitForSelector('#tea-checkpoint');await pick(frame,'#tea-checkpoint','beta');
    await frame.waitForSelector('#tea-role');await pick(frame,'#tea-role','H1');
    await pick(frame,'#tea-pattern', "bigLight");
    await frame.waitForSelector('#tea-speed');await pick(frame,'#tea-speed','1.0');
    await frame.waitForSelector('[data-testid="btn-speed"][data-speed="1.0"]');
    await frame.click('#tea-start');
    const { step, move } = controls(page, frame);
    await move(0, -239); // Big light at A; wait for the initial five-person stack.
    await step(566, 28.2);
    const startTheme = await frame.$eval("html", el => el.dataset.theme);
    await page.click(".theme-toggle");
    await frame.waitForFunction((initial) => document.documentElement.dataset.theme !== initial, {polling: 50, timeout: 4000}, startTheme);
    assert.equal(await frame.$eval(arena, el => el.dataset.started), "1");
    assert.equal(await frame.$eval('[data-testid="slot-H1"]', el => el.getAttribute("aria-pressed")), "true");
    await move(outOfPosition ? 211 : 0, outOfPosition ? 30 : 0);
    await step(83, 32.3);
    if (!outOfPosition) {
      await move(-230, 0); // Go to safe ring at D after spread resolves.
      await step(105, 37.3);
    }
    const result = await (await frame.waitForSelector('[data-testid="result-banner"]')).evaluate(el => el.innerText);
    assert.match(result, outOfPosition ? /H1 未回到分散中央/ : /未來觀測 β（二測）通關/);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function finalWordH1(offCenter) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  try {
    await page.setViewport({ width: 1440, height: 1100 });
    await controlClock(page, 0.75); // Stillness → motion; stack → spread.
    await page.goto(base + "/#/raid/tea/p4/sim");
    const frame = await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
    await frame.waitForSelector('#tea-role');await pick(frame,'#tea-role','H1');
    await pick(frame,'#tea-pattern', "bigLight");
    await frame.waitForSelector('#tea-speed');await pick(frame,'#tea-speed','1.0');
    await frame.waitForSelector('[data-testid="btn-speed"][data-speed="1.0"]');
    await frame.click('#tea-start');
    const { step, move } = controls(page, frame);
    await move(0, -240);
    await frame.click(`#tea-skills button[data-source='[data-testid="btn-aa"]']`);
    await step(392, 19.5);
    await frame.click(`#tea-skills button[data-source='[data-testid="btn-jump"]']`);
    await step(12, 20.1);
    await move(0, -165);
    await step(67, 23.5);
    await move(offCenter ? 215 : 0, offCenter ? 24 : 0);
    await step(77, 27);
    const result = await (await frame.waitForSelector('[data-testid="result-banner"]')).evaluate(el => el.innerText);
    assert.match(result, offCenter ? /制導分散：H1 未回到中央/ : /終審判決.*通關/);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function exatrines(pattern, from, to, bad) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  try {
    await page.setViewport({ width: 1440, height: 1100 });
    await controlClock(page, 0.75);
    await page.goto(base + "/#/raid/tea/p4/sim");
    const frame = await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
    await frame.waitForSelector('#tea-checkpoint');await pick(frame,'#tea-checkpoint','exatrines');
    await pick(frame,'#tea-pattern', pattern);
    await frame.waitForSelector('#tea-speed');await pick(frame,'#tea-speed','1.0');
    await frame.waitForSelector('[data-testid="btn-speed"][data-speed="1.0"]');
    await frame.click('#tea-start');
    const { step, move } = controls(page, frame);

    await move(...(bad === "wall" ? [240, 42] : from));
    await step(106, 5.2);
    if (bad !== "wall") {
      if (bad !== "hold") await move(...(bad === "detour" ? [0, 10] : to));
      await step(bad === "hold" ? 46 : 82, bad === "hold" ? 7.2 : bad === "detour" ? 5.4 : 9.3);
    }
    if (!bad) {
      await move(0, 0);
      await step(87, 13.6);
    }
    const outcome = await (await frame.waitForSelector('[data-testid="result-banner"]')).evaluate(el => el.innerText);
    const expected = { wall: /未站到第三波練習起點|命中第 1 波地火/, hold: /未穿進已炸過的第一波位置/, detour: /離開 3 穿 1 練習路線/ };
    assert.match(outcome, expected[bad] || /神聖大審判.*通關/);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function betaRoles(random) {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1440, height: 1100 });
    await controlClock(page, random);
    await page.goto(base + "/#/raid/tea/p4/sim");
    const frame=await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
    await frame.waitForSelector('#tea-checkpoint');await pick(frame,'#tea-checkpoint','beta');
    await frame.waitForSelector('#tea-speed');await pick(frame,'#tea-speed','1.0');
    for(const [role,start,bait] of [
      ["bigLight",[0,-240],[0,-235]],["bigDark",[240,0],[240,0]],
      ["smallLight",[115,-55],[0,-235]],["smallDarkNear",[116,-116],[0,-235]],
      ["smallDarkFar",[116,116],[0,240]],["smallDarkNone",[186,0],[-240,0]],
    ]){
      await pick(frame,'#tea-pattern',role);
      await frame.click('#tea-retry');
      const {step,move}=controls(page,frame);
      await move(...start);await step(466,23.2);
      await move(...bait);await step(101,28.2);
      await move(...(random<.5?[0,role.includes("Light")?-145:145]:[150,55]));
      await step(82,32.3);
      await move(...(random<.5?[230,0]:[-230,0]));await step(105,37.3);
      assert.equal(await frame.$eval(arena,el=>el.dataset.outcome),"clear",role+" "+random+" "+await frame.$eval('[data-testid="event-log"]',el=>el.textContent));
    }
    // Negative: deliberately reverse small dark from correct north-west side to outer east side.
    await pick(frame,'#tea-pattern',"smallDarkNear");
    await frame.click('#tea-retry');
    const {step,move}=controls(page,frame);
    await move(250,0);await step(430,19.2);
    assert.equal(await frame.$eval(arena,el=>el.dataset.outcome),"fail");
  } finally {await page.close();}
}

async function demoAndPrison() {
  const page=await browser.newPage();
  try{
    await page.setViewport({width:1440,height:1100});await controlClock(page,.75);
    await page.goto(base+"/#/raid/tea/p4/sim");
    const frame=await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
    await frame.waitForSelector('#tea-speed');await pick(frame,'#tea-speed','1.0');
    for(const [module,roles,secs] of [
      ["finalWord",["bigLight","smallLight","bigDark","smallDark"],27.2],
      ["alpha",["bigCircle","lightning","share","none"],29.2],
      ["beta",["bigLight","bigDark","smallLight","smallDarkNear","smallDarkFar","smallDarkNone"],37.5],
      ["exatrines",["A","A_mirror","B","B_mirror","C","C_mirror"],13.7],
      ["prison",["1","2","3","4","5","6","7","8"],38.8],
    ]){
      await frame.waitForSelector('#tea-checkpoint');await pick(frame,'#tea-checkpoint',''+module+'');
      for(const role of roles){
        await pick(frame,module==="prison"?'#tea-prison':'#tea-pattern',role);
        await pick(frame,'#tea-mode','demo');

        await frame.evaluate(n=>window.tickTestFrames(n),Math.ceil(secs/.035)+20);
        await frame.waitForFunction(sel=>document.querySelector(sel)?.dataset.outcome!=="playing",{timeout:4000},arena);
        assert.equal(await frame.$eval(arena,el=>el.dataset.outcome),"clear",module+" "+role+" "+await frame.$eval('[data-testid="event-log"]',el=>el.textContent));
      }
    }
  }finally{await page.close();}
}

async function twoExatrines() {
 const page=await browser.newPage();
 try {
  await page.setViewport({width:1440,height:1100});await controlClock(page,.75);
  await page.goto(base+"/#/raid/tea/p4/sim");
  const frame=await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
  await frame.waitForSelector('#tea-checkpoint');await pick(frame,'#tea-checkpoint','exatrines');
  await pick(frame,'#tea-pattern',"twoRounds");
  await frame.waitForSelector('#tea-speed');await pick(frame,'#tea-speed','1.0');
  await frame.click('#tea-start');
  const {step,move}=controls(page,frame);
  await move(104,0);await step(106,5.2);
  await move(104,104);await step(82,9.3);
  await move(0,0);await step(751,46.9); // second independently rolled B_mirror with fixture
  assert.equal(await frame.$eval(arena,el=>el.dataset.outcome),"playing");
  await move(104,0);await step(78,50.7);
  await move(104,104);await step(81,54.7);
  await move(0,0);await step(100,59.1);
  assert.equal(await frame.$eval(arena,el=>el.dataset.outcome),"clear");
  await pick(frame,'#tea-mode','demo');
  await frame.evaluate(()=>window.tickTestFrames(1250));
  await frame.waitForFunction(sel=>document.querySelector(sel)?.dataset.outcome==="clear",{timeout:4000},arena);
 } finally {await page.close();}
}
async function wrongBait(){
 const page=await browser.newPage();
 try{
  await page.setViewport({width:1440,height:1100});await controlClock(page,.75);
  await page.goto(base+"/#/raid/tea/p4/sim");
  const frame=await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
  await frame.waitForSelector('#tea-checkpoint');await pick(frame,'#tea-checkpoint','beta');await pick(frame,'#tea-pattern',"smallDarkNone");
  await frame.waitForSelector('#tea-speed');await pick(frame,'#tea-speed','1.0');await frame.click('#tea-start');
  const {step,move}=controls(page,frame);await move(186,0);await step(466,23.2);
  await move(-150,-100);await step(101,28.2);
  assert.equal(await frame.$eval(arena,el=>el.dataset.outcome),"fail");
  assert.match(await frame.$eval('[data-testid="result-banner"]',el=>el.innerText),/超級跳誘導失敗/);
 }finally{await page.close();}
}
async function alphaRng(random) {
 const page=await browser.newPage();
 try{
  await page.setViewport({width:1440,height:1100});await controlClock(page,random);
  await page.goto(base+"/#/raid/tea/p4/sim");
  const frame=await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
  await frame.waitForSelector('#tea-checkpoint');await pick(frame,'#tea-checkpoint','alpha');
  for(const slot of ["MT","ST","H1","H2","D1","D2","D3","D4"]){
   await frame.waitForSelector('#tea-role');await pick(frame,'#tea-role',''+slot+'');
   for(const role of ["bigCircle","lightning","share","none"]){
    await pick(frame,'#tea-pattern',role);
    await pick(frame,'#tea-mode','demo');
    await frame.evaluate(()=>window.tickTestFrames(850));
    assert.equal(await frame.$eval(arena,el=>el.dataset.outcome),"clear",random+" "+slot+" "+role+" "+await frame.$eval('[data-testid="event-log"]',el=>el.textContent));
   }
  }
 }finally{await page.close();}
}
async function mobileP4(width){
 const page=await browser.newPage();
 try{
  await page.setViewport({width,height:844,isMobile:true,hasTouch:true});await controlClock(page,.75);
  await page.goto(base+"/#/raid/tea/p4/sim");
  const frame=await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
  await frame.waitForSelector('#tea-role');
  const dims=await frame.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,y:document.querySelector('[data-testid="arena-canvas"]').getBoundingClientRect().top,status:document.querySelector('.tea-readout').getBoundingClientRect().top}));
  assert.ok(dims.scroll<=dims.w+1,JSON.stringify(dims));assert.ok(dims.status>dims.y);assert.ok(dims.y<280,JSON.stringify(dims));
  await frame.click('#tea-start');
  const {move,step}=controls(page,frame);await move(0,-120);await step(24,.6);
  assert.ok(Number(await frame.$eval(arena,el=>el.dataset.playerY))<0);
  await frame.click('#tea-pause');
  await frame.click('.tea-more');
  assert.equal(await frame.$eval('.tea-more',el=>el.getAttribute('aria-expanded')),'true');
  assert.ok(await frame.$eval('#tea-checkpoint',el=>el.getBoundingClientRect().width>0));
 }finally{await page.close();}
}
async function prisonManual(negative) {
 const page=await browser.newPage();
 try{
  await page.setViewport({width:1440,height:1100});await controlClock(page,.75);
  await page.goto(base+"/#/raid/tea/p4/sim");
  const frame=await (await page.waitForSelector("iframe.sim-frame")).contentFrame();
  await frame.waitForSelector('#tea-checkpoint');await pick(frame,'#tea-checkpoint','prison');
  await pick(frame,'#tea-prison',negative==="double"?"8":"1");
  if(await frame.$eval('[data-testid="btn-speed"]',el=>el.dataset.speed)!=="1.0")await frame.waitForSelector('#tea-speed');await pick(frame,'#tea-speed','1.0');
  await frame.click('#tea-start');
  const {step,move}=controls(page,frame);
  if(negative!=="empty")await move(120,-120);
  await step(134,6.5);
  if(negative){
   assert.equal(await frame.$eval(arena,el=>el.dataset.outcome),"fail");
   return;
  }
  await frame.click('#tea-pause');
  const before=await frame.$eval(arena,el=>el.dataset.simTime);
  await frame.evaluate(()=>window.tickTestFrames(200));
  assert.equal(await frame.$eval(arena,el=>el.dataset.simTime),before);
  await frame.click('#tea-pause');
  await frame.evaluate(()=>window.tickTestFrames(650));
  await frame.waitForFunction(sel=>document.querySelector(sel)?.dataset.outcome!=="playing",{timeout:4000},arena);
  assert.equal(await frame.$eval(arena,el=>el.dataset.outcome),"clear");
 }finally{await page.close();}
}

try {
  if(process.env.P4_BAIT_ONLY){await wrongBait();console.log("PASS dynamic wrong bait");}else{
  for(const w of [320,390])await mobileP4(w);
  for(const r of [.38,.75])await alphaRng(r);
  console.log("PASS P4 mobile 320/390 and alpha all slots/roles with RNG .38/.75");
  await wrongBait();
  await twoExatrines();
  for(const state of [null,"empty","double"]) await prisonManual(state);
  await betaRoles(.75); await betaRoles(.25);
  await demoAndPrison();
  for (const motion of [false, true]) {
    await scenario({ leaveSafePocket: false, motion });
    await scenario({ leaveSafePocket: true, motion });
    await scenario({ leaveSafePocket: false, motion, wrongSide: true });
    await scenario({ leaveSafePocket: false, motion, offPocket: true });
  }
  await scenario({ leaveSafePocket: false, motion: false, circle: true });
  await scenario({ leaveSafePocket: false, motion: false, circle: true, hugEdge: true });
  await finalWordH1(false);
  await finalWordH1(true);
  await betaH1(false);
  await betaH1(true);
  for (const [pattern, start, end] of [
    ["A", [0, 104], [-104, 104]], ["A_mirror", [0, 104], [104, 104]], ["C",[-104,104],[0,104]],["C_mirror",[104,104],[0,104]],
    ["B", [104, 104], [104, 0]], ["B_mirror", [104, 0], [104, 104]],
  ]) await exatrines(pattern, start, end);
  for (const bad of ["wall", "hold", "detour"]) await exatrines("A", [0, 104], [-104, 104], bad);
  console.log("PASS P4 Exatrines: six permutations, two-round manual/demo, and wall/no-move/detour negatives.");
  console.log("PASS P4 Final Word: stack then spread; H1 must return to center.");
  console.log("PASS P4 Beta: H1 center required, D ring clear, and theme switch preserves the drill.");
  console.log("PASS P4 Alpha: mirror pockets and both sword cues; pass in pocket, fail in a laser lane at sword two or on the lightning side at penalties.");
  }
} finally {
  await browser.close();
}
