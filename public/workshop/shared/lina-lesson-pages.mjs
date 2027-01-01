// Read-only lesson explanations. The existing trainer exclusively owns time,
// movement, targets, decisions, mode, and the Continue handler.
const families={ucob:'ucob',tea:'tea-uwu',uwu:'tea-uwu',fru:'fru',dsr:'dsr-top',top:'dsr-top',m5s:'mmw',m6s:'mmw',m7s:'mmw',m8s:'mmw',m9s:'heavyweight',m10s:'heavyweight',m11s:'heavyweight',m12s:'heavyweight'};
const heavyweightPackets={"m9-deadly":"p3","m12b-replication2":"p6","m12b-blood":"p7","m10-finale":"p5","m11-stampede":"p3","m11-towers":"p3","m10-split":"p4","m12a-coil":"p2","m12a-act3":"p3","m12a-act4":"p4","m12b-gray-green":"p8","m9-half":"p1","m9-saws":"p2","m9-aether":"p2","m9-cage":"p4","m10-fire":"p1","m10-wave":"p1","m10-water":"p1","m10-air":"p2","m10-jail":"p3","m11-weapons":"p1","m11-orbital":"p2","m12a-orbs":"p1","m12a-act1":"p1","m12b-replication1":"p5","m12b-kick":"p5"};
const heavyweightWorkshop={"m9s-deadly-3d":["m9s","p3"],"m12s-m12b-replication2-3d":["m12s","p6"],"m12s-m12b-blood-3d":["m12s","p7"],"m10s-finale-3d":["m10s","p5"],"m11s-stampede-3d":["m11s","p3"],"m11s-towers-3d":["m11s","p3"],"m10s-split-3d":["m10s","p4"],"m12s-m12a-coil-3d":["m12s","p2"],"m12s-m12a-act3-3d":["m12s","p3"],"m12s-m12a-act4-3d":["m12s","p4"],"m12s-m12b-gray-green-3d":["m12s","p8"],"m9s-half-3d":["m9s","p1"],"m9s-saws-3d":["m9s","p2"],"m9s-aether-3d":["m9s","p2"],"m9s-cage-3d":["m9s","p4"],"m10s-fire-3d":["m10s","p1"],"m10s-wave-3d":["m10s","p1"],"m10s-water-3d":["m10s","p1"],"m10s-air-3d":["m10s","p2"],"m10s-jail-3d":["m10s","p3"],"m11s-weapons-3d":["m11s","p1"],"m11s-orbital-3d":["m11s","p2"],"m12s-m12a-orbs-3d":["m12s","p1"],"m12s-m12a-act1-3d":["m12s","p1"],"m12s-m12b-replication1-3d":["m12s","p5"],"m12s-m12b-kick-3d":["m12s","p5"]};
const loaders=new Map(),cards=new WeakMap();
const labels={observe:'先看什麼',why:'為什麼這樣處理',action:'現在怎麼走',previous:'上一步',next:'下一步',pause:'時間已暫停',loading:'正在載入機制解說…',unavailable:'機制詳解暫時無法載入，以下仍是原有走位提示。',unmatched:'這個提示暫未配對到機制詳解，以下保留原有走位提示。',diagram:'攻略圖例',schematic:'攻略示意圖，並非本次隨機點名或實際畫面。',enlarge:'放大圖例',closeDiagram:'返回機制解說',diagramFailed:'圖例暫時無法載入，文字解說仍可使用。',scrollDiagram:'放大圖例，可捲動查看',scrollMore:'往下捲動查看更多'};
export function lessonRoute(path,phase=''){
 const parts=path.split('/').filter(Boolean),i=parts.lastIndexOf('sims'),w=parts.lastIndexOf('workshop');
 let raid,id;
 if(i>=0){raid=parts[i+1];id=parts[i+2]?.match(/^p\d+/)?.[0]||phase;if(families[raid]==='heavyweight')id=heavyweightPackets[phase]||'';}
 else if(w>=0){const name=parts[w+1];const match=name?.match(/^(tea|uwu|fru|dsr|top|ucob)-(p\d+)-3d$/);
  if(heavyweightWorkshop[name]){[raid,id]=heavyweightWorkshop[name];}else if(match){raid=match[1];id=match[2];}else if(name==='tea1211-3d'){raid='tea';id='p15';}}
 if(raid==='uwu')id=({p4:'p4a',p5:'p4b'})[id]||id;
 return families[raid]&&/^p\d+[ab]?$/.test(id||'')?{raid,phase:id,family:families[raid]}:null;
}
const normalize=s=>String(s??'').normalize('NFKC').toLocaleLowerCase();
export function selectLesson(rows,route,locale,identity){
 if(!route||!Array.isArray(rows))return null;
 const fields=(Array.isArray(identity)?identity:[identity]).map(normalize),candidates=rows.filter(row=>row?.raid===route.raid&&row?.phase===route.phase&&row[locale]?.observe&&row[locale]?.why&&row.source&&(!row.variants||row.variants.includes(route.variant)));
 for(const text of fields){
  const matches=candidates.filter(row=>Array.isArray(row.match?.[locale])&&row.match[locale].some(s=>s&&text.includes(normalize(s))));
  const specific=matches.find(row=>row.variants)||matches[0];if(specific)return specific;
 }
 return candidates.find(row=>Array.isArray(row.match?.[locale])&&row.match[locale].length===0)||null;
}
// Only canonical, bundled guide assets under the matched raid/phase. Resolve
// against this module, so an English simulator uses its own translated guide.
const guidePhaseDirs={tea:{p1:'p1-living-liquid',p15:'p15-1211',p2:'p2-sep',p3:'p3-inception',p4:'p4-perfect'},uwu:{p2:'p2-ifrit',p3:'p3-titan',p4a:'p4-ultima-early',p4b:'p5-ultima-late'}};
export function lessonDiagramUrl(path,record,base=import.meta.url){
 if(typeof path!=='string'||!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.(?:svg|png|webp|jpe?g)$/.test(path)||!families[record?.raid])return null;
 const parts=path.split('/');
 if(parts[0]!=='guides'||parts[1]!==record.raid)return null;
 const phases=guidePhaseDirs[record.raid];
 if(phases){if(parts[2]!==phases[record.phase]||!(parts.length===4||parts.length===5&&parts[3]==='images'))return null;}
 else if(parts.length!==4||parts[2]!=='images')return null;
 return new URL('../../'+path,base).href;
}
export function lessonDiagrams(record,locale,base=import.meta.url){
 // A phase-wide text fallback is intentionally not a precise enough match
 // for a diagram. Never display its solution or any foreign raid's image.
 if(!record?.match?.[locale]?.some?.(s=>typeof s==='string'&&s.trim())||!Array.isArray(record.diagrams))return [];
 return record.diagrams.slice(0,2).flatMap(d=>{
  const url=lessonDiagramUrl(d?.path,record,base),copy=d?.[locale];
  return url&&typeof copy?.alt==='string'&&copy.alt.trim()&&typeof copy?.caption==='string'&&copy.caption.trim()?[{url,alt:copy.alt,caption:copy.caption}]:[];
 });
}
// TEA P2 opening is a fixed role assignment, independent of random Nisi.
// Both 2D and 3D coaches call this only when building their paused lesson.
const p2OpeningDirections=Object.freeze({MT:'北方',D1:'東北方',H2:'東方',D4:'東南方',ST:'南方',D2:'西南方',H1:'西方',D3:'西北方'});
export function teaP2OpeningMove(role){
 return Object.hasOwn(p2OpeningDirections,role)
  ? `${role}，請先到場中央小圓圈的${p2OpeningDirections[role]}定位點散開，不是場邊或較大的內圈。`
  : '請先到場中央小圓圈上的八方點散開，不是場邊或較大的內圈。';
}
// Snapshot only status fields already rendered in the simulator HUD. Stage 6
// and 9 are the actual second and third water/lightning split decisions; the
// encounter engine rejects repeat same-element vulnerability there.
export function teaP2VoiceContext(state){
 if(![6,9].includes(state?.stageIdx))return null;
 const self=state.players?.[state.playerRole];
 if(!self)return null;
 const water=self.waterVuln===true,lightning=self.lightVuln===true;
 return water||lightning?Object.freeze({kind:'tea-p2-vuln',stage:state.stageIdx,water,lightning}):null;
}
export function teaP3VoiceContext(game){
 if(game?.current!=='wormhole'||!Number.isFinite(game.t)||game.t<8.4||game.t>=20)return null;
 const number=game.actors?.[game.role]?.num;
 return Number.isInteger(number)&&number>=1&&number<=8?Object.freeze({kind:'tea-p3-dice',number}):null;
}
// Explicit typed, bounded context only, never arbitrary strings or guessed
// status from prose. Skip in English; its translations remain the old guide.
export function liveLessonLine(route,locale,context){
 if(locale!=='tc'||route?.raid!=='tea')return '';
 if(route.phase==='p2'&&context?.kind==='tea-p2-vuln'&&[6,9].includes(context.stage)){
  if(context.water===true&&context.lightning===true)return '你看你身上！水弱和雷弱標識都在，這次要避開兩種分攤。';
  if(context.water===true)return '你看你身上！有水弱標識欸，這次不能再吃水分攤。';
  if(context.lightning===true)return '你看你身上！有雷弱標識欸，這次不能再吃雷分攤。';
 }
 if(route.phase==='p3'&&context?.kind==='tea-p3-dice'&&Number.isInteger(context.number)&&context.number>=1&&context.number<=8)
  return '看頭上！你是 '+context.number+' 號欸，這次要按自己的骰號分工，不是按職能喔。';
 return '';
}
// Compose a natural greeting from the exact already-displayed mechanic title,
// not from hidden engine details. This never changes the title identity used
// to select a lesson and does not infer a marker, assignment, or random state.
export function spokenObservation(title,voice,observe,locale){
 const lines=[voice,observe].filter(Boolean),body=lines.join('\n\n');
 if(locale!=='tc'||typeof title!=='string'||!title.trim())return body;
 let name=title.trim().replace(/^第\s*\d+\s*\/\s*\d+\s*段\s*[｜|]\s*/,'');
 const roleMatch=name.match(/^(MT|ST|H[12]|D[1-4])\s*[·・｜|：:]\s*/i);
 const role=roleMatch?.[1]?.toUpperCase()||'';
 if(roleMatch)name=name.slice(roleMatch[0].length);
 name=name.replace(/[。！？!?]+$/,'').trim();
 // Generic movement prompts already have their current, specific reason in
 // the actual spoken copy. No fake mechanic name or extra filler.
 if(!name||['下一個站位','準備就緒'].includes(name))return role&&!body.startsWith(role)?role+'，'+body:body;
 const compact=s=>s.toLowerCase().replace(/[\s·・：:｜|、，。！？!?「」的]+/g,'');
 const familiar=compact(body.slice(0,110)).includes(compact(name));
 const alreadyRole=role&&body.trimStart().toUpperCase().startsWith(role);
 if(familiar)return role&&!alreadyRole?role+'，'+body:body;
 const mechanic=name.replace(/\s*[·・]\s*/,'的').replace(/\s*[·・]\s*/g,'、');
 const intro=role?role+'，現在我們來看'+mechanic+'。':'現在來看「'+name+'」這一步。';
 return intro+(body?'\n'+body:'');
}
// Separate complete spoken ideas only. Keep punctuation, whitespace, roles,
// numbers and conditional clauses verbatim; a long indivisible sentence is
// preferable to changing its meaning. English wording remains intact.
export function splitLessonSpeech(text,locale){
 if(!text)return [];
 if(locale!=='tc')return [text];
 const chunks=[];let start=0,depth=0;
 for(let i=0;i<text.length;i++){
  const ch=text[i];if('「『（【《〈('.includes(ch)){depth++;continue;}
  if('」』）】》〉)'.includes(ch)){depth=Math.max(0,depth-1);continue;}
  if(depth||!/[。！？]/.test(ch))continue;
  // Retain short calls like "你看你身上！" with their following observation.
  if(ch==='！'&&i-start<14)continue;
  while(i+1<text.length&&/\s/.test(text[i+1]))i++;
  chunks.push(text.slice(start,i+1));start=i+1;
 }
 if(start<text.length)chunks.push(text.slice(start));
 return chunks.filter(Boolean);
}
// A P3 TC coach provides a bounded, explicit cue from its read-only current
// mechanic/role/waypoint. Generic substring matching is unsuitable here: many
// distinct actions used to match the same static explanation. The catalog
// still supplies an exact, approved schematic only when the coach requests it.
const p3RecordIds=new Set(['tea-p3-tether','tea-p3-resume','tea-p3-resume-done','tea-p3-inception-resume','tea-p3-inception-done','tea-p3-crystal','tea-p3-flame','tea-p3-heart','tea-p3-wormhole','tea-p3-repent','tea-p3-face','tea-p3-enum','tea-p3-lb']);
export function teaP3DecisionRecord(rows,route,locale,context){
 if(route?.raid!=='tea'||route.phase!=='p3'||locale!=='tc'||context?.kind!=='tea-p3-coaching'||!p3RecordIds.has(context.recordId))return null;
 if(!['observe','why','action'].every(k=>typeof context[k]==='string'&&context[k].trim().length>0&&context[k].length<=500))return null;
 const approved=rows.find(row=>row.raid==='tea'&&row.phase==='p3'&&row.id===context.recordId);
 return {...(approved??{raid:'tea',phase:'p3',id:context.recordId,match:{tc:[]},source:'TEA P3 local coach and guide'}),tc:{observe:context.observe,why:context.why},diagrams:context.diagram===true?approved?.diagrams??[]:[],dynamicP3:true};
}
export function buildLessonSequence(record,locale,title,voiceLine,base=import.meta.url){
 const diagrams=lessonDiagrams(record,locale);
 const mapped=diagrams.length>0,whyPose=mapped?(diagrams.length===2?'divide':'explain'):'think';
 const authored=[voiceLine,record[locale].observe].filter(Boolean).join('\n\n');
 const spoken=spokenObservation(title,voiceLine,record[locale].observe,locale);
 // spokenObservation generates the intro as exactly one new line prepended
 // to the original authored/live cue. This identity check distinguishes that
 // generated intro from an authored sentence which happens to say "now".
 // Always bind it to the first meaningful cue, even with a longer title.
 const intro=locale==='tc'&&authored&&spoken!==authored&&spoken.endsWith('\n'+authored)?spoken.slice(0,-authored.length):'';
 const observation=splitLessonSpeech(intro?authored:spoken,locale);
 if(intro&&observation.length)observation[0]=intro+observation[0];

 return [
  ...observation.map(text=>({kind:'observe',text,pose:mapped?'listen':'guide'})),
  ...splitLessonSpeech(record[locale].why,locale).map(text=>({kind:'why',text,pose:whyPose})),
  ...diagrams.map(diagram=>({kind:'diagram',diagram,pose:whyPose})),
  // Keep the exact original action together: it can contain atomic live
  // destination/role instructions and its Continue handler belongs to the trainer.
  {kind:'action',pose:mapped?'notice':'careful'}
 ];
}
// Each attempt retains only the static lesson explanations actually read to
// their final action. Distinct host decisions are still paused by the host,
// which owns the live instruction/target. A new live status is a fresh cue,
// even if it shares the same source-backed explanation.
export function createLessonHistory(){
 const read=new Set(),live=new Set();
 const key=(record,locale)=>JSON.stringify([record.raid,record.phase,record.id,locale,record.dynamicP3?record[locale]?.observe:null,record.dynamicP3?record[locale]?.why:null]);
 const voiceKey=(record,locale,line,context)=>JSON.stringify([key(record,locale),line,context?.kind,context?.stage,context?.number]);
 return {
  sequence(record,locale,title,line,context){
   if(!read.has(key(record,locale)))return buildLessonSequence(record,locale,title,line);
   const fresh=line&&!live.has(voiceKey(record,locale,line,context));
   return [
    ...(fresh?splitLessonSpeech(line,locale).map(text=>({kind:'observe',text,pose:'notice'})):[]),
    {kind:'action',pose:lessonDiagrams(record,locale).length?'notice':'careful'}
   ];
  },
  complete(record,locale,line,context){
   read.add(key(record,locale));
   if(line)live.add(voiceKey(record,locale,line,context));
  },
  reset(){read.clear();live.clear();}
 };
}
function currentRoute(){
 const phase=document.querySelector('select#phase')?.value||new URLSearchParams(location.search).get('phase')||'';
 const route=lessonRoute(location.pathname,phase);
 // Read the trainer's actual selected strategy; never infer it from locale.
 if(route?.raid==='dsr'&&route.phase==='p7')return {...route,variant:document.querySelector('select#variant')?.value};
 return route;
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
 title?.classList.add('lina-lesson-original-heading');
 const original=[...card.children].filter(node=>!node.classList.contains('lina-mentor'));
 for(const node of original)if(node.classList.contains('p2-tutorial-controls')){for(const child of node.children)if(child.id!=='p2-tutorial-exit')child.classList.add('lina-lesson-action');}else node.classList.add('lina-lesson-action');
 const actionSpeech=card.querySelector('#mentor2d-copy,#coachText,.p1-coach-copy,.p2-tutorial-copy')||card.querySelector(':scope > p');
 actionSpeech?.classList.add('lina-lesson-action-speech');
 const resume=card.querySelector('#mentor2d-continue,#p1-tutorial-continue,#p2-tutorial-continue,#continue,#coachContinue,.p4-coach-card button')||card.querySelector('button');
 const detail=buildNode('div','lina-lesson-detail');detail.hidden=true;
 const detailTitle=buildNode('strong','lina-lesson-heading'),detailBody=buildNode('div','lina-lesson-body');
 // Focusable region permits keyboard scrolling without leaking game inputs.
 detailTitle.id='lina-lesson-heading';detailBody.id='lina-lesson-body';
 detailBody.tabIndex=0;const scrollHint=buildNode('span','lina-lesson-scroll-hint',labels.scrollMore+' ↓');scrollHint.hidden=true;scrollHint.setAttribute('aria-hidden','true');
 detail.append(detailTitle,detailBody,scrollHint);
 function updateScrollHint(){scrollHint.hidden=card.hidden||!card.hasAttribute('data-lesson-illustrated')||detailBody.scrollHeight-detailBody.scrollTop-detailBody.clientHeight<=6;}
 detailBody.addEventListener('scroll',updateScrollHint,{passive:true});
 new ResizeObserver(updateScrollHint).observe(detailBody);
 const originalAria={labelled:card.getAttribute('aria-labelledby'),described:card.getAttribute('aria-describedby')};
 function restoreAria(){for(const [attr,key] of [['aria-labelledby','labelled'],['aria-describedby','described']]){if(originalAria[key]==null)card.removeAttribute(attr);else card.setAttribute(attr,originalAria[key]);}}
 const nav=buildNode('div','lina-lesson-nav');nav.hidden=true;
 const prev=button('lina-lesson-prev',labels.previous),next=button('lina-lesson-next',labels.next);
 const counter=buildNode('span','lina-lesson-count');counter.setAttribute('aria-live','polite');
 nav.append(prev,counter,next);const notice=buildNode('div','lina-lesson-notice');notice.hidden=true;notice.setAttribute('role','status');card.append(detail,nav,notice);
 const viewer=buildNode('section','lina-diagram-viewer');viewer.hidden=true;
 viewer.setAttribute('role','dialog');viewer.setAttribute('aria-modal','true');viewer.setAttribute('aria-label',labels.diagram);
 const viewerHeader=buildNode('div','lina-diagram-viewer-header');
 const viewerTitle=buildNode('strong','lina-diagram-viewer-title',labels.diagram),closeViewer=button('lina-diagram-close',labels.closeDiagram);
 viewerHeader.append(viewerTitle,closeViewer);
 const viewerMedia=buildNode('div','lina-diagram-viewer-media');viewerMedia.tabIndex=0;viewerMedia.setAttribute('aria-label',labels.scrollDiagram);
 const viewerCaption=buildNode('div','lina-diagram-viewer-caption');
 viewer.append(viewerHeader,viewerMedia,viewerCaption);card.append(viewer);
 let zoomTrigger=null,priorInert=[],priorScroll=0;
 function closeDiagram(restoreFocus=true){
  if(viewer.hidden)return;
  viewer.hidden=true;delete card.dataset.lessonZoom;viewerMedia.replaceChildren();viewerCaption.textContent='';
  for(const [child,wasInert] of priorInert)child.inert=wasInert;priorInert=[];
  card.scrollTop=priorScroll;
  if(restoreFocus&&!card.hidden)(zoomTrigger?.isConnected?zoomTrigger:next).focus({preventScroll:true});
  zoomTrigger=null;
 }
 function createDiagramImage(d){const image=buildNode('img','lina-diagram-image');image.alt=d.alt;image.draggable=false;image.decoding='async';return image;}
 function openDiagram(d,trigger){
  if(card.hidden||sequence[page]?.kind!=='diagram'||!viewer.hidden)return;
  zoomTrigger=trigger;priorScroll=card.scrollTop;card.scrollTop=0;
  // The viewer is an in-arena modal, not a separate trainer or document.
  priorInert=[...card.children].filter(n=>n!==viewer).map(n=>[n,n.inert]);
  for(const [child] of priorInert)child.inert=true;
  viewerCaption.textContent=d.caption+' '+labels.schematic;
  const image=createDiagramImage(d);viewerMedia.replaceChildren(image);
  image.addEventListener('error',()=>{if(image.isConnected)viewerMedia.replaceChildren(buildNode('p','lina-diagram-failure',labels.diagramFailed));},{once:true});
  viewer.hidden=false;card.dataset.lessonZoom='true';viewerMedia.scrollTop=viewerMedia.scrollLeft=0;
  image.src=d.url;closeViewer.focus({preventScroll:true});closeViewer.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 closeViewer.addEventListener('click',()=>closeDiagram());
 function appendDiagram(d){
  const section=buildNode('section','lina-lesson-diagrams');section.setAttribute('aria-label',labels.diagram);
  section.append(buildNode('strong','lina-diagram-label',labels.diagram),buildNode('div','lina-diagram-note',labels.schematic));
  const figure=buildNode('figure','lina-diagram-figure'),preview=button('lina-diagram-preview','');
   const image=createDiagramImage(d);
   preview.setAttribute('aria-label',labels.enlarge+': '+d.alt);
   preview.append(image,buildNode('span','lina-diagram-preview-label',labels.enlarge));
   const figcaption=buildNode('figcaption','lina-diagram-caption',d.caption);
   figure.append(preview,figcaption);section.append(figure);
   image.addEventListener('load',updateScrollHint,{once:true});
   image.addEventListener('error',()=>{if(image.isConnected)preview.replaceWith(buildNode('div','lina-diagram-failure',labels.diagramFailed));updateScrollHint();},{once:true});
   preview.addEventListener('click',()=>openDiagram(d,preview));
   image.src=d.url;
  detailBody.append(section);
 }
 function fallback(reason){notice.hidden=false;notice.textContent=labels[reason];card.dataset.lessonStatus=reason;}
 function clearFallback(){notice.hidden=true;notice.textContent='';delete card.dataset.lessonStatus;}
 const history=createLessonHistory();
 let page=0,sequence=[],record=null,open=false,pending=false,requestId=0,previousDisabled=false,voiceLine='',activeLocale='',activeVoiceContext=null;
 const blocked=()=>!card.hidden&&(pending||!!record&&sequence[page]?.kind!=='action'||!viewer.hidden);
 function setPending(value){
  if(value===pending)return;pending=value;
  if(value){previousDisabled=!!resume?.disabled;if(resume)resume.disabled=true;card.dataset.lessonLoading='true';detail.hidden=false;nav.hidden=true;detailTitle.textContent=labels.loading;detailBody.textContent='';detailBody.hidden=true;card.setAttribute('aria-busy','true');card.setAttribute('aria-labelledby',detailTitle.id);card.removeAttribute('aria-describedby');}
  else{if(resume)resume.disabled=previousDisabled;delete card.dataset.lessonLoading;card.removeAttribute('aria-busy');detailBody.hidden=false;restoreAria();}
 }
 function render(focus=false){
  closeDiagram(false);
  if(!record){delete card.dataset.lessonPage;delete card.dataset.lessonIndex;delete card.dataset.lessonTotal;delete card.dataset.lessonKind;delete card.dataset.lessonId;delete card.dataset.lessonIllustrated;updateScrollHint();detail.hidden=nav.hidden=true;detailBody.replaceChildren();restoreAria();return;}
  // Existing CSS uses 1/2/3 as semantic stage selectors, not ordinal pages.
  // lessonIndex/lessonTotal are the actual navigation counters.
  const step=sequence[page],action=step.kind==='action',illustrated=step.kind==='diagram';
  card.dataset.lessonPage=action?'3':step.kind==='observe'?'1':'2';card.dataset.lessonIndex=String(page+1);card.dataset.lessonTotal=String(sequence.length);card.dataset.lessonKind=step.kind;card.dataset.lessonId=record.id;
  detail.hidden=action;nav.hidden=sequence.length===1;prev.hidden=page===0;next.hidden=action;
  if(action)history.complete(record,activeLocale,voiceLine,activeVoiceContext);
  detailTitle.textContent=(title?.textContent?title.textContent+' · ':'')+(step.kind==='observe'?labels.observe:illustrated?labels.diagram:labels.why);
  if(action)restoreAria();else{card.setAttribute('aria-labelledby',detailTitle.id);card.setAttribute('aria-describedby',detailBody.id);}
  detailBody.replaceChildren();
  if(illustrated)appendDiagram(step.diagram);
  else if(!action)detailBody.append(buildNode('div','lina-lesson-speech',step.text));
  counter.textContent=(page+1)+'/'+sequence.length;counter.setAttribute('aria-label',action?labels.action:detailTitle.textContent);
  detailBody.scrollTop=0;card.scrollTop=0;
  card.toggleAttribute('data-lesson-illustrated',illustrated);
  requestAnimationFrame(updateScrollHint);pose(step.pose);
  if(focus)(action?resume:next)?.focus({preventScroll:true});
 }
 function reset(){
  open=false;record=null;sequence=[];voiceLine='';activeLocale='';activeVoiceContext=null;page=0;requestId++;setPending(false);clearFallback();delete card.dataset.lessonReady;render();
 }
 function show(identity='',voiceContext=null){
  if(card.hidden)return;
  // An explicit decision may re-open within the same task as a restart.
  // Always reset the presentation here, even before the hidden observer runs.
  reset();open=true;const route=currentRoute();if(!route){fallback('unmatched');card.dataset.lessonReady='true';return;}
  const request=++requestId,locale=document.documentElement.lang.toLowerCase().startsWith('en')?'en':'tc';
  activeLocale=locale;activeVoiceContext=voiceContext;voiceLine=liveLessonLine(route,locale,voiceContext);
  const visibleText=original.map(node=>node.textContent).join('\n');
  // While the local source lookup is outstanding, no Continue is available.
  // On timeout/failure/missing match the untouched original lesson is restored.
  setPending(true);fetchFamily(route.family).then(({rows,available})=>{
   if(!open||card.hidden||request!==requestId)return;
   setPending(false);const primaryBody=card.querySelector('#mentor2d-copy');
   const firstLine=route.raid==='tea'&&route.phase==='p15'?primaryBody?.textContent.split('\n')[0]:'';
   record=teaP3DecisionRecord(rows,route,locale,voiceContext)??selectLesson(rows,route,locale,[title?.textContent,identity,firstLine,visibleText]);
   sequence=record?history.sequence(record,locale,title?.textContent,voiceLine,voiceContext):[];page=0;render(!!record);if(!record){fallback(available?'unmatched':'unavailable');resume?.focus({preventScroll:true});}card.dataset.lessonReady='true';
  });
 }
 cards.set(card,{show,resetAttempt(){history.reset();reset();},blocked});
 const route=currentRoute()||lessonRoute(location.pathname,'p1');if(route)fetchFamily(route.family);
 // Runtime phase selectors may be populated after mounting.
 document.querySelector('select#phase')?.addEventListener('change',()=>{const route=currentRoute();if(route)fetchFamily(route.family);});
 new MutationObserver(()=>{if(card.hidden)reset();}).observe(card,{attributes:true,attributeFilter:['hidden']});
 prev.addEventListener('click',e=>{e.stopPropagation();if(record&&page>0&&viewer.hidden){page--;render(true);}});
 next.addEventListener('click',e=>{e.stopPropagation();if(record&&page<sequence.length-1&&viewer.hidden){page++;render(true);}});
 // Existing sidebar and keyboard pause toggles may also resume an engine.
 // While this specific mentor decision is loading/paged, reserve resume for
 // its original final action; retry, exit, role changes and camera stay live.
 const pauseSelector='#pause,#pauseBtn,#tea-pause,[data-testid="btn-pause"],[data-testid="mobile-pause"]';
 function stopPause(e){if(blocked()&&e.target instanceof Element&&e.target.closest(pauseSelector)){e.preventDefault();e.stopImmediatePropagation();}}
 document.addEventListener('click',stopPause,true);
 // Prevent gameplay input while the enlarged illustration is open. Keep
 // standard button activation and native scrolling; Tab stays in the viewer.
 function stopDiagramInput(e){
  if(viewer.hidden||card.hidden)return;
  const target=e.target instanceof Element?e.target:null,inside=target&&viewer.contains(target);
  if(e.type==='keydown'||e.type==='keyup'){
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(e.type==='keydown')closeDiagram();return;}
   if(e.key==='Tab'){e.preventDefault();e.stopImmediatePropagation();if(e.type==='keydown')(document.activeElement===closeViewer?viewerMedia:closeViewer).focus({preventScroll:true});return;}
   if(inside&&((target===closeViewer&&['Enter',' '].includes(e.key))||(target===viewerMedia&&['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','End','PageUp','PageDown',' '].includes(e.key)))){e.stopImmediatePropagation();return;}
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!inside){e.preventDefault();e.stopImmediatePropagation();}
 }
 for(const name of ['pointerdown','pointerup','pointermove','mousedown','mouseup','mousemove','click','dblclick','contextmenu','touchstart','touchmove','touchend','wheel'])
  document.addEventListener(name,stopDiagramInput,{capture:true,passive:false});
 // Register this before the normal lesson guard: viewer button/scroll keys
 // retain default behavior but never reach trainer handlers.
 document.addEventListener('keydown',stopDiagramInput,true);document.addEventListener('keyup',stopDiagramInput,true);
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
 for(const node of [detail,nav,viewer])for(const name of ['keydown','keyup','pointerdown','pointerup','pointermove','mousedown','mouseup','mousemove','click','contextmenu','touchstart','touchmove','touchend','wheel'])node.addEventListener(name,e=>e.stopPropagation());
}
export function showLinaLesson(card,identity,voiceContext){cards.get(card)?.show(identity,voiceContext);}
export function resetLinaLesson(card){cards.get(card)?.resetAttempt();}
export function lessonCanResume(card){return !cards.get(card)?.blocked();}
