import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";

const base=(process.env.PREVIEW_URL||"http://127.0.0.1:4173").replace(/\/+$/,"");
assert.match(base,/^http:\/\/(localhost|127\.0\.0\.1):\d+/);
const screens=process.env.GALLERY_SCREENSHOT_DIR;
if(screens)mkdirSync(screens,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try {
  for(const locale of ["tc","en"]) for(const theme of ["dark","light"]) for(const width of [1440,360]) {
    const page=await browser.newPage(),origin=new URL(base).origin,mobile=width<600;
    let productionAttempts=0;
    await page.setRequestInterception(true);
    page.on("request",r=>{
      if(r.url().includes("/api/feedback")){productionAttempts++;return r.abort();}
      return r.url().startsWith(origin)||r.url().startsWith("data:")?r.continue():r.abort();
    });
    await page.setViewport({width,height:900,isMobile:mobile,hasTouch:mobile});
    const home=base+(locale==="en"?"/en/":"/")+"?theme="+theme;
    await page.goto(home,{waitUntil:"networkidle0"});
    await page.click('footer a[href="#/feedback"]');
    await page.waitForSelector(".feedback-form");
    const layout=await page.evaluate(()=>({
      editorial:document.querySelector(".app-shell").classList.contains("editorial-shell"),
      title:document.querySelector(".feedback-page h1").textContent,
      theme:document.documentElement.dataset.theme,
      overflow:document.documentElement.scrollWidth>innerWidth,
      border:getComputedStyle(document.querySelector(".feedback-form")).borderTopWidth,
    }));
    assert.deepEqual({...layout,title:undefined},{editorial:true,title:undefined,theme,overflow:false,border:"0px"});
    assert.equal(/[\u3400-\u9fff]/.test(layout.title),locale==="tc");
    assert.equal(await page.$eval("#feedback-kind",el=>el.value),"");
    assert.equal(await page.$eval(".feedback-page .back-link",el=>el.getAttribute("href")),"#/");
    const tag=`${locale}-${theme}-${width}`;
    if(screens)await page.screenshot({path:`${screens}/${tag}-feedback.png`,fullPage:true});
    await page.goto(home+"#/feedback?raid=tea&phase=p15&view=sim&workshop=tea1211-3d");
    await page.waitForSelector(".feedback-source");
    assert.equal(await page.$eval(".feedback-page .back-link",el=>el.getAttribute("href")),"#/workshop/tea1211-3d");
    assert.equal(await page.$eval("#feedback-kind",el=>el.value),"sim");
    assert.equal(await page.$eval("#feedback-body",el=>el.maxLength),4000-"[Workshop 3D: tea1211-3d]\n".length);
    await page.evaluate(()=>{
      window.__mockPosts=[];
      window.fetch=async(url,options)=>{
        if(!String(url).endsWith("/api/feedback"))throw Error("unexpected request");
        const payload=JSON.parse(options.body);
        window.__mockPosts.push(payload);
        if(window.__mockPosts.length===1)return new Response("",{status:429});
        if(window.__mockPosts.length===2)return Response.json({ok:true,id:"wrong"},{status:201});
        return Response.json({ok:true,id:payload.id},{status:201});
      };
    });
    await page.type("#feedback-title","short");
    await page.type("#feedback-body","too short");
    await page.click('button[type="submit"]');
    assert.equal(await page.evaluate(()=>window.__mockPosts.length),0);
    const title="Synthetic local test",body="This is synthetic feedback used only to verify local form styling.";
    await page.focus("#feedback-title");await page.keyboard.down("Control");await page.keyboard.press("A");await page.keyboard.up("Control");await page.type("#feedback-title",title);
    await page.focus("#feedback-body");await page.keyboard.down("Control");await page.keyboard.press("A");await page.keyboard.up("Control");await page.type("#feedback-body",body);
    await page.type("#feedback-seed","314159");
    await page.click('button[type="submit"]');
    await page.waitForSelector(".feedback-error");
    assert.equal(await page.$eval("#feedback-body",el=>el.value),body);
    await page.click('button[type="submit"]');
    await page.waitForFunction(()=>window.__mockPosts.length===2&&document.querySelector(".feedback-error"));
    assert.equal(await page.$eval("#feedback-body",el=>el.value),body);
    await page.click('button[type="submit"]');
    await page.waitForSelector(".feedback-success");
    const posts=await page.evaluate(()=>window.__mockPosts);
    assert.equal(posts.length,3);assert.equal(new Set(posts.map(p=>p.id)).size,1);
    assert.equal(posts[2].body,"[Workshop 3D: tea1211-3d]\n"+body);
    assert.equal(posts[2].seed,"314159");
    assert.equal(await page.$eval(".feedback-success code",el=>el.textContent),posts[2].id);
    assert.equal(await page.$eval(".feedback-success",el=>el===document.activeElement),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.equal(productionAttempts,0);
    if(screens)await page.screenshot({path:`${screens}/${tag}-feedback-receipt.png`,fullPage:true});
    await page.close();
    console.log("PASS "+tag+" footer entry, no overflow, workshop context, invalid form blocked, 429 and wrong receipt retried with same ID, zero network submits");
  }
}finally{await browser.close();}
