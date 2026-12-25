// Presentation-only portraits. These helpers never alter the simulation,
// input, paused state, timer, resolution, target or mechanic instructions.
import {mountLessonPages} from './lina-lesson-pages.mjs';
export {showLinaLesson,resetLinaLesson,lessonCanResume} from './lina-lesson-pages.mjs';
import {mentorName,mentorOutcome} from './lina-mentor-tone.mjs';
const portraits={
  guide:new URL('./lina-mentor.webp',import.meta.url).href,
  think:new URL('./lina-think.webp',import.meta.url).href,
  careful:new URL('./lina-careful.webp',import.meta.url).href,
  listen:new URL('./lina-listen.webp',import.meta.url).href,
  explain:new URL('./lina-explain.webp',import.meta.url).href,
  divide:new URL('./lina-divide.webp',import.meta.url).href,
  notice:new URL('./lina-notice.webp',import.meta.url).href,
  encourage:new URL('./lina-encourage.webp',import.meta.url).href,
  error:new URL('./lina-error.webp',import.meta.url).href,
};
const guiding=['guide','think','encourage','careful'];
function buildPortrait(){
  const img=document.createElement('img');img.className='lina-mentor-portrait';
  img.alt='';img.width=480;img.height=536;img.decoding='async';img.draggable=false;
  return img;
}
export function mountLinaMentor(card){
  if(!card||card.querySelector('.lina-mentor'))return;
  card.classList.add('lina-mentor-card');
  const mentor=document.createElement('div');
  mentor.className='lina-mentor';
  const portrait=buildPortrait();portrait.src=portraits.guide;
  const caption=document.createElement('div');caption.className='lina-mentor-caption';
  const who=document.createElement('b');who.textContent=mentorName;
  const line=document.createElement('div');line.className='lina-mentor-line';line.append(who);
  caption.append(line);
  // Keep the explicit existing pause status visible inside the same header.
  const badge=card.querySelector(':scope > .mentor-2d-badge,:scope > .p2-tutorial-badge,:scope > .p4-coach-eyebrow,:scope:is(#p1-tutorial) > strong');
  if(badge){badge.classList.add('lina-mentor-pause');caption.append(badge);}
  mentor.append(portrait,caption);card.prepend(mentor);
  let n=0,lastHidden=card.hidden;
  const size=()=>card.classList.toggle('lina-mentor-wide',card.clientWidth>=500&&card.clientHeight>=350);
  new ResizeObserver(size).observe(card);
  new MutationObserver(()=>{
    if(!card.hidden&&lastHidden&&!card.dataset.lessonPage){
      const pose=guiding[n%guiding.length];
      portrait.src=portraits[pose];mentor.dataset.pose=pose;n++;size();
    }
    lastHidden=card.hidden;
  }).observe(card,{attributes:true,attributeFilter:['hidden']});
  mountLessonPages(card,pose=>{portrait.src=portraits[pose];mentor.dataset.pose=pose;});
  size();
}
// Observe existing authoritative result presentation at low frequency. A
// trainer supplies a read-only exact outcome ('fail', 'pass', or null); no
// guessed string parsing, strategy-warning promotion, or state mutation.
export function watchLinaOutcome(anchor,outcome){
  let node=null,last=null,lastAnchor=null;
  function update(){
    const target=anchor(),value=outcome();
    const status=value==='fail'||value==='pass'?value:null;
    if(!target){if(node)node.hidden=true;last=null;return;}
    if(lastAnchor!==target){
      node?.remove();node=null;last=null;lastAnchor=target;
    }
    if(!status){if(node)node.hidden=true;last=null;return;}
    if(!node){
      node=document.createElement('div');node.className='lina-mentor-outcome';node.hidden=true;
      const pic=buildPortrait(),caption=document.createElement('div'),who=document.createElement('b'),line=document.createElement('span');
      who.textContent=mentorName;line.className='lina-outcome-caption';caption.append(who,line);node.append(pic,caption);
      target.after(node);
    }
    if(last!==status||node.hidden){
      node.dataset.outcome=status;node.querySelector('img').src=portraits[status==='fail'?'error':'encourage'];
      node.querySelector('.lina-outcome-caption').textContent=mentorOutcome(status,0);node.hidden=false;last=status;
    }
  }
  // A visual-only observer, independent of any engine clock. Reads stop when
  // the document is suspended/replaced; no extra pauses or gameplay callbacks.
  let interval=null;
  const start=()=>{if(interval!==null)return;update();interval=setInterval(update,120);};
  const stop=()=>{clearInterval(interval);interval=null;};
  addEventListener('pagehide',stop);addEventListener('pageshow',start);start();
}
