/* Shared TEA presentation adapter. Existing controls remain the authoritative state
 * and all actions call their original handlers; no alternate simulation engine. */
(() => {
  const phase = document.body.dataset.teaShell, $ = (s, root=document) => root.querySelector(s), $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const headings = {
    p1:['P1 活水・小怪無視','選擇職能與水柱方向，隊友依分工行動。WASD／方向鍵或觸控走位；Q 職能技能、E 減傷、X 爆發。'],
    p15:['P1.5 骰子・1211','上方＝頭方向。觀察爆炸及骰號，WASD／方向鍵走位，J／L 轉身、Q 防擊退、E 疾跑。'],
    p2:['P2 雙體・SEP 改 D找TH','選擇職能、練習段與三傳打法，依飛彈、傳毒及分攤時序判定。WASD／方向鍵或點擊移動。'],
    p3:['P3 本體・斷絕 34 固定','選擇練習段、角色、骰號及變體。WASD／方向鍵或觸控走位；J／L 轉身、Q 防擊退、E 疾跑。'],
    p4:['P4 完美亞歷山大・魚子醬','選擇練習段、職能及點名。WASD／方向鍵或觸控走位；E／Esc 收刀、Shift 疾跑、Space 跳躍。']
  };
  const text = (s) => ($(s)?.textContent??'').trim().replace(/\s+/g,' ');
  const visible = (n) => !!n && !n.hidden && n.style.display!=='none';
  const pressed = n=>n?.getAttribute('aria-pressed')==='true';
  const click = s => {const n=$(s);if(n&&!n.disabled)n.click();};
  const KEY = {w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD',j:'KeyJ',l:'KeyL',q:'KeyQ',e:'KeyE',f:'KeyF',x:'KeyX',' ':'Space',Shift:'ShiftLeft'};
  let board, readout, controls, config = [];
  const focusBoard = (show=false) => {board.tabIndex=0;board.focus({preventScroll:true});if(show&&innerWidth<=700)board.scrollIntoView({block:'nearest'});};
  const key = (k,down) => board.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:k,code:KEY[k]||k,bubbles:true,cancelable:true}));
  const create=(tag,attr={},content='')=>{let n=document.createElement(tag);for(const [k,v] of Object.entries(attr))n.setAttribute(k,v);if(content)n.textContent=content;return n;};
  const changeSource=(s,v)=>{ const n=$(s);if(!n||n.value===v)return; const proto=n.tagName==='INPUT'?HTMLInputElement.prototype:HTMLSelectElement.prototype;
    Object.getOwnPropertyDescriptor(proto,'value').set.call(n,v); n.dispatchEvent(new Event('change',{bubbles:true})); };
  const sourceSelect = (label,id,source,available=()=>true)=>({
    label,id,available,opts:()=>[...($(source)?.options||[])].map(o=>[o.value,o.textContent]),value:()=>$(source)?.value,change:v=>changeSource(source,v)
  });
  const buttonSelect=(label,id,source,valueOf=(n)=>n.textContent.trim(),labelOf=n=>n.textContent.trim(),available=()=>true)=>({
    label,id,available,opts:()=> $$(source).map(n=>[valueOf(n),labelOf(n)]),
    value:()=>{let n=$$(source).find(pressed);return n?valueOf(n):undefined;},
    change:v=> $$(source).find(n=>valueOf(n)===v)?.click()
  });
  const customSelect=(label,id,opts,value,change,available=()=>true)=>({label,id,opts:()=>opts,value,change,available});
  const modeOptions=[['guide','練習（有提示）'],['challenge','正式挑戰（無提示）'],['demo','自動示範']];
  const spec={
    p1:()=>{
      config=[buttonSelect('職能','role','#roles button'),sourceSelect('水柱方位','pattern','#pattern'),
        buttonSelect('模式','mode','#modes button',n=>n.dataset.mode,n=>({guide:'練習（有提示）',challenge:'正式挑戰（無提示）',demo:'自動示範'}[n.dataset.mode]||n.textContent))];
    },
    p15:()=>{
      config=[buttonSelect('骰號','role','.grp .pill',n=>n.textContent.trim(),n=>n.textContent.trim()+' 號'),
        sourceSelect('爆炸模式','pattern','select[aria-label="爆炸模式"]'),
        customSelect('模式','mode',modeOptions,()=>pressed($('.sim-topbar button[title^="示範模式"]'))?'demo':pressed($('.segmented button:nth-child(2)'))?'challenge':'guide',v=>{
          const d=$('.sim-topbar button[title^="示範模式"]');
          if(v==='demo'){if(pressed($('.segmented button:nth-child(2)')))click('.segmented button:nth-child(1)');if(!pressed(d))d.click();}
          else { if(pressed(d))d.click();click(v==='guide'?'.segmented button:nth-child(1)':'.segmented button:nth-child(2)');}
        }),sourceSelect('速度','speed','select[aria-label="速度"]'),
        customSelect('轉向方式','facing',[['keys','J／L 轉向'],['mouse','滑鼠轉向']],()=> pressed($('.control-dock button[title^="預設關"]'))?'mouse':'keys',v=>{let n=$('.control-dock button[title^="預設關"]');if(pressed(n)!==(v==='mouse'))n.click();})];
    },
    p2:()=>{
      config=[buttonSelect('職能','role','#rolePills button',n=>n.dataset.role),sourceSelect('練習段','checkpoint','#stageJumpSelect',()=>$('#modeSelect').value==='practice'),
        buttonSelect('三傳打法','variant','#pass3Seg button',n=>n.dataset.pass3,n=>n.dataset.pass3==='dps_to_tn'?'D 找 TH（本站預設）':'疫苗找毒（替代打法）'),
        customSelect('模式','mode',[['guide','分段練習'],['challenge','正式挑戰（無提示）'],['demo','自動示範']],()=>pressed($('#demoBtn'))?'demo':$('#modeSelect').value==='challenge'?'challenge':'guide',v=>{
          if(v==='demo'){if($('#modeSelect').value!=='practice')click('#modeSeg button[data-mode="practice"]');if(!pressed($('#demoBtn')))click('#demoBtn');}
          else{if(pressed($('#demoBtn')))click('#demoBtn');click('#modeSeg button[data-mode="'+(v==='guide'?'practice':'challenge')+'"]');}
        }),buttonSelect('速度','speed','#speedSeg button',n=>n.dataset.speed,n=>n.textContent,()=>$('#modeSelect').value==='practice')];
    },
    p3:()=>{config=[sourceSelect('練習段','checkpoint','#drill'),sourceSelect('職能','role','#actor'),sourceSelect('骰號','number','#number'),sourceSelect('變體','pattern','#pattern'),
      customSelect('模式','mode',modeOptions,()=>pressed($('#demo'))?'demo':pressed($('#challenge'))?'challenge':'guide',v=>click('#'+(v==='guide'?'guided':v)))];},
    p4:()=>{config=[buttonSelect('練習段','checkpoint','.p4-pills button',n=>n.dataset.testid.replace('tab-','')),
      buttonSelect('職能','role','button[data-testid^="slot-"]',n=>n.dataset.testid.replace('slot-','')),
      sourceSelect('點名／變體','pattern','[data-testid="role-select"]',()=>!!$('[data-testid="role-select"]')),
      sourceSelect('牢籠順位','prison','[data-testid="prison-select"]',()=>!!$('[data-testid="prison-select"]')),
      customSelect('模式','mode',modeOptions,()=>pressed($('[data-testid="btn-demo"]'))?'demo':pressed($('[data-testid="btn-hints-off"]'))?'challenge':'guide',v=>click('[data-testid="'+({guide:'btn-hints',challenge:'btn-hints-off',demo:'btn-demo'}[v])+'"]')),
      customSelect('速度','speed',[['1.0','1.0×'],['0.7','0.7×']],()=>$('[data-testid="btn-speed"]').dataset.speed,v=>{if($('[data-testid="btn-speed"]').dataset.speed!==v)click('[data-testid="btn-speed"]');})];}
  };
  const actions={
    p1:{start:'#start',retry:'#reset',pause:'#pause',skills:['#skill','#mit','#burst'],theme:'#theme'},
    p15:{start:'.ready-overlay button',retry:'.sim-topbar > button:last-child',pause:'.control-dock > button:first-child',skills:[],theme:'.sim-topbar button[aria-label="切換深淺色"]'},
    p2:{start:'#startChallengeBtn',retry:'#retryStageBtn',pause:'#pauseBtn',skills:['#actionShieldBtn','#actionMitBtn','#actionTankMitBtn'],theme:'#themeBtn'},
    p3:{start:'#start',retry:'#retry',pause:'#pause',skills:['#kb','#sprint','#lb'],theme:'#theme'},
    p4:{start:'[data-testid="btn-start"]',retry:'[data-testid="btn-restart"]',pause:'[data-testid="btn-pause"]',skills:['[data-testid="btn-aa"]','[data-testid="btn-jump"]','[data-testid="btn-sprint"]','[data-testid="btn-prison-jump"]'],theme:'[data-testid="btn-theme"]'}
  }[phase];
  function status() {
    const roleConfig=config.find(x=>x.id==='role'),r=roleConfig?.value()??'';
    const roster=()=>roleConfig.opts().map(([id,label])=>({id:phase==='p15'?label:id,detail:'—',you:id===r}));
    if(phase==='p1'){
      const s=window.__TEA_P1_STATE__?.();return{mechanic:text('#phase'),time:text('#timer'),brief:text('#cue'),note:text('#status')+'　'+text('#chips'),elapsed:s?.t/70,ready:s?.state==='ready',paused:s?.state==='paused',ended:['passed','failed'].includes(s?.state),party:Object.entries(s?.actors||{}).map(([id,a])=>({id,detail:[a.water>s.t?'水弱':'',a.exhaust?'蒸氣 '+a.exhaust:'',a.mit>s.t?'減傷':''].filter(Boolean).join('・')||'正常',you:id===r}))};
    }
    if(phase==='p15'){
      const tm=text('.arena-info > span:first-child'),n=Number(tm.match(/時間\s*([\d.]+)/)?.[1]),overlay=text('.ready-overlay .ttl');
      return {mechanic:text('.arena-info > span:nth-child(2)')||'準備就緒',time:tm,brief:text('.side-dock .cue')||'查看結果與判定紀錄。',note:text('.side-dock .chips'),elapsed:n/32.7,ready:overlay==='準備就緒',paused:overlay==='已暫停',ended:!!$('.side-dock .result'),party:roster(),partyCaption:'骰號名單 · 其他人狀態依場上圖示'};
    }
    if(phase==='p2'){
      const s=window.__TEA_SIM__?.getState();const party=$$('#partyList .party-row').map(n=>({id:textWithin(n,'.role-chip'),detail:textWithin(n,'.buff-list'),you:n.classList.contains('is-player')}));
      return {mechanic:text('#stageTitle'),time:text('#stageBadge')+'・剩餘 '+text('#timerValue'),brief:text('#stagePrompt')||(s?.mode==='practice'&&$('#hintToggle')?.checked?text('#practiceHintBox'):'依目前讀條與點名處理。'),note:[...$('#selfStatus').children].map(n=>n.textContent.trim()).join('・'),cast:[text('#bjCastText'),text('#ccCastText')].filter(x=>x&&x!=='待機').join(' ／ '),elapsed:s?.stageDuration>0?1-s.timer/s.stageDuration:undefined,ready:s?.waitingStart,paused:s?.paused,ended:s?.ended,party};
    }
    if(phase==='p3'){
      const s=window.__TEA_P3__?.snapshot(), [n,d]=text('#progress').match(/[\d.]+/g)?.map(Number)??[];
      return {mechanic:text('#mechanic'),time:text('#progress'),brief:text('#cue'),note:text('#selection')+(visible($('#hint'))?'　'+text('#hint'):''),elapsed:n/d,ready:!s?.playing&&!s?.done,paused:s?.paused,ended:s?.done,party:(s?.actors||[]).map((a,i)=>({id:['MT','ST','H1','H2','D1','D2','D3','D4'][i],detail:s?.phase==='wormhole'&&s.time<8.4?'準備中':(a.status||'正常'),you:i===s?.role}))};
    }
    const c=$('[data-testid="arena-canvas"]'),meter=$('[data-testid="cast-bar"] > div:nth-child(2) > div');
    return {mechanic:c?.dataset.phase||'準備就緒',time:(Number(c?.dataset.simTime)||0).toFixed(1)+'s ・ '+text('[data-testid="cast-bar"] > div:first-child'),brief:text('[data-testid="guide-text"]')||(pressed($('[data-testid="btn-hints-off"]'))?'正式挑戰：自行判讀機制。':'依點名與場地提示處理。'),note:text('[data-testid="role-text"]')+'　'+text('[data-testid="motion-badge"]'),elapsed:parseFloat(meter?.style.width)/100,ready:c?.dataset.started==='0',paused:pressed($('[data-testid="btn-pause"]'))||text('[data-testid="btn-pause"]')==='繼續',ended:c?.dataset.outcome!=='playing',party:roster(),partyCaption:'隊伍職能 · 其他人點名依場上圖示'};
  }
  function textWithin(n,s){return ($(s,n)?.textContent||'').trim().replace(/\s+/g,' ');}
  function updateControls(){
    for(const item of config){
      item.wrap.hidden=!item.available();if(item.wrap.hidden)continue;
      const opts=item.opts(), signature=JSON.stringify(opts);
      if(item.signature!==signature){item.select.replaceChildren(...opts.map(([v,l])=>create('option',{value:v},l)));item.signature=signature;}
      const v=item.value();if(v!==undefined&&item.select.value!==v&&document.activeElement!==item.select)item.select.value=v;
    }
    const seed=$('#seedInput');if(seed&&document.activeElement!==$('#tea-seed'))$('#tea-seed').value=seed.value;
  }
  function makeButton(label,action,cls='',showBoard=false){
    const n=create('button',{type:'button',class:cls},label);n.addEventListener('click',()=>{action();focusBoard(showBoard);setTimeout(update,0);});return n;
  }
  function holdButton(k,l,label){
    const b=create('button',{type:'button','aria-label':label},l);
    b.addEventListener('pointerdown',e=>{e.preventDefault();focusBoard();b.setPointerCapture(e.pointerId);key(k,true);});
    for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])b.addEventListener(type,()=>key(k,false));
    b.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();key(k,true);}});
    b.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();key(k,false);}});
    return b;
  }
  function update(){
    if(!board?.isConnected)return;
    updateControls();const s=status(), t=(id,value)=>{let n=$('#'+id);if(n.textContent!==value)n.textContent=value;};
    t('tea-mechanic',s.ready?'準備就緒':s.mechanic||'準備就緒');t('tea-time',s.time||'尚未開始');t('tea-brief',s.brief||headings[phase][1]);t('tea-note',s.note||'');t('tea-casts',s.cast||'');$('#tea-casts').hidden=!s.cast;
    const mobile=$('#tea-mobile-current');const mt=(s.ready?'準備就緒':s.mechanic)+' · '+(s.time||'');if(mobile.textContent!==mt)mobile.textContent=mt;
    const logSelector={p1:'#log',p15:'.side-dock .logbox',p2:'#eventLog',p3:'#log',p4:'[data-testid="event-log"]'}[phase];const sourceLog=$(logSelector);const records=[...sourceLog?.children||[]].slice(0,5).map(n=>n.textContent.trim()).filter(l=>l&&!l.includes('按「開始」後顯示'));const log=$('#tea-recent-log'),ls=JSON.stringify(records);if(log.dataset.sig!==ls){log.dataset.sig=ls;log.replaceChildren(...records.map(x=>create('li',{},x)));}$('#tea-log-wrap').hidden=!records.length;
    const p=$('#tea-progress');
    if(Number.isFinite(s.elapsed)){p.hidden=false;p.value=Math.max(0,Math.min(1,s.elapsed));} else p.hidden=true;
    const party=$('#tea-party'),sig=JSON.stringify(s.party);party.hidden=!s.party?.length;const caption=$('#tea-party-caption');caption.hidden=!s.partyCaption;if(caption.textContent!==(s.partyCaption||''))caption.textContent=s.partyCaption||'';
    if(party.dataset.sig!==sig){party.dataset.sig=sig;party.replaceChildren(...(s.party||[]).map(a=>{const n=create('div',{class:'actor'+(a.you?' is-you':'')});n.append(create('b',{},a.id+(a.you?' · 你':'')),create('span',{},a.detail));return n;}));}
    document.body.dataset.teaRun=s.ready?'ready':s.paused?'paused':s.ended?'ended':'running';
    const start=$('#tea-start');start.disabled=!s.ready&&!s.paused;start.textContent=s.paused?'繼續':'開始練習';
    const pause=$('#tea-pause');pause.disabled=s.ready||s.ended||$(actions.pause)?.disabled||false;pause.textContent=s.paused?'繼續':'暫停';
    const retry=$('#tea-retry');retry.textContent=phase==='p2'?'重試本段':'重新開始';
    for(const button of $$('button[data-source]')){const source=$(button.dataset.source);button.hidden=!visible(source);button.disabled=!source||source.disabled; if(source){const l=source.textContent.trim().replace(/\s+/g,' ');if(button.textContent!==l)button.textContent=l;}}
  }
  function init(){
    board=$('canvas,#arenaSvg');const side=$('.left-panel,.side-dock,.sidebar,.p4-side');
    if(!board||!side){setTimeout(init,16);return;}
    spec[phase]();document.body.dataset.teaNative='ready';
    const header=$('.tea-shell-heading');header.replaceChildren(create('h1',{},'TEA · '+headings[phase][0]+' 模擬器'),create('p',{},headings[phase][1]));
    controls=create('div',{class:'tea-controls',role:'group','aria-label':'練習設定'});header.after(controls);
    for(const c of config){
      const label=create('label',{for:'tea-'+c.id},c.label), sel=create('select',{id:'tea-'+c.id});label.append(sel);controls.append(label);c.select=sel;c.wrap=label;if(!['role','mode'].includes(c.id))label.dataset.extra='';
      sel.addEventListener('change',()=>{c.change(sel.value);setTimeout(update,0);});
    }
    if(phase==='p2'){
      const seed=create('input',{id:'tea-seed',type:'number',min:'0',max:'4294967295',placeholder:'隨機',inputmode:'numeric'}),label=create('label',{for:'tea-seed'},'種子');label.append(seed);controls.append(label);label.dataset.extra='';
      seed.addEventListener('change',()=>{changeSource('#seedInput',seed.value);});
      const reroll=makeButton('換種子',()=>{changeSource('#seedInput',String(Math.floor(Math.random()*4294967296)));});reroll.dataset.extra='';controls.append(reroll);
      const check=create('input',{type:'checkbox',id:'tea-hints'}),checkLabel=create('label',{class:'tea-check',for:'tea-hints'});check.checked=$('#hintToggle').checked;check.addEventListener('change',()=>{const src=$('#hintToggle');src.checked=check.checked;src.dispatchEvent(new Event('change',{bubbles:true}));});checkLabel.append(check,document.createTextNode('練習提示'));checkLabel.dataset.extra='';controls.append(checkLabel);
      setInterval(()=>{checkLabel.hidden=$('#modeSelect').value!=='practice';check.checked=$('#hintToggle').checked;},200);
    }
    if(phase==='p3'){const b=makeButton('重新抽籤',()=>click('#reroll'));b.dataset.extra='';controls.append(b);}
    if(window===window.top){const b=makeButton('切換主題',()=>click(actions.theme));b.dataset.extra='';controls.append(b);}
    const more=create('button',{type:'button',class:'tea-more','aria-expanded':'false'},'更多練習設定');more.addEventListener('click',()=>{const open=more.getAttribute('aria-expanded')!=='true';more.setAttribute('aria-expanded',String(open));more.textContent=open?'收起練習設定':'更多練習設定';controls.dataset.expanded=String(open);});controls.append(more);
    readout=create('section',{class:'tea-readout','aria-label':'練習資訊'});
    readout.append(create('p',{id:'tea-brief'}),create('p',{id:'tea-mechanic'}),create('progress',{id:'tea-progress',max:'1','aria-label':'機制進度'}),create('p',{id:'tea-time'}),create('p',{id:'tea-casts',hidden:''}),create('p',{id:'tea-note'}),create('p',{id:'tea-party-caption',hidden:''}),create('div',{id:'tea-party',class:'party-status','aria-label':'八人狀態'}));
    const run=create('div',{class:'tea-controls tea-run'});
    const start=makeButton('開始練習',()=>{if(status().paused)click(actions.pause);else click(actions.start);},'tea-primary',true);start.id='tea-start';
    const retry=makeButton('重新開始',()=>click(actions.retry),'',true);retry.id='tea-retry';
    const pause=makeButton('暫停',()=>click(actions.pause));pause.id='tea-pause';run.append(start,retry,pause);readout.append(run);
    const skills=create('div',{class:'tea-controls',id:'tea-skills','aria-label':'機制技能'});
    for(const s of actions.skills){const b=makeButton('',()=>click(s));b.dataset.source=s;skills.append(b);}
    if(phase==='p15')for(const [k,l] of [['q','Q 防擊退'],['e','E 疾跑']])skills.append(makeButton(l,()=>{key(k,true);key(k,false);}));
    readout.append(skills);
    if(['p15','p3'].includes(phase)){const facing=create('div',{class:'tea-face-controls','aria-label':'按住原地轉向'});facing.append(create('span',{},'原地轉向（按住）'),holdButton('j','← J','向左轉身'),holdButton('l','L →','向右轉身'));readout.append(facing);}
    const logWrap=create('div',{id:'tea-log-wrap',hidden:''});logWrap.append(create('b',{},'最近判定'),create('ol',{id:'tea-recent-log'}));readout.append(logWrap);
    const details=create('button',{type:'button','aria-expanded':'false'},'詳細狀態與完整紀錄');details.addEventListener('click',()=>{const open=document.body.dataset.teaDetails!=='open';document.body.dataset.teaDetails=open?'open':'closed';details.setAttribute('aria-expanded',String(open));});readout.append(details);
    side.prepend(readout);
    const pad=create('div',{class:'tea-touch','aria-label':'觸控移動'});
    for(const [k,l] of [['a','←'],['w','↑'],['s','↓'],['d','→'],...(['p15','p3'].includes(phase)?[['j','轉左'],['l','轉右']]:[])]){
      pad.append(holdButton(k,l,({a:'向左',w:'向上',s:'向下',d:'向右',j:'向左轉身',l:'向右轉身'}[k])));
    }
    const stage=board.closest('.arena-stage,.arena-wrap,.p4-canvas-wrap');const mobileStatus=create('p',{id:'tea-mobile-current',class:'tea-mobile-current'});stage?.before(mobileStatus);stage?.after(pad);
    const touchSkills=create('div',{class:'tea-touch-skills',id:'tea-touch-skills','aria-label':'觸控機制技能'});
    for(const source of actions.skills){const b=makeButton('',()=>click(source));b.dataset.source=source;touchSkills.append(b);}
    if(phase==='p15')for(const [k,l] of [['q','Q 防擊退'],['e','E 疾跑']])touchSkills.append(makeButton(l,()=>{key(k,true);key(k,false);}));
    pad.after(touchSkills);
    // Let native form controls use browser keyboard navigation. Legacy window-level
    // game listeners must not intercept Space/arrows while editing configuration.
    document.addEventListener('keydown',e=>{if(e.target.closest?.('.tea-controls,.tea-readout,.tea-touch,.tea-touch-skills')&&e.target.closest?.('button,select,input,summary'))e.stopPropagation();});
    update();setInterval(update,100);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
