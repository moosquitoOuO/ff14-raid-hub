/**
 * Real portal iframe test: shared shell shape, live theme sync without reload, mobile
 * configuration accessibility, and the unchanged 1211 canvas keyboard controls.
 */
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base=(process.env.PREVIEW_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const chrome=process.env.CHROME_PATH||'/usr/bin/chromium';
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-gpu']});
const phases=[
 ['p1','#roles button','button#theme'],
 ['p15','.grp .pill','button[aria-label="切換深淺色"]'],
 ['p2','#rolePills button','#themeBtn'],
 ['p3','#actor','#theme'],
 ['p4','[data-testid="slot-H1"]','[data-testid="btn-theme"]']
];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function layout(frame,mobile){
 const p=await frame.evaluate(()=>{
  const board=document.querySelector('canvas,#arenaSvg'), hud=document.querySelector('.left-panel,.side-dock,.sidebar,.p4-side');
  const m=document.querySelector('.sim-main,main,.p4-main'); const b=board.getBoundingClientRect(), h=hud.getBoundingClientRect();
  return {title:document.querySelector('.tea-shell-heading h1')?.textContent,theme:document.documentElement.dataset.theme,
    bg:getComputedStyle(document.body).backgroundColor,native:board.getAttribute('width')||board.getAttribute('viewBox'),
    w:b.width,h:b.height,y:b.y,bottom:b.bottom,left:b.x,right:b.right,hudLeft:h.x,hudTop:h.y,outer:innerWidth,
    viewHeight:innerHeight,scrollWidth:document.documentElement.scrollWidth,columns:getComputedStyle(m).gridTemplateColumns};
 });
 assert.match(p.title,/^TEA · P/);assert.ok(p.native);assert.ok(Math.abs(p.w-p.h)<=2,JSON.stringify(p));
 assert.ok(p.w>= (mobile?260:300),JSON.stringify(p));
 assert.ok(p.scrollWidth<=p.outer+1,JSON.stringify(p));
 assert.ok(p.left>=0&&p.right<=p.outer+1,JSON.stringify(p));
 if(mobile){assert.ok(p.hudTop>p.bottom,JSON.stringify(p));assert.ok(p.bottom<=p.viewHeight+1,JSON.stringify(p));}
 else {assert.ok(p.hudLeft>=p.right,JSON.stringify(p));assert.ok(p.bottom<=p.viewHeight+2,JSON.stringify(p));}
 return p;
}
try{
 for(const [phase,roleSel,themeSel] of phases){
  const page=await browser.newPage();const errs=[];page.on('pageerror',e=>errs.push(String(e)));
  try{
   await page.setViewport({width:1440,height:900});
   await page.goto(base+'/#/raid/tea/'+phase+'/sim');const iframe=await page.waitForSelector('iframe.sim-frame');
   let f=await iframe.contentFrame();await f.waitForSelector('canvas,#arenaSvg',{visible:true});await sleep(100);
   const old=await layout(f,false);assert.equal(old.bg,old.theme==='light'?'rgb(246, 240, 228)':'rgb(15, 18, 24)');
   // Parent portal theme toggles should recolor the existing iframe without recreating its document.
   const originalURL=f.url();await f.evaluate(()=>document.documentElement.dataset.styleProbe='kept');
   await page.click('.theme-toggle');
   await f.waitForFunction(t=>document.documentElement.dataset.theme!==t,{},old.theme);
   assert.equal(f.url(),originalURL);assert.equal(await f.$eval('html',e=>e.dataset.styleProbe),'kept');
   const changed=await layout(f,false);assert.equal(changed.bg,changed.theme==='light'?'rgb(246, 240, 228)':'rgb(15, 18, 24)');
   // P15 has no public engine hooks: inspect the human actor's cyan ring on the actual canvas.
   if(phase==='p15'){
    await f.click('.grp .pill:nth-child(3)');
    assert.equal(await f.$eval('.grp .pill:nth-child(3)',b=>b.getAttribute('aria-pressed')),'true');
    await f.click('.ready-overlay button');await f.waitForFunction(()=>!document.querySelector('.ready-overlay'));
    const actor=()=>f.$eval('canvas',c=>{
      const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,x=0,y=0;
      for(let k=0;k<p.length;k+=4)if(p[k]===57&&p[k+1]===208&&p[k+2]===255){n++;const q=k/4;x+=q%c.width;y+=Math.floor(q/c.width);}
      return {x:x/n,y:y/n,n};
    });
    const before=await actor();assert.ok(before.n>10,before.n);
    await page.keyboard.down('d');await sleep(350);await page.keyboard.up('d');
    const after=await actor();assert.ok(after.x>before.x+10,JSON.stringify({before,after}));
    await page.keyboard.press('q');await f.waitForFunction(()=>document.querySelector('.chips')?.textContent.includes('防擊退'));
    await page.keyboard.press('Space');await f.waitForSelector('.ready-overlay',{visible:true});
    await sleep(150);const timer=await f.$eval('.arena-info .mono',n=>n.textContent);
    await sleep(200);assert.equal(await f.$eval('.arena-info .mono',n=>n.textContent),timer);
    await page.keyboard.press('r');await f.waitForFunction(()=>document.querySelector('.arena-info .mono')?.textContent.includes('時間 0.0 秒'));
    console.log('P1.5: independently verified rendered actor movement, number selection, Q, Space pause, R reset');
   }
   await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});f=await (await page.waitForSelector("iframe.sim-frame")).contentFrame();await f.waitForSelector("canvas,#arenaSvg",{visible:true});await f.evaluate(()=>window.scrollTo(0,0));await sleep(100);
   // Re-evaluate after mobile viewport resize; mobile input is collapsed until explicitly opened.
   assert.equal(await f.$eval('#tea-settings-open',e=>e.checked),false);
   const mob=await layout(f,true);assert.ok(mob.w>350);
   await f.click('.tea-settings-switch');await f.waitForSelector(roleSel,{visible:true});await f.waitForSelector(themeSel,{visible:true});
   assert.equal(await f.$eval('#tea-settings-open',e=>e.checked),true);
   assert.equal(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   // Clicking theme through the mobile settings should still work.
   await f.click(themeSel);await f.waitForFunction(t=>document.documentElement.dataset.theme!==t,{},mob.theme);
   await f.click('.tea-settings-switch');await f.waitForSelector(roleSel,{hidden:true});
   await f.evaluate(()=>window.scrollTo(0,0));await layout(f,true);
   assert.deepEqual(errs,[]);
   console.log(phase,'desktop 2-col / full square arena, light/dark without reload, mobile expanded/collapsed settings, no overflow');
  }finally{await page.close();}
 }
}finally{await browser.close();}
