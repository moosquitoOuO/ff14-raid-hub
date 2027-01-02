import assert from 'node:assert/strict';
import fs from 'node:fs';
const manifest=JSON.parse(fs.readFileSync('src/data/role-briefs.json','utf8'));
import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'});
try{
 const {raids,livePhases}=await server.ssrLoadModule('/src/data/raids.ts');
 const {roleBrief}=await server.ssrLoadModule('/src/lib/roleBriefs.ts');
 const {rolesForGuide,guideSections}=await server.ssrLoadModule('/src/lib/guideSections.ts');
 let guides=0,covered=0,roleCount=0,conditionOnly=0;
 for (let raid of raids) for (let phase of livePhases(raid)) {
  if(!phase.guide)continue;
  guides++; const key=raid.id+'/'+phase.id;
  let active=false;
  for(let role of rolesForGuide(key)){
   const brief=roleBrief(key,phase.guide.markdown,role,false);
   if(!brief)continue;
   active=true;roleCount++;
   const original=manifest[key]?.roles?.[role]||[]; const sections=guideSections(phase.guide.markdown);
   assert(original.length>0,key+' '+role+' missing curated source record');
   for(const card of original){assert(sections.some(s=>s.id===card.anchor),key+' bad anchor '+card.anchor);assert(card.title.tc&&card.title.en&&card.text.tc&&card.text.en,key+' incomplete bilingual card');}
   assert(brief.cards.length>=original.length,key+' dropped authored role card');
   for(const anchor of manifest[key].branchAnchors||[])assert(sections.some(s=>s.id===anchor),key+' missing branch source '+anchor);
   for(const group of manifest[key].manualBranches||[]){
     assert(group.choices.length>=2);
     for(const choice of group.choices){assert(sections.some(s=>s.id===choice.anchor),key+' missing manual branch source '+choice.anchor);assert(choice.label.tc&&choice.label.en&&choice.text.tc&&choice.text.en,key+' incomplete branch locales');}
     assert(brief.branches.some(b=>b.title===group.title.tc&&b.choices.length===group.choices.length),key+' dropped manual condition');
   }
   assert(brief.cards.length>0,key+' '+role+' lacks role cards');
   assert(brief.cards.every(c=>c.title&&c.text&&c.anchor));
   if(key==='tea/p15')assert.deepEqual(brief.branches.map(x=>x.choices.length),[4,8]);
   if(key==='tea/p2'){
     assert(brief.cards.length>=14,key+' '+role+' lacks stages');
     assert(brief.branches[0].choices.length===4,key+' '+role+' missing axes');
     assert(!brief.cards.some(c=>/^同(?:左|\s*(?:D1|MT))/.test(c.text)),key+' '+role+' unresolved role cross-reference');
   }
   if(key==='tea/p3')assert.deepEqual(brief.branches.map(x=>x.choices.length),[4,2,8]);
   if(key==='tea/p4')assert.equal(brief.branches.length,6,key+' missing source conditions');
  }
  if(active){covered++;if(manifest[key].kind==="conditions")conditionOnly++;console.log('Covered',key);}
 }
 assert.equal(covered,Object.keys(manifest).length);assert.equal(roleCount,covered*8);
 console.log({guides,roleBacked:covered-conditionOnly,conditionOnly,remaining:guides-covered,roleCount});
}finally{await server.close();}
