import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";

const base=(process.env.PREVIEW_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const chrome=process.env.CHROME_PATH;
if (!chrome) throw new Error("Set CHROME_PATH to Chromium.");
const screens=process.env.GALLERY_SCREENSHOT_DIR;
if(screens) mkdirSync(screens,{recursive:true});
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try {
  for(const locale of ["tc","en"]) for(const theme of ["dark","light"]) for(const width of [1440,360]) {
    const page=await browser.newPage(), mobile=width<600;
    await page.setViewport({width,height:900,isMobile:mobile,hasTouch:mobile});
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
    const errors=[], requests=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("request",r=>requests.push(r.url()));
    await page.goto(base+(locale==="en"?"/en/":"/")+"?theme="+theme,{waitUntil:"networkidle0"});
    await page.waitForSelector(".party-album-link");
    await page.click(".party-album-link");
    await page.waitForSelector(".gallery-page .gallery-grid");
    assert.match(page.url(),/#\/gallery$/);
    assert.equal(await page.$eval(".app-shell",el=>el.classList.contains("editorial-shell")),true);
    assert.equal(await page.$eval("html",el=>el.dataset.theme),theme);
    const title=await page.$eval(".gallery-heading h1",el=>el.textContent);
    assert.equal(/[\u3400-\u9fff]/.test(title),locale==="tc");
    const layout=await page.$$eval(".gallery-item",items=>items.map(el=>{
      const img=el.querySelector("img"),r=img.getBoundingClientRect();
      return {height:r.height,width:r.width,aspect:+img.getAttribute("width")/+img.getAttribute("height"),
        lazy:img.loading,fit:getComputedStyle(img).objectFit,source:img.src.split("/").at(-1),
        linear:getComputedStyle(el.parentElement).flexDirection,transition:getComputedStyle(img).transitionDuration};
    }));
    assert.equal(layout.length,10);
    assert.deepEqual(layout.map(p=>p.source),Array.from({length:10},(_,i)=>`memory-${String(i+1).padStart(2,"0")}-thumb.webp`));
    assert.ok(layout.every(p=>Math.abs(p.width/p.height-p.aspect)<.02 && p.lazy==="lazy" && p.fit==="contain" && p.transition==="0s"));
    assert.ok(layout.every(p=>p.linear===(mobile?"column":"row")));
    const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    assert.equal(await overflow(),false);
    for(const item of await page.$$(".gallery-item")) await item.evaluate(el=>el.scrollIntoView());
    await page.waitForFunction(()=>[...document.querySelectorAll(".gallery-item img")].every(i=>i.complete&&i.naturalWidth));
    assert.equal(requests.some(x=>x.endsWith("-full.webp")),false);
    const tag=`${locale}-${theme}-${width}`;
    await page.evaluate(()=>scrollTo(0,0));
    if(screens) await page.screenshot({path:`${screens}/${tag}-album.png`,fullPage:true});
    for(let i=0;i<10;i++){
      const item=(await page.$$(".gallery-item"))[i];
      await item.click();
      await page.waitForSelector(".gallery-dialog[open]");
      const expectedId=`memory-${String(i+1).padStart(2,"0")}-full.webp`;
      await page.waitForFunction(id=>{const img=document.querySelector(".gallery-dialog-image img");return img.complete&&img.naturalWidth>0&&img.src.endsWith(id);},{},expectedId);
      assert.equal(await overflow(),false);
      assert.equal(await page.$eval(".gallery-dialog-close",el=>el===document.activeElement),true);
      if(i===0&&screens) await page.screenshot({path:`${screens}/${tag}-dialog.png`});
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(id=>document.querySelector(".gallery-dialog-image img").src.endsWith(id),{},`memory-${String((i+1)%10+1).padStart(2,"0")}-full.webp`);
      await page.keyboard.press("ArrowLeft");
      await page.waitForFunction(id=>document.querySelector(".gallery-dialog-image img").src.endsWith(id),{},expectedId);
      if(i%2===0) await page.keyboard.press("Escape");
      else await page.click(".gallery-dialog-close");
      await page.waitForSelector(".gallery-dialog",{hidden:true});
      assert.equal(await item.evaluate(el=>el===document.activeElement),true);
    }
    await page.click(".gallery-page .back-link");
    await page.waitForSelector(".party-album-link");
    assert.equal(await page.$(".gallery-page"),null);
    assert.deepEqual(errors,[]);
    console.log("PASS "+tag+" home entry, editorial layout, all 10 images, keyboard wrap, focus return, no overflow");
    await page.close();
  }
}finally{await browser.close();}
