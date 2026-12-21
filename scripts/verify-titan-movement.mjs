import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = process.env.PREVIEW_URL?.replace(/\/$/, "");
if (!base || !process.env.CHROME_PATH) throw new Error("Set PREVIEW_URL and CHROME_PATH");
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try {
 const page=await b.newPage();
 await page.setViewport({width:1100,height:920,deviceScaleFactor:2});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto(base+"/#/raid/uwu/p3/sim");
 const frame=await (await page.waitForSelector("iframe",{visible:true})).contentFrame();
 await frame.waitForFunction(()=>typeof window.__UWU_RT__?.snapshot==="function");
 const get=()=>frame.evaluate(()=>window.__UWU_RT__.snapshot());
 const at=t=>frame.waitForFunction(t=>window.__UWU_RT__.snapshot().time>=t,{timeout:10000},t);
 const elapsed=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const actor=(s,r)=>s.units.find(u=>u.id===r);
 await frame.select("#chapter","gaol");
 await frame.select("#role","MT");
 await frame.click("#start");
 await at(.24);
 const first=await get();
 const twist=((first.seed>>>3)&3)*Math.PI/2, sign=first.seed&1?-1:1;
 const xy=(x,y)=>[x*Math.cos(twist)-y*Math.sin(twist),x*Math.sin(twist)+y*Math.cos(twist)];
 async function go(x,y){
  const [x1,y1]=xy(x,y);
  const box=await (await frame.$("#arena")).boundingBox(), scale=Math.min(box.width,box.height)/224;
  await page.mouse.click(box.x+box.width/2+x1*scale,box.y+box.height/2+y1*scale);
 }
 assert.equal(first.units.filter(u=>u.id.match(/^rock[0-9]+$/)).length,5);
 assert.equal(first.activeDangers.filter(d=>d.label==="擊退落進落石"&&d.shape.r===28).length,5);
 await go(sign*3.9,-38);
 await at(3.7);
 assert.ok(elapsed(actor(first,"D4"),actor(await get(),"D4"))>30,"D4 never ran to the launch point");
 await at(5.72);const ready=actor(await get(),"D4");
 await at(5.95);const travel=actor(await get(),"D4");
 await at(6.21);const landing=actor(await get(),"D4");
 assert.ok(elapsed(ready,travel)>12&&elapsed(travel,landing)>12,"knockback had no visible motion");
 await at(6.26);
 assert.equal((await get()).status,"running");
 await go(sign*41,26);
 await at(8.1);
 const drop=(await get()).activeDangers.find(d=>d.label==="缺口後補落石");
 const [x,y]=xy(sign*19,55);
 assert.ok(drop&&Math.hypot(drop.shape.x-x,drop.shape.y-y)<.01&&drop.shape.r===28);
 await at(9.82);
 const after=await get();
 assert.equal(after.status,"running");
 assert.equal(after.units.filter(u=>u.id.match(/^rock[0-9]+$/)).length,0);
 assert.ok(Math.hypot(actor(after,"lastRock").x-x,actor(after,"lastRock").y-y)<.01);
 assert.deepEqual(errors,[]);
 console.log("Visible five-boulder formation, animated raid knockback, and delayed sixth boulder at the exact missing slot passed in Chromium.");
}finally{await b.close();}
