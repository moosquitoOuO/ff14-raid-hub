import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

// Serve the strict bilingual build under /ff14-raid-hub/. Never send feedback
// to the production endpoint: every mock is injected before a submit click,
// with the network also blocked for non-local URLs.
const base = process.env.WORKSHOP_FEEDBACK_BASE || "http://127.0.0.1:4317/ff14-raid-hub/";
assert.ok(/^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(base), "feedback test requires a local build");
const mappings = {
  "tea-p1-3d": ["tea","p1"], "tea1211-3d": ["tea","p15"], "tea-p2-3d": ["tea","p2"],
  "tea-p3-3d": ["tea","p3"], "tea-p4-3d": ["tea","p4"],
  "uwu-p2-3d": ["uwu","p2"], "uwu-p3-3d": ["uwu","p3"], "uwu-p4-3d": ["uwu","p4a"], "uwu-p5-3d": ["uwu","p4b"],
  "fru-p1-3d": ["fru","p1"], "fru-p2-3d": ["fru","p2"], "fru-p25-3d": ["fru","p25"],
  "fru-p3-3d": ["fru","p3"], "fru-p4-3d": ["fru","p4"], "fru-p5-3d": ["fru","p5"]
};
for(const [raid,phases] of Object.entries({dsr:["p1","p2","p3","p4","p45","p5","p6","p7"],top:["p1","p2","p3","p4","p5","p6"],m5s:["p1","p2","p3"],m6s:["p1","p2","p3","p4","p5"],m7s:["p1","p2","p3"],m8s:["p1","p2","p3","p4","p5","p6","p7"]})){
  for(const phase of phases)mappings[raid+"-"+phase+"-3d"]=[raid,phase];
}
const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,
  args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
