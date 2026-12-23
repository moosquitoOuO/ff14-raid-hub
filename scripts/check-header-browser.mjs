import assert from "node:assert/strict";
import { existsSync, statSync, createReadStream, mkdirSync } from "node:fs";
import path from "node:path";
import { createServer } from "node:http";
import puppeteer from "puppeteer-core";

const root = path.resolve("dist"), prefix = "/ff14-raid-hub/";
const baseline = process.env.HEADER_BASELINE === "1";
const dropdownOnly = process.env.HEADER_DROPDOWN_ONLY === "1";
const screenshotDir = process.env.HEADER_SCREENSHOTS;
if (screenshotDir) mkdirSync(screenshotDir,{recursive:true});
const ext = {".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg"};
const server = createServer((req,res)=>{
  const pathname = decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  if (!pathname.startsWith(prefix)) {res.writeHead(404).end(); return;}
  let fp = path.resolve(root,pathname.slice(prefix.length));
  if (fp !== root && !fp.startsWith(root+"/")) {res.writeHead(403).end(); return;}
  if (existsSync(fp) && statSync(fp).isDirectory()) fp=path.join(fp,"index.html");
  if (!existsSync(fp)) {res.writeHead(404).end(); return;}
  res.writeHead(200,{"content-type":ext[path.extname(fp)]||"application/octet-stream"});
  createReadStream(fp).pipe(res);
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port+prefix;
const executablePath = process.env.CHROME_PATH || ["/usr/bin/google-chrome","/usr/bin/chromium","/usr/bin/chromium-browser"].find(existsSync);
let browser;
try {
  browser=await puppeteer.launch({executablePath,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--enable-webgl","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const page=await browser.newPage();
  const open=async(locale,route)=>{
    await page.goto(origin+(locale==="en"?"en/":"")+"#"+route,{waitUntil:"domcontentloaded"});
    await page.waitForSelector(".site-header",{visible:true});
  };
  const routeIs=async(expected)=>page.waitForFunction(x=>location.hash==="#"+x && Boolean(document.querySelector(".home-feedback"))===(x==="/"),{},expected);
  const navTo=async(sel,route)=>{
    await page.waitForSelector(sel,{visible:true});
    await page.click(sel);
    await routeIs(route);
  };
  const openDropdown=async()=>{
    const trigger=await page.waitForSelector(".raid-dropdown-trigger",{visible:true});
    if(await trigger.evaluate(e=>e.getAttribute("aria-expanded"))!=="true") await trigger.click();
    await page.waitForSelector(".raid-dropdown-options:not([hidden])",{visible:true});
  };
  const chooseCategory=async(category)=>{
    await openDropdown();
    await navTo(`.raid-dropdown-option[href="#/category/${category}"]`,`/category/${category}`);
    await page.waitForFunction(()=>document.querySelector(".raid-dropdown-trigger")?.getAttribute("aria-expanded")==="false");
  };
  const themeTo=async(theme)=>{
    if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme){
      await page.click(".theme-toggle");
      await page.waitForFunction(t=>document.documentElement.dataset.theme===t,{},theme);
    }
  };
  const metrics=async()=>{
    return page.evaluate(()=>{
      const header=document.querySelector(".site-header");
      const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
      return {height:rect(header).h,screen:innerWidth,scroll:document.documentElement.scrollWidth,lang:document.documentElement.lang,theme:document.documentElement.dataset.theme,
        controls:[...header.querySelectorAll("a,button")].filter(e=>e.getClientRects().length).map(e=>({label:e.getAttribute("aria-label")||e.textContent.trim(),href:e.getAttribute("href"),...rect(e)}))};
    });
  };
  let count=0,links=0;
  for(const width of dropdownOnly?[]:[320,374,375,390,519,520,579,580,680,760,761,768,1024,1440]){
    await page.setViewport({width,height:width<761?844:960,isMobile:width<761,hasTouch:width<761,deviceScaleFactor:1});
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
    for(const locale of ["tc","en"]){
      for(const theme of ["dark","light"]){
        for(const route of ["/","/raid/top/p1/guide","/raid/top/p1/sim","/workshop"]){
          if(baseline && !([390,1440].includes(width) && ["/","/raid/top/p1/guide"].includes(route)))continue;
          await open(locale,route);await themeTo(theme);
          if(route.endsWith("/guide"))await page.waitForSelector(".guide-body",{visible:true});
          if(route.endsWith("/sim"))await page.waitForSelector("iframe",{visible:true});
          const state=await metrics();
          console.log(JSON.stringify({width,locale,theme,route,...state}));
          count++;
          if(!baseline){
            assert.equal(state.lang,locale==="en"?"en":"zh-Hant");
            assert.equal(state.theme,theme);
            assert(state.scroll<=width+1,"page overflow");
            const ctrls=state.controls;
            for(const c of ctrls){
              assert(c.x>=-1&&c.x+c.w<=width+1,"out of viewport "+JSON.stringify(c));
              assert(c.label.length>0,"unnamed control");
              assert(c.h>=43.5,"min target height "+JSON.stringify(c));
              if(width<=760)assert(c.w>=43.5,"min mobile target width "+JSON.stringify(c));
            }
            for(let i=0;i<ctrls.length;i++)for(let j=i+1;j<ctrls.length;j++){
              const a=ctrls[i],b=ctrls[j];
              assert(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)<.5 || Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)<.5,"overlapping header controls");
            }
            assert(state.height<=(width<=760?105:74),"header height "+state.height+" at "+width);
            const categoryLinks=await page.$$eval(".header-nav a[href*='/category/']",els=>els.map(e=>e.getAttribute("href")));
            assert.equal(await page.$eval(".raid-dropdown-trigger",e=>e.getAttribute("aria-expanded")),"false");
            assert.equal(await page.$eval(".raid-dropdown-options",e=>e.getClientRects().length),0);
            assert(ctrls.some(c=>c.label===(locale==="en"?"Raids":"副本攻略")));
            assert.deepEqual(categoryLinks,["#/category/ultimate","#/category/savage"]);
            const workshop=ctrls.find(c=>c.href==="#/workshop");assert(workshop);
          }
          if(screenshotDir && [390,1440].includes(width) && ["/","/raid/top/p1/guide"].includes(route)){
            await page.mouse.move(30,300);
            await page.evaluate(()=>document.fonts.ready);
            const label=route==="/"?"home":"guide";
            await page.screenshot({path:path.join(screenshotDir,(baseline?"before":"after")+"-"+locale+"-"+width+"-"+theme+"-"+label+".png")});
          }
          if(!baseline && theme==="dark" && route==="/" && [320,390,1440].includes(width)){
            await navTo(".header-nav a[href='#/gallery']","/gallery");links++;
            await navTo(".brand-lockup","/");links++;
            const feedbackVisible=await page.$eval(".home-feedback",el=>el.getClientRects().length>0);
            await navTo(feedbackVisible?".home-feedback":".site-footer a[href='#/feedback']","/feedback");links++;
            await navTo(".brand-lockup","/");links++;
            await chooseCategory("ultimate");links++;
            await chooseCategory("savage");links++;
            await navTo(".header-nav a[href='#/workshop']","/workshop");links++;
            await open(locale,"/raid/top/p1/guide");
            await navTo(".raid-nav-current","/raid/top");links++;
            await open(locale,"/raid/top/p1/guide");
            await page.click(".locale-toggle");
            await page.waitForFunction(x=>document.documentElement.lang===x,{},locale==="en"?"zh-Hant":"en");
            await routeIs("/raid/top/p1/guide");links++;
            assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme);
          }
        }
      }
    }
  }
  let focusCount=0,focusGroups=0;
  if(!baseline&&!dropdownOnly){
    // Exercise keyboard Tab on every rendered header control, not merely one.
    // Explicitly check the higher-specificity locale and theme selectors too.
    for(const width of [320,375,390,768,1440]){
      await page.setViewport({width,height:width<761?844:960,isMobile:width<761,hasTouch:width<761,deviceScaleFactor:1});
      for(const locale of ["tc","en"])for(const theme of ["dark","light"]){
        for(const route of ["/","/raid/top/p1/guide","/workshop"]){
          await open(locale,route);await themeTo(theme);
          const expected=await page.$$eval(".site-header a,.site-header button",els=>{
            const active=els.filter(e=>e.getClientRects().length);
            return active.map(e=>({name:e.getAttribute("aria-label")||e.textContent.trim(),href:e.getAttribute("href")}));
          });
          await page.focus(".brand-lockup");
          await page.keyboard.press("Tab");
          await page.keyboard.down("Shift");
          try { await page.keyboard.press("Tab"); } finally { await page.keyboard.up("Shift"); }
          for(const target of expected){
            const state=await page.evaluate(()=>{
              const e=document.activeElement,style=getComputedStyle(e);
              const visible=e.matches(".site-header a,.site-header button")&&e.matches(":focus-visible");
              // Resolve --focus through the CSS engine, independent of hex/rgb formatting.
              const sample=document.createElement("span");
              sample.style.color="var(--focus)";document.body.append(sample);
              const expectedColor=getComputedStyle(sample).color;sample.remove();
              return {name:e.getAttribute("aria-label")||e.textContent.trim(),href:e.getAttribute("href"),visible,style:style.outlineStyle,width:parseFloat(style.outlineWidth),color:style.outlineColor,expectedColor};
            });
            const label=JSON.stringify({width,locale,theme,route,target,state});
            assert.deepEqual({name:state.name,href:state.href},target,"incorrect keyboard focus order "+label);
            assert(state.visible,"missing :focus-visible "+label);
            assert.equal(state.style,"solid","invisible keyboard focus style "+label);
            assert(state.width>=2,"keyboard focus outline too thin "+label);
            assert.equal(state.color,state.expectedColor,"wrong keyboard focus color "+label);
            focusCount++;
            await page.keyboard.press("Tab");
          }
          focusGroups++;
        }
      }
    }
  }
  let dropdownGroups=0;
  if(!baseline){
    const trigger=".raid-dropdown-trigger",panel=".raid-dropdown-options";
    const first='.raid-dropdown-option[href="#/category/ultimate"]';
    const last='.raid-dropdown-option[href="#/category/savage"]';
    const expanded=async(expected)=>page.waitForFunction(
      x=>document.querySelector(".raid-dropdown-trigger")?.getAttribute("aria-expanded")===String(x) &&
        document.querySelector(".raid-dropdown-options")?.hidden===!x,{timeout:5000},expected);
    const active=async(sel,expected)=>{
      await page.waitForFunction((selector,value)=>document.querySelector(selector)?.getAttribute("aria-current")===value,{timeout:3000},sel,expected);
      assert.equal(await page.$eval(sel,e=>e.getAttribute("aria-current")),expected);
    };
    const panelFits=async(headerHeight)=>{
      const state=await page.$eval(panel,e=>{
        const r=e.getBoundingClientRect();
        return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:innerWidth,height:innerHeight,
          headerHeight:document.querySelector(".site-header").getBoundingClientRect().height,
          links:[...e.querySelectorAll("a")].map(a=>{const b=a.getBoundingClientRect();return {width:b.width,height:b.height}})};
      });
      assert(state.left>=0&&state.right<=state.width&&state.top>=0&&state.bottom<=state.height,JSON.stringify(state));
      assert.equal(state.headerHeight,headerHeight,"dropdown changed header height");
      assert.equal(state.links.length,2);
      assert(state.links.every(l=>l.width>=44&&l.height>=44),"dropdown hit targets");
    };
    const focused=async(sel)=>{
      await page.waitForFunction(selector=>document.activeElement===document.querySelector(selector),{timeout:3000},sel);
      const state=await page.$eval(sel,e=>{
        const s=getComputedStyle(e);
        return {active:document.activeElement===e,visible:e.matches(":focus-visible"),style:s.outlineStyle,width:parseFloat(s.outlineWidth)};
      });
      assert(state.active&&state.visible&&state.style==="solid"&&state.width>=2,JSON.stringify({sel,state}));
    };
    for(const width of [320,390,760,1440]){
      const mobile=width<1000;
      await page.setViewport({width,height:mobile?844:960,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
      for(const locale of ["tc","en"])for(const theme of ["dark","light"]){
        await open(locale,"/");await themeTo(theme);
        await page.mouse.move(4,300);
        await expanded(false);
        const headerHeight=(await metrics()).height;
        if(mobile){
          // Touch must act as a real disclosure, not rely on hover.
          await page.tap(trigger);await expanded(true);await panelFits(headerHeight);
          await page.tap(trigger);await expanded(false);
          await page.tap(trigger);await expanded(true);
          await page.touchscreen.tap(4,220);await expanded(false);
          await page.tap(trigger);await expanded(true);
          await page.tap(first);
        }else{
          // Desktop pointer can cross the contiguous trigger/panel boundary.
          await page.hover(trigger);await expanded(true);await panelFits(headerHeight);
          // A hovered disclosure must be dismissible even while focus
          // remains outside it (including body and unrelated controls).
          await page.evaluate(()=>document.activeElement?.blur());
          await page.keyboard.press("Escape");await expanded(false);
          await page.mouse.move(4,300);await page.hover(trigger);await expanded(true);
          await page.focus(".theme-toggle");
          await page.keyboard.press("Escape");await expanded(false);
          assert(await page.$eval(".theme-toggle",e=>document.activeElement===e),"Escape stole unrelated focus");
          await page.mouse.move(4,300);await page.hover(trigger);await expanded(true);
          const from=await page.$eval(trigger,e=>{const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height-2]});
          const to=await page.$eval(first,e=>{const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]});
          await page.mouse.move(...from);await page.mouse.move(...to,{steps:12});await expanded(true);
          await page.mouse.move(4,300);await expanded(false);
          await page.click(trigger);await expanded(true);await page.mouse.move(4,300);await expanded(true);
          await page.click(trigger);await expanded(false);
          await page.mouse.move(4,300);await page.hover(trigger);await expanded(true);await page.mouse.move(4,300);await expanded(false);
          await page.hover(trigger);await expanded(true);await page.click(first);
        }
        await routeIs("/category/ultimate");await expanded(false);
        assert(await page.$eval(trigger,e=>e.classList.contains("nav-current-category")));
        if(!mobile){
          // Clicking a category programmatically restores trigger focus; it
          // must not keep future pointer-only disclosures pinned open.
          await page.mouse.move(4,300);
          await page.hover(trigger);await expanded(true);
          await page.mouse.move(4,300);await expanded(false);
          await page.hover(trigger);await expanded(true);
          await page.mouse.move(4,300);await expanded(false);
          // A keyboard-focused option should remain available when the mouse leaves.
          await page.focus(".brand-lockup");await page.keyboard.press("Tab");await focused(trigger);
          await page.hover(trigger);await expanded(true);
          await page.keyboard.press("Tab");await focused(first);
          await page.mouse.move(4,300);await expanded(true);
          await page.keyboard.press("Escape");await expanded(false);
        }
        // Keyboard opens with Space, tabs through both options, and Escape
        // dismisses the disclosure and restores the trigger's visible focus.
        await page.mouse.move(4,300);
        await page.focus(".brand-lockup");await page.keyboard.press("Tab");await focused(trigger);
        await page.keyboard.press("Space");await expanded(true);await active(first,"page");
        await page.keyboard.press("Tab");await focused(first);
        await page.keyboard.press("Tab");await focused(last);
        await page.keyboard.press("Escape");await expanded(false);await focused(trigger);
        await page.keyboard.press("Enter");await expanded(true);
        await page.keyboard.press("Tab");await focused(first);await page.keyboard.press("Tab");await focused(last);
        await page.keyboard.press("Tab");await expanded(false);await focused(".workshop-nav-link");
        await page.focus(trigger);
        await page.keyboard.press("ArrowDown");await expanded(true);await focused(first);
        await page.keyboard.press("Escape");await expanded(false);await focused(trigger);
        await page.keyboard.press("ArrowUp");await expanded(true);await focused(last);
        await page.keyboard.press("Enter");await routeIs("/category/savage");await active(last,"page");await expanded(false);
        await page.focus(trigger);await focused(trigger);
        await page.keyboard.press("Enter");await expanded(true);await active(last,"page");
        await page.keyboard.press("Escape");await expanded(false);
        await open(locale,"/raid/top/p1/guide");await active(first,"location");await page.focus(trigger);
        await page.keyboard.press("Enter");await expanded(true);await active(first,"location");
        await page.keyboard.press("Escape");
        await open(locale,"/category/savage/arcadion");await active(last,"location");await page.focus(trigger);
        await page.keyboard.press("Enter");await expanded(true);await active(last,"location");
        if(screenshotDir && [390,1440].includes(width)){
          await page.mouse.move(4,300);
          await page.screenshot({path:path.join(screenshotDir,`dropdown-${locale}-${width}-${theme}.png`)});
        }
        await page.keyboard.press("Escape");await expanded(false);
        await page.click(".locale-toggle");await page.waitForFunction(l=>document.documentElement.lang===l,{},locale==="en"?"zh-Hant":"en");
        await routeIs("/category/savage/arcadion");await expanded(false);
        assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme);
        dropdownGroups++;
        console.log("PASS dropdown",width,locale,theme);
      }
    }
  }
  console.log("PASS",count,"header layout cases;",links,"real link clicks;",focusGroups,"keyboard groups;",focusCount,"individual focus indicators;",dropdownGroups,"dropdown interaction groups");
}finally{await browser?.close();server.close();}
