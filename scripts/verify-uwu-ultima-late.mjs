import puppeteer from "puppeteer-core";
import assert from 'node:assert/strict';
const BASE = process.env.PREVIEW_URL?.replace(/\/$/, "");
if (!BASE || !process.env.CHROME_PATH) throw new Error("Set PREVIEW_URL and CHROME_PATH");
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const url=BASE+'/sims/uwu/p5-ultima-late/index.html?theme=light';
 const read=id=>page.$eval('#'+id,el=>el.textContent);
 const answer=async (spot,action)=>{await page.click(`[data-zone="${spot}"]`);await page.click(`[data-action="${action}"]`);await page.click('#confirm');};
 await page.goto(url);
 assert.equal(await page.$eval('html',x=>x.dataset.theme),'light');
 await page.select('#sample','0');await page.click('#start');
 assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('data-zone')),'west');
 await page.keyboard.press('ArrowRight');
 assert.notEqual(await page.evaluate(()=>document.activeElement.getAttribute('data-zone')),'west');
 assert.match(await read('pick'),/站位：(?!未選)/);
 await answer('east','volley');
 assert.match(await read('result'),/站位未通過/); assert.match(await read('status'),/^1／/);
 await page.$eval('[data-zone="west"]', x=>x.focus()); await page.keyboard.press('Enter');
 const volley=await page.$eval('[data-action="volley"]',x=>x.textContent[0]);
 await page.keyboard.press(volley); await page.keyboard.press('Space');
 assert.match(await read('status'),/^2／/);
 await page.click('[data-value="sup"]'); await page.click('[data-value="D3"]');
 await answer('mid','hold'); await answer('mid','mit');
 await answer('mid','heal'); assert.match(await read('result'),/工作未通過/);
 await answer('mid','wait');
 await answer('a','move'); assert.match(await read('result'),/被關隊員必須等救/);
 await answer('mid','wait');
 await answer('d','free'); assert.match(await read('result'),/被關的人須等/);
 await answer('mid','wait'); await answer('d','stack'); await answer('mid','return');
 assert.match(await read('status'),/完成/);
 await page.click('#theme'); assert.equal(await page.$eval('html',x=>x.dataset.theme),'dark');
 const fastAnswer=(spot,act)=>page.evaluate(({spot,act})=>{
    document.querySelector(`[data-zone="${spot}"]`).dispatchEvent(new MouseEvent('click',{bubbles:true}));
    document.querySelector(`[data-action="${act}"]`).click();
    document.getElementById('confirm').click();
   },{spot,act});
 let passes=0; const opening=[];
 for(const sample of ['0','1','2']){
  await page.select('#sample',sample); await page.click('[data-value="all"]');
  for(const role of ['MT','ST','H1','H2','D1','D2','D3','D4']){
   await page.click(`[data-value="${role}"]`);
   for(let n=0;n<44 && (await read('status')).includes('／');n++){
    const key=await page.$eval('.zone.hint',el=>el.dataset.zone);
    const text=(await read('why')).match(/｜(.+)。$/)?.[1];
    const act=await page.$$eval('#actions button',(buttons,text)=>buttons.find(b=>b.textContent.slice(3)===text)?.dataset.action,text);
    assert.ok(act,`${role} sample ${sample}: ${text}`);
    if(role==="H1"&&sample==="0"&&await read("status").then(x=>x.includes("看見第二條"))){
     assert.deepEqual([key,act],["south","shieldLine"]);
     await fastAnswer("north","shieldLine");assert.match(await read("result"),/站位未通過/);
     // Reset the attempted error without losing the next scenario's coverage.
   }
   const title=await read("status");
   if(role==="MT"&&sample==="0")opening.push(title);
   if(role==="D3" && sample==="0" && title.includes("第二輪地板・第一個風神甜甜圈")){
     assert.deepEqual([key,act],["east","near"]);
     await fastAnswer("south","leave");assert.match(await read("result"),/站位未通過.*工作未通過/);
   }
   if(["H1","H2","D2","D4"].includes(role) && sample==="0" && title.includes("同時躲第三輪地板")){
     assert.deepEqual([key,act],["west","avoid"]);
     await fastAnswer("north","avoid");assert.match(await read("result"),/站位未通過/);
   }
   if(role==="ST" && sample==="0" && title.includes("間場甜甜圈結束")){
     assert.deepEqual([key,act],["b","offtank"]);
   }
   if(role==="H1" && sample==="0" && title.includes("綠球④")){
     assert.deepEqual([key,act],["south","selfShield"]);
   }
   if(role==="H1" && sample==="0" && title.includes("羽雨尚未叫")){
     assert.deepEqual([key,act],["south","holdRain"]);
     await fastAnswer("north","return");assert.match(await read("result"),/站位未通過.*工作未通過/);
   }
   if(role==="H1" && sample==="0" && title.includes("羽雨叫聲・先移位")){
     assert.deepEqual([key,act],["south","evadeRain"]);
   }
   if(role==="MT" && (sample==="0"||sample==="1") && title.includes("土神第一段")){
     assert.deepEqual([key,act],[sample==="0"?"nwest":"neast","move"]);
   }
   if(role==="MT" && sample==="0" && title.includes("不可見的第二段")){
     assert.deepEqual([key,act],["nwest","holdDodge"]);
     await fastAnswer("neast","move");assert.match(await read("result"),/站位未通過.*工作未通過/);
   }
   if(role==="H2" && sample==="1" && title.includes("土神第一段")){
     assert.deepEqual([key,act],["swest","move"]);
   }
   if(sample==="0" && (role==="MT"||role==="H1") && title.includes("沖拳已結算・風神甜甜圈")){
     assert.deepEqual([key,act],[role==="MT"?"northInnerW":"southInnerE","inside"]);
     await fastAnswer(role==="MT"?"north":"south","inside");assert.match(await read("result"),/站位未通過/);
   }
   if(role==="MT" && sample==="0" && title.includes("綠球③")){
     assert.deepEqual([key,act],["intercept","intercept"]);
     await fastAnswer("green","camp");assert.match(await read("result"),/站位未通過.*工作未通過/);
   }
   if(role==="MT" && sample==="0" && title.includes("第一站・第 2 顆")){
     assert.deepEqual([key,act],["ne","orb2"]);
     await fastAnswer("ne","doneOne");assert.match(await read("result"),/工作未通過/);
   }
   if(role==="MT" && sample==="0" && title.includes("去剩下的一組之前")){
     assert.deepEqual([key,act],["ne","recover"]);
   }
   await fastAnswer(key,act);
   }
   assert.match(await read('status'),/完成/);assert.match(await read('result'),sample==="0"&&role==="MT"?/4 次判定錯誤/:sample==="0"&&role==="H1"?/4 次判定錯誤/:sample==="0"&&["D3","H2","D2","D4"].includes(role)?/1 次判定錯誤/:/0 次判定錯誤/);passes++;
  }
 }
 const openingText=opening.join("\n");
 assert.match(openingText,/第一輪地板[\s\S]*火球分攤[\s\S]*第二輪地板・第一個風神甜甜圈[\s\S]*第一次中高壓・綠球①・同時躲第三輪地板/);
 assert.match(openingText,/不可見的第二段沖拳[\s\S]*綠球③・看球移動[\s\S]*沖拳已結算・風神甜甜圈[\s\S]*看見第二條中高壓/);
 assert.match(openingText,/熱風消失・先躲間場甜甜圈[\s\S]*間場甜甜圈結束・二仇雷射/);
 await page.click('#hint');await page.click('#reset');
 assert.equal(await page.$$('.zone.hint').then(a=>a.length),0);
 assert.equal(await read('why'),'');
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.goto(url);await page.click("#start");
 const box=await page.$eval('svg',el=>[el.getBoundingClientRect().width,document.documentElement.scrollWidth,window.innerWidth]);
 assert.ok(box[0]>0&&box[1]<=box[2],JSON.stringify(box));
 await page.tap('[data-zone="west"]'); assert.match(await read('pick'),/王前西/);
 assert.deepEqual(errors,[]);
 console.log('Chromium: 24 complete role/scenario runs; wrong position, wrong action, jail lock/release, key/arrow/Space, theme, hints-off, and mobile touch passed.');
}finally{await browser.close();}
