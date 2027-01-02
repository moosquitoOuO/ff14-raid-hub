import { guideSections, type GuideRole, type GuideSection } from './guideSections';
import curated from '../data/role-briefs.json';
import pending from '../data/role-pending.json';

export type BriefCard = { title:string; text:string; anchor:string; condition?:string };
export type BranchChoice = { key:string; label:string; cards:BriefCard[] };
export type BranchGroup = { title:string; choices:BranchChoice[] };
export type RoleBrief = { cards:BriefCard[]; branches:BranchGroup[]; scope:string; caveat:string; kind:'role'|'conditions'; };
type Table = { section:GuideSection; headers:string[]; rows:string[][] };
const plain=(s:string)=>s.replace(/\*\*/g,'').replace(/<br\s*\/?>/gi,' / ').replace(/`/g,'').trim();
function tables(sections:GuideSection[]):Table[] {
  const out:Table[]=[];
  for (const section of sections) {
    const lines=section.content.split(/\r?\n/);
    const row=(x:string)=>x.trim().replace(/^\||\|$/g,'').split('|').map(plain);
    for(let i=0;i+1<lines.length;i++) {
      if(!/^\s*\|/.test(lines[i]) || !/^\s*\|[\s:|-]+\|\s*$/.test(lines[i+1]))continue;
      const headers=row(lines[i]);const rows:string[][]=[];i+=2;
      for(;i<lines.length&&/^\s*\|/.test(lines[i]);i++) {const r=row(lines[i]);if(r.length===headers.length)rows.push(r);}
      i--;out.push({section,headers,rows});
    }
  }
  return out;
}
const byNumber=(table:Table|undefined, n:number)=>table?.rows.find(r=>new RegExp(`^${n}(?:$|\\s)`).test(r[0]));
const selectTable=(all:Table[],test:(t:Table)=>boolean)=>all.find(test);
const textRow=(r:string[])=>r.slice(1).join(' · ');
function numberBranch(title:string,t:Table|undefined):BranchGroup|undefined {
  if(!t||t.rows.length!==8||!t.rows.every((r,i)=>Number(r[0])===i+1))return;
  return {title,choices:t.rows.map(r=>({key:r[0],label:r[0],cards:[{title:r[0],text:textRow(r),anchor:t.section.id}]}))};
}
function resolveRoleCell(t:Table, row:string[], index:number, fallback?:string): string {
  const val=row[index];if(!val)return '';
  if (/^(同左(?:（[^）]*）)?|Same(?: \(read marker\))?)$/i.test(val)) return resolveRoleCell(t,row,index-1,fallback)||fallback||'';
  if (/^(同\s*D1|Same D1)$/i.test(val))return row[t.headers.indexOf('D1')]||'';
  if (/^(同\s*MT|Same as MT)$/i.test(val))return fallback||'';
  return val;
}
const data=curated as Record<string,{scope:{tc:string;en:string};caveat:{tc:string;en:string};kind?:"conditions";manualBranches?:Array<{title:{tc:string;en:string};choices:Array<{key:string;label:{tc:string;en:string};text:{tc:string;en:string};anchor:string}>}>;branchAnchors?:string[];roles?:Partial<Record<GuideRole,Array<{title:{tc:string;en:string};text:{tc:string;en:string};anchor:string}>>>}>;
export const hasRoleBrief=(key:string)=>Object.hasOwn(data,key);
export const roleGuideStatus=(key:string)=>!hasRoleBrief(key)?"pending":data[key].kind==="conditions"?"conditions":"role";
export const pendingRoleReason=(key:string,english:boolean)=>(pending as Record<string,{tc:string;en:string}>)[key]?.[english?"en":"tc"]||"";
export function roleBrief(key:string, markdown:string,role:GuideRole,english:boolean):RoleBrief|null {
  const meta=data[key];if(!meta)return null;
  const locale=english?'en':'tc';const ss=guideSections(markdown),tt=tables(ss);
  const cards:BriefCard[]=(meta.roles?.[role]||[]).flatMap(x=>ss.some(s=>s.id===x.anchor)?[{title:x.title[locale],text:x.text[locale],anchor:x.anchor}]:[]);
  const branches:BranchGroup[]=[];
  if(key==='tea/p1') {
    const t=selectTable(tt,x=>x.rows.length===8&&x.rows.every((r,i)=>r[0]===['MT','ST','H1','H2','D1','D2','D3','D4'][i]));
    const r=t?.rows.find(x=>x[0]===role);if(r&&t)cards.unshift({title:t.section.text,text:textRow(r),anchor:t.section.id});
  } else if(key==='tea/p15') {
    const start=selectTable(tt,x=>x.rows.length===4&&x.rows.every((r,i)=>Number(r[0])===i+1)&&x.headers.length===4);
    if(start)branches.push({title:start.section.text,choices:start.rows.map(r=>({key:r[0],label:r[1],cards:[{title:r[2],text:r[3],anchor:start.section.id}]}))});
    const numbers=selectTable(tt,x=>x.headers.length===4&&x.rows.length===8&&x.rows.every((r,i)=>Number(r[0])===i+1));
    const b=numberBranch(numbers?.section.text||'',numbers);if(b)branches.push(b);
  } else if(key==='tea/p2') {
    const t=selectTable(tt,x=>x.headers.includes(role)&&x.rows.length===13);
    const mt=selectTable(tt,x=>x.headers.includes('MT')&&x.rows.length===13);
    if(t)for(let n=1;n<=13;n++) {const r=byNumber(t,n),base=byNumber(mt,n);if(!r)continue;const text=resolveRoleCell(t,r,t.headers.indexOf(role),base?.[1]);if(text)cards.push({title:r[0],text,anchor:ss.find(s=>s.id===`stage-${n}`)?.id||t.section.id});}
    const axle=tt.find(t=>t.section.id==='stage-2'&&t.rows.length===4&&t.rows.every(r=>r.length===4)&&t.rows.some(r=>r[3].includes('MT')&&r[3].includes('ST')));
    if(axle)branches.push({title:axle.section.text,choices:axle.rows.map((r,i)=>({key:String(i),label:r[0],cards:[{title:r[0],text:r[2]+' · '+r[3],anchor:axle.section.id}]}))});
    const fill=tt.find(t=>t.section.id==='stage-5'&&t.rows.length===2&&t.headers.length===3&&t.headers.slice(1).join(' ').includes('D3')&&t.headers.slice(1).join(' ').includes('D4'));
    if(fill&&['D3','D4'].includes(role))branches.push({title:fill.section.text,choices:fill.rows.map((r,i)=>({key:String(i),label:r[0],cards:[{title:r[0],text:r[role==='D3'?1:2],anchor:fill.section.id}]}))});
  } else if(key==='tea/p3') {
    const stasis=selectTable(tt,x=>x.headers.length===4&&x.headers.some(h=>h==='DPS')&&x.rows.length===4);
    if(stasis)branches.push({title:stasis.section.text,choices:stasis.rows.map(r=>{const val=r[role.startsWith('D')?2:1];return {key:r[0],label:r[0],cards:[{title:r[0],text:(/^(同左|Same)$/i.test(val)?r[1]:val)+' · '+r[3],anchor:stasis.section.id}]};})});
    const inception=selectTable(tt,x=>x.headers.length===3&&x.rows.length===3&&/球連線|Orb tether/.test(x.rows[0][0]));
    if(inception)branches.push({title:inception.section.text,choices:inception.rows.slice(0,2).map(r=>({key:r[0],label:r[0],cards:[{title:r[0],text:textRow(r),anchor:inception.section.id}]}))});
    const numbers=selectTable(tt,x=>x.headers.length===3&&x.rows.length===8&&x.rows.every((r,i)=>Number(r[0])===i+1));
    const b=numberBranch(numbers?.section.text||'',numbers);if(b)branches.push(b);
  }
  // Explicit source-backed condition tables, shared only where the mechanic really
  // is random by identity. FRU P3 filters out the other role group's impossible slots.
  for(const t of tt.filter(t=>meta.branchAnchors?.includes(t.section.id))) {
    const rr=key==='fru/p3'&&t.headers.length===7
      ? t.rows.filter(r=>role.startsWith('D') ? /^DPS/.test(r[0]) : !/^DPS/.test(r[0]))
      : t.rows;
    if(!rr.length)continue;
    const uniqueTitle=branches.some(b=>b.title===t.section.text)?t.section.text+' · '+t.headers[0]:t.section.text;
    branches.push({title:uniqueTitle,choices:rr.map((r,i)=>({key:String(i),label:r[0],cards:[{title:r[0],text:r.slice(1).map((cell,j)=>t.headers[j+1]+': '+cell).join(' · '),anchor:t.section.id}]}))});
  }
  for(const group of meta.manualBranches||[]){
    branches.push({title:group.title[locale],choices:group.choices.map(c=>({key:c.key,label:c.label[locale],cards:[{title:c.label[locale],text:c.text[locale],anchor:c.anchor}]}))});
  }
  // A card must resolve to a real section; never invent a target on stale input.
  const valid=(c:BriefCard)=>ss.some(s=>s.id===c.anchor)&&Boolean(c.text);
  return {scope:meta.scope[locale],caveat:meta.caveat[locale],kind:meta.kind==="conditions"?"conditions":"role",cards:cards.filter(valid),branches:branches.filter(b=>b.choices.length>0&&b.choices.every(c=>c.cards.every(valid)))};
}
