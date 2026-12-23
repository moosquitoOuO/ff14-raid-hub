// Maintainer-only: render the social card from an existing public group photo and
// the exact public compass SVG. No image generation, external assets or API calls.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const photo=fs.readFileSync(path.join(root,'public/gallery/memory-07-full.webp')).toString('base64');
const logo=fs.readFileSync(path.join(root,'public/favicon.svg'),'utf8').replace(/<style>[\s\S]*?<\/style>/,'');
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{
 const page=await browser.newPage();await page.setViewport({width:1200,height:630,deviceScaleFactor:1});
 await page.setContent(`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><style>
 *{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#101721}body{position:relative;font-family:'Noto Sans CJK TC','Noto Sans TC',sans-serif;color:#f6eedf;background:radial-gradient(ellipse at 10% 64%,#533424 0%,transparent 35%),radial-gradient(ellipse at 94% 23%,#23405b 0%,transparent 32%),linear-gradient(140deg,#111923,#181e29 64%,#0f151e)}
 .ambient{position:absolute;inset:90px 0 0;background-image:linear-gradient(90deg,#101721b3,#11172150,#101721b3),url(data:image/webp;base64,${photo});background-size:cover;background-position:center;filter:blur(28px);opacity:.28;transform:scale(1.08)}
 .photo{position:absolute;width:936px;height:auto;left:132px;top:96px;box-shadow:0 6px 27px #03081099;border:1px solid #ba945c80;display:block}
 .heading{position:absolute;top:9px;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:18px;z-index:2}
 .logo{height:75px;width:75px;color:#e4ba6b;filter:drop-shadow(0 0 12px #e4ba6b2b);flex:none}.logo svg{height:100%;width:100%}
 .title{display:flex;flex-direction:column;gap:1px}.title strong{font-size:48px;line-height:1.16;font-weight:700;letter-spacing:1.5px;text-shadow:0 3px 8px #0a1018}.title span{font-size:23px;line-height:1.34;font-weight:500;letter-spacing:.75px;color:#dcc8a8}
 </style></head><body><div class="ambient"></div><img class="photo" alt="" src="data:image/webp;base64,${photo}"><div class="heading"><div class="logo">${logo}</div><div class="title"><strong>早八健康步道</strong><span>FF14｜絕本・零式攻略與模擬器</span></div></div></body></html>`,{waitUntil:'load'});
 await page.evaluate(async()=>{await document.fonts.ready;await document.querySelector('.photo').decode()});
 const output=path.join(root,'public/social-preview.jpg');await page.screenshot({path:output,type:'jpeg',quality:89});console.log(`Saved ${output} (${fs.statSync(output).size} bytes)`);
}finally{await browser.close()}
