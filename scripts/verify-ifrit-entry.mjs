import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = process.env.PREVIEW_URL?.replace(/\/$/, "");
if (!base || !process.env.CHROME_PATH) throw new Error("Set PREVIEW_URL and CHROME_PATH");
const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
const cardinal = Array.from({length:4}, (_,i)=>[Math.sin(i*Math.PI/2)*80,-Math.cos(i*Math.PI/2)*80]);
const samples = cardinal.map(([x,y])=>[x-y*.08,y+x*.08]);

try {
 const page=await browser.newPage();
 await page.setViewport({width:1100,height:920,deviceScaleFactor:2});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto(base+"/#/raid/uwu/p2/sim");
 const frame=await (await page.waitForSelector("iframe",{visible:true})).contentFrame();
 const get=()=>frame.evaluate(()=>window.__UWU_RT__.snapshot());
 const wait=(t)=>frame.waitForFunction(t=>window.__UWU_RT__.snapshot().time>=t, {timeout:9500},t);
 await frame.waitForFunction(()=>typeof window.__UWU_RT__?.snapshot==="function");
 await frame.select("#chapter","entry");
 await frame.select("#role","D1");
 const canvas=await frame.$("#arena");
 // Compare against the unlit floor before the fire: the two recesses remain
 // uncoloured, not merely absent from debug collision data.
 const colors=()=>frame.$eval("#arena",(c,points)=>{
   const b=c.getBoundingClientRect(), s=Math.min(b.width,b.height)/224, ratio=c.width/b.width;
   const ctx=c.getContext("2d");
   return points.map(([x,y])=>[...ctx.getImageData(Math.round(c.width/2+x*s*ratio),Math.round(c.height/2+y*s*ratio),1,1).data]);
 },samples);
 async function go([x,y]){
   const b=await canvas.boundingBox(), s=Math.min(b.width,b.height)/224;
   await page.mouse.click(b.x+b.width/2+x*s,b.y+b.height/2+y*s);
 }
 await frame.click("#start");
 await wait(.25);
 const before=await colors();
 await wait(.9);
 const early=await get();
 assert.ok(early.time<1.10,"sample before charge overlay");
 const after=await colors();
 const flame=early.activeDangers.find(a=>a.label==="入場炎柱");
 assert.equal(flame.shape.holes.length,2);
 const dir=cardinal.findIndex(([x,y])=>Math.hypot(x-flame.shape.holes[1].x,y-flame.shape.holes[1].y)<1);
 assert.ok(dir>=0,"lateral opening is cardinal");
 const fake=cardinal.findIndex(([x,y])=>Math.hypot(x-flame.shape.holes[0].x,y-flame.shape.holes[0].y)<1);
 before.forEach((v,i)=>{
   const change=v.slice(0,3).reduce((n,x,j)=>n+Math.abs(x-after[i][j]),0);
   assert.ok(i===dir||i===fake?change<10:change>26,JSON.stringify({i,change,dir,fake}));
 });
 await go(cardinal[dir]);
 await wait(4.55);
 const afterCharge=await get();
 assert.equal(afterCharge.status,"running");
 assert.equal(afterCharge.activeDangers.some(x=>x.label==="入場火神直衝"),false);
 assert.equal(afterCharge.activeDangers.some(x=>x.label==="入場炎柱"),true);
 await wait(5.55);
 assert.equal((await get()).status,"running");

 const seed=early.seed;
 await page.keyboard.press("r");
 assert.equal((await get()).seed,seed);
 await go(cardinal[fake]);
 await wait(4.29);
 await frame.waitForFunction(()=>window.__UWU_RT__.snapshot().status==="failed");
 const hit=await get();
 assert.equal(hit.resolution,"入場火神直衝");
 assert.equal(hit.time,4.3);

 await page.keyboard.press("r");
 await go(cardinal[(dir+2)%4]);
 await frame.waitForFunction(()=>window.__UWU_RT__.snapshot().status==="failed");
 const burned=await get();
 assert.equal(burned.resolution,"入場炎柱");
 assert.equal(burned.time,5.3);
 await frame.select("#chapter","nails");
 await frame.select("#role","D2");
 await frame.click("#start");
 const picked=[];
 for(const t of [4.8,7.6,12.1,15]){
   await wait(t+.09);
   const snap=await get();
   const fires=snap.activeDangers.filter(x=>x.label==="地火");
   assert.equal(fires.length,2);
   for(const fire of fires){
     assert.equal(fire.shape.r,23);
     assert.ok(Math.abs((fire.end-fire.start)-1.95)<1e-8);
   }
   const byRole=["D3","D4"].map(r=>{
     const bot=snap.units.find(x=>x.id===r);
     return fires.map(x=>x.shape).sort((a,b)=>Math.hypot(a.x-bot.x,a.y-bot.y)-Math.hypot(b.x-bot.x,b.y-bot.y))[0];
   });
   picked.push(byRole);
 }
 for(let i=0;i<2;i++){
   const direction=i===0?1:-1;
   for(let step=1;step<4;step++){
     const a=picked[step-1][i],b=picked[step][i];
     const d=Math.atan2(b.x,-b.y)-Math.atan2(a.x,-a.y);
     assert.ok(direction*Math.atan2(Math.sin(d),Math.cos(d))>.10,"each bait advances along its own side");
   }
 }
 await wait(17.15);
 assert.ok((await get()).units.filter(u=>u.id.startsWith("nail")).every(u=>u.label.endsWith("2/2")));
 assert.deepEqual(errors,[]);
 console.log("Four visible D3/D4 fire casts move forward; all four nails grew twice.");
 console.log("Visible true and false cutouts; lateral clears; fake hit at 4.3 and other side at 5.3.");
} finally {
 await browser.close();
}