let networkAttempts = 0;
const reportTitle = "Synthetic local test";
const reportBody = "Synthetic report text for local browser test; never submitted to production.";
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
async function intercept(p, skipGame = false) {
  await p.setRequestInterception(true);
  p.on("request", r => {
    const url = r.url();
    if (url.includes("/api/feedback")) { networkAttempts++; return r.abort(); }
    if (skipGame && (/\/workshop\/[^/]+\/index\.html/.test(url)||(/\/sims\/m[5-8]s\/index\.html/.test(url)&&new URL(url).searchParams.get("view")==="3d"))) return r.respond({status:200,contentType:"text/html",body:"<!doctype html><title>Toolbar-only mapping test</title>"});
    if (!url.startsWith(new URL(base).origin) && !url.startsWith("data:") && !url.startsWith("about:")) return r.abort();
    return r.continue();
  });
}
const route = (locale, id) => base + locale + "#/workshop/" + id;
const marker = id => "[Workshop 3D: " + id + "]";
function query(id) {const [raid,phase]=mappings[id];return new URLSearchParams({raid,phase,view:"sim",workshop:id}).toString()}
async function checkForm(p, id, locale) {
  await p.waitForSelector(".feedback-form");
  const result=await p.evaluate(()=>({
    context:document.querySelector(".feedback-context")?.textContent,
    source:document.querySelector(".feedback-source code")?.textContent,
    back:document.querySelector(".feedback-page .back-link")?.getAttribute("href"),
    kind:document.querySelector("#feedback-kind").value,
    limit:document.querySelector("#feedback-body").maxLength,
    close:document.querySelector(".feedback-workshop-note button")?.textContent,
    lang:document.documentElement.lang,
    bodyLabel:document.querySelector('label[for="feedback-body"]').textContent
  }));
  assert.equal(result.source,marker(id));assert.equal(result.back,"#/workshop/"+id);
  assert.equal(result.kind,"sim");assert.equal(result.limit,4000-marker(id).length-1);
  assert.match(result.context,/3D/);
  assert.equal(result.close,locale?"Close report tab":"關閉回報分頁");
  if(locale) { assert.match(result.bodyLabel,/Description/); assert.doesNotMatch(result.bodyLabel,/\p{Script=Han}/u); }
}
async function mockSubmit(p,id) {
  await p.evaluate(()=>{
    window.__feedbackBodies=[];
    window.fetch=async(url,opts)=>{
      if(!String(url).endsWith("/api/feedback")) throw new Error("Unexpected test fetch");
      const body=JSON.parse(opts.body);
      window.__feedbackBodies.push(body);
      if(window.__feedbackBodies.length===1) return new Response("",{status:429});
      return Response.json({ok:true,id:body.id},{status:201});
    };
  });
  await p.type("#feedback-title",reportTitle);
  await p.type("#feedback-body",reportBody);
  await p.type("#feedback-seed","314159");
  await p.click('button[type="submit"]');await p.waitForSelector(".feedback-error");
  assert.equal(await p.$eval("#feedback-body",e=>e.value),reportBody);
  await p.click('button[type="submit"]');await p.waitForSelector(".feedback-success");
  const payloads=await p.evaluate(()=>window.__feedbackBodies);assert.equal(payloads.length,2);
  assert.equal(payloads[0].id,payloads[1].id);
  const [raid,phase]=mappings[id];
  assert.deepEqual({...payloads[1],id:undefined},{kind:"sim",raid,phase,view:"sim",title:reportTitle,body:marker(id)+"\n"+reportBody,seed:"314159",website:"",id:undefined});
  assert.equal(await p.$eval(".feedback-success code",e=>e.textContent),payloads[1].id);
}
async function mapAll(locale) {
  const p=await browser.newPage();await intercept(p,true);
  await p.setViewport({width:1366,height:900});
  for(const [id] of Object.entries(mappings)){
    await p.goto(route(locale,id));await p.waitForSelector(".workshop-feedback-btn");
    const link=await p.$eval(".workshop-feedback-btn",a=>({href:a.getAttribute("href"),target:a.target,rel:a.rel,label:a.textContent}));
    assert.equal(link.href,"#/feedback?"+query(id));assert.equal(link.target,"_blank");assert.match(link.rel,/noopener/);
    assert.equal(link.label,locale?"Report an issue":"回報問題");
    await p.goto(base+locale+link.href);await checkForm(p,id,locale);
  }
  // Malformed context must not silently take a different phase or arbitrary route.
  for(const qs of [
    "raid=uwu&phase=p4b&view=sim&workshop=https%3A%2F%2Fexample.com",
    "raid=uwu&phase=p4a&view=sim&workshop=uwu-p5-3d",
    "raid=uwu&phase=p4b&view=guide&workshop=uwu-p5-3d",
  ]) {
    await p.goto(base+locale+"#/feedback?"+qs);await p.waitForSelector(".feedback-form");
    assert.equal(await p.$(".feedback-source"),null);assert.equal(await p.$(".feedback-context"),null);
    assert.equal(await p.$eval(".feedback-page .back-link",a=>a.getAttribute("href")),"#/");
    assert.equal(await p.$eval("#feedback-kind",e=>e.value),"");
  }
  // Ordinary 2D contexts are unchanged.
  await p.goto(base+locale+"#/feedback?raid=tea&phase=p15&view=sim");await p.waitForSelector(".feedback-context");
  assert.equal(await p.$(".feedback-source"),null);assert.equal(await p.$eval(".feedback-page .back-link",a=>a.getAttribute("href")),"#/raid/tea/p15/sim");
  assert.equal(await p.$eval("#feedback-body",e=>e.maxLength),4000);
  await p.close();
  console.log("PASS mapping and source/return/unknown-context checks, "+(locale?"EN":"TC")+", "+Object.keys(mappings).length+"/"+Object.keys(mappings).length);
}
async function detail(locale,width,id) {
  const p=await browser.newPage();await intercept(p);
  await p.setViewport({width,height:width<500?844:900,isMobile:width<500,hasTouch:width<500});
  await p.goto(route(locale,id));await p.waitForSelector(".workshop-feedback-btn");
  const frame=await (await p.$("iframe.workshop-game-frame")).contentFrame();
  const is1211=id==="tea1211-3d";
  if(is1211) {
    await frame.waitForSelector("#arena canvas");
    await frame.select("#role","8");await frame.select("#pattern","3");
    await frame.click("#begin"); await frame.waitForFunction(()=>Number(document.querySelector("#time").textContent)>.1);
    await frame.click("#start");
    await frame.waitForFunction(()=>/已暫停|Paused/i.test(document.querySelector("#state").textContent));
    await wait(200);
  } else {
    await frame.waitForFunction(()=>window.__UWU_3D__?.snapshot());await frame.select("#chapter","sup");
    await frame.select("#mode","teach");await frame.click("#start");await frame.waitForFunction(()=>window.__UWU_3D__.snapshot().paused);
  }
  const token=await frame.evaluate(()=>window.__feedbackTestToken=crypto.randomUUID());
  const state=()=>frame.evaluate(is1211=>{
    const visible=is1211?Object.fromEntries(["time","dice","patternLabel","state","log","faults","armTime","sprintTime"].map(id=>[id,document.getElementById(id).textContent])):((s)=>({time:s.time,seed:s.seed,role:s.role,paused:s.paused,lesson:s.lesson,player:s.player}))(window.__UWU_3D__.snapshot());
    return {visible,token:window.__feedbackTestToken};
  },is1211);
  const before=await state();assert.equal(before.token,token);
  const openerFrameUrl=frame.url();
  if(width>=500){
    await p.click(".workshop-game-toolbar button[aria-pressed]");
    await p.waitForFunction(()=>document.fullscreenElement?.matches(".workshop-game-shell"));
  }
  const hit=await p.$eval(".workshop-feedback-btn",a=>{const r=a.getBoundingClientRect();return {height:r.height,width:r.width,within:r.width<=innerWidth,overflow:document.documentElement.scrollWidth>innerWidth}});
  assert.ok(hit.height>=44&&hit.width>0&&hit.within&&!hit.overflow,JSON.stringify(hit));
  // User click, not synthetic target creation. Target URL is localhost and
  // no form is submitted before mock+interception are installed.
  const newTarget=browser.waitForTarget(t=>t.type()==="page"&&t.url().includes("#/feedback?")&&t.url().includes("workshop="+id));
  await p.click(".workshop-feedback-btn");const target=await newTarget;
  const report=await target.page();assert.ok(report);
  await intercept(report);
  await report.setViewport({width,height:width<500?844:900,isMobile:width<500,hasTouch:width<500});
  await checkForm(report,id,locale);await mockSubmit(report,id);
  assert.equal(frame.url(),openerFrameUrl);assert.deepEqual(await state(),before);
  // Return link is a safe fallback and the original tab stays unchanged.
  await report.click(".feedback-workshop-note button");
  await wait(250);assert.equal(report.isClosed(),true);
  await p.bringToFront();assert.deepEqual(await state(),before);
  // The return link works from a direct report URL (when no closable tab exists).
  const fallback=await browser.newPage();await intercept(fallback,true);await fallback.goto(base+locale+"#/feedback?"+query(id));await checkForm(fallback,id,locale);await fallback.click(".feedback-page .back-link");await fallback.waitForSelector(".workshop-feedback-btn");assert.ok(fallback.url().endsWith("#/workshop/"+id));await fallback.close();
  await p.close();console.log("PASS real game paused state survives report/retry/close, fallback link",locale||"TC",width,id);
}
try{
  for(const locale of ["","en/"])await mapAll(locale);
  if(process.env.WORKSHOP_FEEDBACK_MAPPING_ONLY!=="1")for(const locale of ["","en/"])for(const width of [390,1366])for(const id of ["tea1211-3d","uwu-p5-3d"])await detail(locale,width,id);
  assert.equal(networkAttempts,0,"no real feedback requests");
  console.log("PASS "+(Object.keys(mappings).length*2)+" route mappings"+(process.env.WORKSHOP_FEEDBACK_MAPPING_ONLY!=="1"?" and 8 real TC/EN mobile/desktop gameplay-state/report round trips":" (mapping-only run)")+"; zero network submissions");
}finally{await browser.close()}
