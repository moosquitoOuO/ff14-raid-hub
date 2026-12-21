import puppeteer from "puppeteer-core";

const base = process.env.PREVIEW_URL?.replace(/\/$/, "");
if (!base || !process.env.CHROME_PATH) throw new Error("Set PREVIEW_URL and CHROME_PATH");
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
try {
 const page = await browser.newPage();
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.goto(base + "/sims/uwu/p2-ifrit/index.html?theme=light");
 const result = await page.evaluate(() => {
  function check(ok,msg){if(!ok)throw Error(msg)}
  function choose(id,val){const e=document.querySelector(id);e.value=val;e.dispatchEvent(new Event('change'))}
  function click(sel){const e=document.querySelector(sel);if(!e)throw Error('missing '+sel);e.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
  function chooseAnswer(v){const t=steps[idx];click(t.kind==='pos'?'[data-spot="'+v+'"]':t.kind==='nail'?'[data-nail="'+v+'"]':'[data-answer="'+v+'"]')}
  check(document.documentElement.dataset.theme==='light','theme query');
  click('#theme');check(localStorage.getItem('ff14-raid-portal-theme')==='dark','theme storage');
  check(document.documentElement.scrollWidth<=innerWidth,'mobile overflow');
  const profiles=new Set();let correct=0,wrong=0,inputs=0;
  for(const r of ['MT','ST','H1','H2','D1','D2','D3','D4']){
   choose('#role',r);choose('#mode','test');
   for(let i=0;i<18;i++){
    click('#start');
    profiles.add((config.start%2)+','+(config.lanes.indexOf(config.blue))+','+config.firstHot);
    while(state==='play'){
     const t=steps[idx];
     if(t.kind==='pos'&&inputs++%3===0){
      arena.focus();
      for(let j=0;j<t.answer;j++)arena.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
      arena.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
     } else chooseAnswer(t.answer);
     check(state==='passed',r+' did not pass '+t.title);
     click('#next');correct++;
    }
    check(state==='done'&&idx===steps.length,'run not complete');
    check(destroyed===4&&hits.every(h=>h===2),'pillar awakening invariant');
   }
  }
  for(const stage of ['intro','nails','heat','dash','wrap']){
    choose('#practice',stage);choose('#role','D4');click('#start');
    const old=idx, t=steps[idx], n=t.kind==='pos'?8:t.kind==='nail'?4:t.options.length;
    chooseAnswer((t.answer+1)%n);
    check(state==='failed'&&idx===old,'wrong answer passed '+stage);
    const saved=JSON.stringify(config);click('#retry');
    check(JSON.stringify(config)===saved&&state==='play','retry did not retain pattern');wrong++;
  }
  choose('#practice','dash');choose('#mode','learn');click('#start');
  const old=idx,correctStart=steps[0].answer;
  chooseAnswer((correctStart+1)%8);check(idx===old&&state==='play'&&mistakes===1,'guided failure advanced');
  chooseAnswer(correctStart);check(state==='passed','guided recovery failed');
  let geometry=0, timed=0;
  choose('#practice','dash');choose('#mode','test');
  for(const r of ['D1','H1']){
   choose('#role',r);
   for(const start of [0,1,2,3,4,5,6,7]){
    for(let b=0;b<4;b++){
     config={start,lanes:[5,2,7,0].map(d=>md(start+d)),firstHot:1};
     config.blue=config.lanes[b];
     startSame();
     const from=md(start+(r==='H1'?4:0));
     const halfway=md(from+1), final=md(from+(b%2===0?1:2));
     const safeAxes=config.lanes.map(l=>l%4);
     check(new Set(safeAxes).size===4,'duplicate diameters');
     for(let j=0;j<4;j++){
      const [x,y]=nailPt(j);
      const theta=md(Math.round(Math.atan2(x-180,180-y)/(Math.PI/4)));
      check(theta===config.lanes[j],'mismatched pillar and clone bearing');
      geometry++;
     }
     check(config.lanes[3]===start,'wrong fourth pillar');
     chooseAnswer(from);click('#next');chooseAnswer(1);click('#next');
     chooseAnswer(md(from+2));
     check(state==='failed'&&idx===2,'second dash premature shortcut');
     startSame();
     chooseAnswer(from);click('#next');chooseAnswer(1);click('#next');
     chooseAnswer(halfway);click('#next');
     check(steps[idx].where===halfway&&steps[idx].dashAxis===1&&!steps[idx].settled,'second warning moved player backwards');
     chooseAnswer(1);click('#next');
     check(steps[idx].where===halfway&&steps[idx].settled,'interim not held');
     chooseAnswer(final);click('#next');
     check(steps[idx].where===final&&steps[idx].afterburn,'incorrect final marker');
     chooseAnswer(0);click('#next');check(state==='done','dash drill not completed');
     timed++;
    }
   }
  }
  function startSame(){window.start(false)}
  return {geometry,timed,roleCount:8,correct,wrong,profiles:profiles.size,mobile:true,keyChecks:inputs,theme:true};
 });
 console.log(result);
} finally {
 await browser.close();
}
