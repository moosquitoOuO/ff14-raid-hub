import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
const BASE = process.env.PREVIEW_URL?.replace(/\/$/, "");
if (!BASE || !process.env.CHROME_PATH) throw new Error("Set PREVIEW_URL and CHROME_PATH");
const url=BASE+"/sims/uwu/p3-titan/index.html";
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try {
const p=await b.newPage();
await p.setViewport({width:1366,height:768});
const errors=[];
p.on("pageerror",e=>errors.push(e.message));
await p.goto(url+"?theme=light");
assert.equal(await p.$eval("html",x=>x.dataset.theme),"light");
await p.click("#theme");
assert.equal(await p.$eval("html",x=>x.dataset.theme),"dark");
const text = s =>p.$eval(s,x=>x.textContent.trim());
const tap=async(x,y)=>{
  const pt=await p.$eval("#arena",(a,xy)=>{const pos=new DOMPoint(...xy).matrixTransform(a.getScreenCTM());return {x:pos.x,y:pos.y}},[x,y]);
  await p.mouse.click(pt.x,pt.y);
};
const choose=async(value)=>{
  const found=await p.evaluate(value=>{
    const b=[...document.querySelectorAll("#choices button")].find(b=>b.textContent===value);
    if(b) b.click();
    return Boolean(b);
  }, value);
  assert(found,value);
};
const resolve=async()=>p.keyboard.press("Space");
const point=async(x,y)=>{await tap(x,y);await resolve()};
const action=async(v)=>{await choose(v);await resolve()};
const start=async(actor,side,section="full")=>{
  await p.select("#actor",actor);
  await p.select("#pattern",side);
  await p.select("#section",section);
  if(await p.$eval("#cover",x=>!x.hidden))await p.click("#start");
  else await p.click("#reset");
};
const isStage=async(s)=>assert.equal(await text("#mechanic"),s);
const fail=async(s)=>assert.equal(await text("#resultTitle"),"判定失敗："+s);
const win=async()=>assert.equal(await text("#resultTitle"),"練習完成");
const jumps = {"北":[50,85],"東":[15,50],"南":[50,15],"西":[85,50]};
const nextJump=async()=>{
  const cue=await text("#cue");
  const m=cue.match(/轉向([北東南西])方/);
  assert(m,cue);
  return point(...jumps[m[1]]);
};
const lost=["ST","D1","D2","D3"];
const order=["D4","H1","H2"];
const rev={H1:"ST",H2:"D1",D4:"D2／D3"};
async function core(role,s,negative){
  const dead=lost.includes(role), rank=order.indexOf(role);
  await isStage("第二波流沙");
  await point(...(dead?[31,55]:[50,50]));
  if(dead){
    if(negative==="early-res"){await action("立即起身加入跑位");return fail("先不接受復活")}
    await action("先等三連桶爆完");
    await isStage("封桶後的第二次衝拳");
    await action("等三桶連爆，再接受復活");
    await action("現在起身，離泥集合");
  }else{
    if(rev[role])await action(rev[role]);
    await nextJump();
    if(negative==="wrong-gap"){await point(50-s*4,31);return fail("五顆落石與強制擊退")}
    await point(50+s*4,31);
    await point(50-s*19,58);
    if(negative==="early-lane"){await point(50-s*19,58);return fail("先閃第一波衝拳")}
    await point(50-s*27,49);
    if(negative==="wrong-gaol"){await point(50+s*15,69);return fail("第一拳後排桶")}
    await point(...(rank<0?[29,38]:[[50+s*4,32],[50+s*9,51],[50+s*15,69]][rank]));
    await isStage("封桶後的第二次衝拳");
    if(role==="MT"){
      if(negative==="mt-second-lane"){await point(40,46);return fail("封桶後的第二次衝拳")}
      if(negative==="mt-second-burst"){await point(50+s*15,69);return fail("封桶後的第二次衝拳")}
      await point(28,55);
    } else {
      if(negative==="move-gaol"){await action("拖著石牢躲第二次衝拳");return fail("封桶後的第二次衝拳")}
      await action("留在石牢，等連爆");
    }
    await point(28,37);
  }
  await action("離泥集合，等王在泥中疊四層");
}
async function woken(role){
  await point(61,58);
  await point(50,58);
  await nextJump();
  const target=(await text("#cue")).match(/點名 (H[12])/)[1];
  await action(role===target?"到隊伍可打的位置等救援":role.startsWith("H")?"維持隊伍血線，協助救人":"立刻轉火打破單人石牢");
  await action("MT → ST → MT");
  await point(77,68);
  await action(role==="D1"?"撿泰坦碎片，再回隊集合":"讓 D1 撿泰坦碎片，全隊集合");
}
await p.click("#challenge");
assert(await p.$eval("#hint",x=>x.hidden));
let complete=0;
for (const role of ["MT","ST","H1","H2","D1","D2","D3","D4"]) for(const s of [-1,1]){
  await start(role,s<0?"left":"right");
  await point(50,86);
  if(role==="D4")await action("現在撿火神碎片");
  await action(role==="MT"?"建仇，轉王離開人群，減傷接第一組":"留在側後，讓 MT 接第一組");
  await point(31,55);
  await core(role,s);
  await woken(role);
  await win();
  complete++;
}
await start("ST","left","gaol");await core("ST",-1,"early-res");
await start("D4","right","gaol");await core("D4",1,"wrong-gap");
await start("D4","left","gaol");await core("D4",-1,"wrong-gaol");
await start("H1","left","gaol");await core("H1",-1,"early-lane");
await start("MT","left","gaol");await core("MT",-1,"mt-second-lane");
await start("MT","right","gaol");await core("MT",1,"mt-second-burst");
await start("D4","right","gaol");await core("D4",1,"move-gaol");
await start("H2","left","woken");
await point(50,58);
await fail("覺醒衝拳：第一波");
await p.click("#retry");await point(65,58);await fail("覺醒衝拳：第一波");
await p.click("#retry");await point(35,58);await fail("覺醒衝拳：第一波");
await p.click("#retry");await point(12,53);await fail("覺醒衝拳：第一波");
await p.click("#retry");await point(61,58);await point(61,58);await fail("覺醒衝拳：第二波");
await p.click("#retry");await point(61,58);await point(50,24);await fail("覺醒衝拳：第二波");
assert.equal(await p.$$eval('#scene line[stroke="#ef8675"]',lines=>lines.length),4);
await p.click("#retry");await point(39,58);await point(33,59);await isStage("第二次跳躍");
await start("D4","right","gaol");await isStage("第二波流沙");
const old=await p.$eval("#player",x=>x.getAttribute("transform"));
await p.keyboard.press("d");assert.notEqual(await p.$eval("#player",x=>x.getAttribute("transform")),old);
await p.keyboard.press("r"); await isStage("第二波流沙");
assert(await p.$eval("#hint",x=>x.hidden));
await p.click("#guided");assert(!(await p.$eval("#hint",x=>x.hidden)));
await p.setViewport({width:393,height:760,isMobile:true,hasTouch:true});
await p.waitForSelector("#start",{visible:true});
await start("D4","right","gaol");
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
const pt=await p.$eval("#arena",a=>{const pt=new DOMPoint(50,50).matrixTransform(a.getScreenCTM());return {x:pt.x,y:pt.y}});
await p.touchscreen.tap(pt.x,pt.y);
await p.click("#resolve");
await isStage("確認復活分工");
assert.deepEqual(errors,[]);
console.log(`PASS: ${complete} complete role × mirror runs, 13 negative cases + mirrored alternate clear, theme, guided modes, keyboard, reset, mobile touchscreen, no page exceptions`);
} finally { await b.close(); }
