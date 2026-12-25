// Read-only lesson explanations. The existing trainer exclusively owns time,
// movement, targets, decisions, mode, and the Continue handler.
const families={tea:'tea-uwu',uwu:'tea-uwu',fru:'fru',dsr:'dsr-top',top:'dsr-top',m5s:'mmw',m6s:'mmw',m7s:'mmw',m8s:'mmw'};
const loaders=new Map(),cards=new WeakMap();
const labels={observe:'先看什麼',why:'為什麼這樣處理',action:'現在怎麼走',previous:'上一步',next:'下一步',pause:'時間已暫停',loading:'正在載入機制解說…',unavailable:'機制詳解暫時無法載入，以下仍是原有走位提示。',unmatched:'這個提示暫未配對到機制詳解，以下保留原有走位提示。'};
export function lessonRoute(path,phase=''){
 const parts=path.split('/').filter(Boolean),i=parts.lastIndexOf('sims'),w=parts.lastIndexOf('workshop');
 let raid,id;
 if(i>=0){raid=parts[i+1];id=parts[i+2]?.match(/^p\d+/)?.[0]||phase;}
 else if(w>=0){const name=parts[w+1];const match=name?.match(/^(tea|uwu|fru)-(p\d+)-3d$/);
  if(match){raid=match[1];id=match[2];}else if(name==='tea1211-3d'){raid='tea';id='p15';}}
 if(raid==='uwu')id=({p4:'p4a',p5:'p4b'})[id]||id;
 return families[raid]&&/^p\d+[ab]?$/.test(id||'')?{raid,phase:id,family:families[raid]}:null;
}
const normalize=s=>String(s??'').normalize('NFKC').toLocaleLowerCase();
export function selectLesson(rows,route,locale,identity){
 if(!route||!Array.isArray(rows))return null;
 const fields=(Array.isArray(identity)?identity:[identity]).map(normalize),candidates=rows.filter(row=>row?.raid===route.raid&&row?.phase===route.phase&&row[locale]?.observe&&row[locale]?.why&&row.source);
 for(const text of fields){const specific=candidates.find(row=>Array.isArray(row.match?.[locale])&&row.match[locale].some(s=>s&&text.includes(normalize(s))));if(specific)return specific;}
 return candidates.find(row=>Array.isArray(row.match?.[locale])&&row.match[locale].length===0)||null;
}
function currentRoute(){
 const phase=document.querySelector('select#phase')?.value||new URLSearchParams(location.search).get('phase')||'';
 return lessonRoute(location.pathname,phase);
}
function fetchFamily(family){
 if(!loaders.has(family)){
  loaders.set(family,fetch(new URL('./lesson-details/'+family+'.json',import.meta.url),{signal:AbortSignal.timeout(4000)}).then(r=>{if(!r.ok)throw Error('lesson catalog unavailable');return r.json();}).then(rows=>({rows:Array.isArray(rows)?rows:[],available:Array.isArray(rows)})).catch(()=>({rows:[],available:false})));
 }
 return loaders.get(family);
}
function buildNode(tag,cls,label=''){const n=document.createElement(tag);n.className=cls;n.textContent=label;return n;}
function button(cls,label){const b=buildNode('button',cls,label);b.type='button';return b;}
export function mountLessonPages(card,pose){
 if(cards.has(card))return;
 const caption=card.querySelector('.lina-mentor-caption');if(caption&&!caption.querySelector('.lina-mentor-pause'))caption.append(buildNode('span','lina-mentor-pause',labels.pause));
 const title=card.querySelector('#mentor2d-title,#p1-coach-title,#p2-tutorial-heading,#coachTitle,#lessonTitle,h2,.p4-coach-title')||card.querySelector(':scope > strong:not(.lina-mentor-pause)');
 const original=[...card.children].filter(node=>!node.classList.contains('lina-mentor'));
 for(const node of original)if(node.classList.contains('p2-tutorial-controls')){for(const child of node.children)if(child.id!=='p2-tutorial-exit')child.classList.add('lina-lesson-action');}else node.classList.add('lina-lesson-action');
 const resume=card.querySelector('#mentor2d-continue,#p1-tutorial-continue,#p2-tutorial-continue,#continue,#coachContinue,.p4-coach-card button')||card.querySelector('button');
 const detail=buildNode('div','lina-lesson-detail');detail.hidden=true;
 const detailTitle=buildNode('strong','lina-lesson-heading'),detailBody=buildNode('div','lina-lesson-body');
 // Focusable region permits keyboard scrolling without leaking game inputs.
 detailTitle.id='lina-lesson-heading';detailBody.id='lina-lesson-body';
 detailBody.tabIndex=0;detail.append(detailTitle,detailBody);
 const originalAria={labelled:card.getAttribute('aria-labelledby'),described:card.getAttribute('aria-describedby')};
 function restoreAria(){for(const [attr,key] of [['aria-labelledby','labelled'],['aria-describedby','described']]){if(originalAria[key]==null)card.removeAttribute(attr);else card.setAttribute(attr,originalAria[key]);}}
 const nav=buildNode('div','lina-lesson-nav');nav.hidden=true;
 const prev=button('lina-lesson-prev',labels.previous),next=button('lina-lesson-next',labels.next);
 const counter=buildNode('span','lina-lesson-count');counter.setAttribute('aria-live','polite');
 nav.append(prev,counter,next);const notice=buildNode('div','lina-lesson-notice');notice.hidden=true;notice.setAttribute('role','status');card.append(detail,nav,notice);
 function fallback(reason){notice.hidden=false;notice.textContent=labels[reason];card.dataset.lessonStatus=reason;}
 function clearFallback(){notice.hidden=true;notice.textContent='';delete card.dataset.lessonStatus;}
 let page=0,record=null,open=false,pending=false,requestId=0,previousDisabled=false;
 const blocked=()=>!card.hidden&&(pending||!!record&&page<2);
 function setPending(value){
  if(value===pending)return;pending=value;
  if(value){previousDisabled=!!resume?.disabled;if(resume)resume.disabled=true;card.dataset.lessonLoading='true';detail.hidden=false;nav.hidden=true;detailTitle.textContent=labels.loading;detailBody.textContent='';detailBody.hidden=true;card.setAttribute('aria-busy','true');card.setAttribute('aria-labelledby',detailTitle.id);card.removeAttribute('aria-describedby');}
  else{if(resume)resume.disabled=previousDisabled;delete card.dataset.lessonLoading;card.removeAttribute('aria-busy');detailBody.hidden=false;restoreAria();}
 }
 function render(focus=false){
  if(!record){delete card.dataset.lessonPage;delete card.dataset.lessonId;detail.hidden=nav.hidden=true;restoreAria();return;}
  const locale=document.documentElement.lang.toLowerCase().startsWith('en')?'en':'tc',action=page===2;
  card.dataset.lessonPage=String(page+1);card.dataset.lessonId=record.id;
  detail.hidden=action;nav.hidden=false;prev.hidden=page===0;next.hidden=action;
  detailTitle.textContent=(title?.textContent?title.textContent+' · ':'')+(page===0?labels.observe:labels.why);
  if(action)restoreAria();else{card.setAttribute('aria-labelledby',detailTitle.id);card.setAttribute('aria-describedby',detailBody.id);}
  detailBody.textContent=page===0?record[locale].observe:record[locale].why;
  counter.textContent=(page+1)+'/3';counter.setAttribute('aria-label',action?labels.action:detailTitle.textContent);
  detailBody.scrollTop=0;card.scrollTop=0;pose(['guide','think','careful'][page]);
  if(focus)(action?resume:next)?.focus({preventScroll:true});
 }
 function reset(){
  open=false;record=null;page=0;requestId++;setPending(false);clearFallback();delete card.dataset.lessonReady;render();
 }
 function show(identity=''){
  if(card.hidden)return;
  // An explicit decision may re-open within the same task as a restart.
  // Always reset the presentation here, even before the hidden observer runs.
  reset();open=true;const route=currentRoute();if(!route){fallback('unmatched');card.dataset.lessonReady='true';return;}
  const request=++requestId,locale=document.documentElement.lang.toLowerCase().startsWith('en')?'en':'tc';
  const visibleText=original.map(node=>node.textContent).join('\n');
  // While the local source lookup is outstanding, no Continue is available.
  // On timeout/failure/missing match the untouched original lesson is restored.
  setPending(true);fetchFamily(route.family).then(({rows,available})=>{
   if(!open||card.hidden||request!==requestId)return;
   setPending(false);const primaryBody=card.querySelector('#mentor2d-copy');
   const firstLine=route.raid==='tea'&&route.phase==='p15'?primaryBody?.textContent.split('\n')[0]:'';
   record=selectLesson(rows,route,locale,[title?.textContent,identity,firstLine,visibleText]);
   page=0;render(!!record);if(!record){fallback(available?'unmatched':'unavailable');resume?.focus({preventScroll:true});}card.dataset.lessonReady='true';
  });
 }
 cards.set(card,{show,reset,blocked});
 const route=currentRoute()||lessonRoute(location.pathname,'p1');if(route)fetchFamily(route.family);
 // Runtime phase selectors may be populated after mounting.
 document.querySelector('select#phase')?.addEventListener('change',()=>{const route=currentRoute();if(route)fetchFamily(route.family);});
 new MutationObserver(()=>{if(card.hidden)reset();}).observe(card,{attributes:true,attributeFilter:['hidden']});
 prev.addEventListener('click',e=>{e.stopPropagation();if(record&&page>0){page--;render(true);}});
 next.addEventListener('click',e=>{e.stopPropagation();if(record&&page<2){page++;render(true);}});
 // Existing sidebar and keyboard pause toggles may also resume an engine.
 // While this specific mentor decision is loading/paged, reserve resume for
 // its original final action; retry, exit, role changes and camera stay live.
 const pauseSelector='#pause,#pauseBtn,#tea-pause,[data-testid="btn-pause"],[data-testid="mobile-pause"]';
 function stopPause(e){if(blocked()&&e.target instanceof Element&&e.target.closest(pauseSelector)){e.preventDefault();e.stopImmediatePropagation();}}
 document.addEventListener('click',stopPause,true);
 function stopPauseKey(e){
  if(!blocked()||!['KeyP','Space'].includes(e.code)||e.ctrlKey||e.metaKey||e.altKey)return;
  const target=e.target instanceof Element?e.target:null;
  if(target?.closest('input,textarea,select,[contenteditable=true]'))return;
  if(e.code==='Space'&&target&&card.contains(target)&&target.closest('button,a,[role=button],.lina-lesson-body'))return;
  if(e.code==='Space'&&target?.closest('button,a,[role=button]')&&!target.closest(pauseSelector)){e.stopImmediatePropagation();return;}
  e.preventDefault();e.stopImmediatePropagation();
 }
 document.addEventListener('keydown',stopPauseKey,true);document.addEventListener('keyup',stopPauseKey,true);
 // Guard synthetic clicks/legacy focus on the original resume control too.
 resume?.addEventListener('click',e=>{if(blocked()){e.preventDefault();e.stopImmediatePropagation();}},true);
 for(const node of [detail,nav])for(const name of ['keydown','keyup','pointerdown','pointerup','click'])node.addEventListener(name,e=>e.stopPropagation());
}
export function showLinaLesson(card,identity){cards.get(card)?.show(identity);}
export function resetLinaLesson(card){cards.get(card)?.reset();}
export function lessonCanResume(card){return !cards.get(card)?.blocked();}
