import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import puppeteer from 'puppeteer-core';
const base=(process.env.PREVIEW_URL||'http://127.0.0.1:4173').replace(/\/+$/,'');
const executablePath=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(existsSync);
if(!executablePath)throw Error('Set CHROME_PATH');
const browser=await puppeteer.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
  const page=await browser.newPage();
  const paths=[['/','.cinematic-home'],['/workshop','.workshop-page'],['/gallery','.gallery-page'],['/feedback','.feedback-page'],['/category/ultimate','[data-category="ultimate"] .raid-list'],['/category/savage','[data-category="savage"] .raid-list'],['/category/savage/arcadion','.series-page'],['/raid/tea','.raid-overview:not(.series-page)'],['/raid/tea/p2/guide','.guide-page']];
  for(const [width,theme] of [[1440,'dark'],[390,'light'],[320,'dark']]){
    await page.setViewport({width,height:900,isMobile:width<600,hasTouch:width<600});
    for(const [route,selector] of paths){
      await page.goto(`${base}/#${route}?theme=${theme}`,{waitUntil:'domcontentloaded'});
      await page.waitForSelector(selector);
      await page.waitForSelector('.footer-credit-editors');
      await page.waitForSelector('.footer-credit-reviewers');
      await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,{},theme);
      const expected='早八健康步道 · 編輯：霜璃娜、愛莉';
      assert.equal(await page.$eval('.footer-credit-editors', el=>el.textContent),expected,route);
      assert.equal(await page.$eval('.footer-credit-reviewers',el=>el.textContent),'攻略校對與模擬實測：Jack傑哥',route);
      assert(await page.$$eval('.footer-credits,.footer-credits > span,.site-footer a', els=>els.every(el=>{const r=el.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1;})),route+' footer credit overflow');
      assert.equal(await page.$eval('.site-footer a',el=>el.getAttribute('href')),'#/feedback');
      assert.match(await page.$eval('.site-disclaimer',el=>el.textContent),/AI.*僅供參考/);
    }
    await page.goto(`${base}/#/raid/tea/p2/sim?theme=${theme}`,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('.app-shell.sim-mode iframe.sim-frame');
    assert.equal(await page.$('.site-footer'),null,'sim mode should still omit footer');
    console.log('PASS editor credits, feedback/disclaimer and sim footer behavior',width,theme);
  }
}finally {await browser.close();}
