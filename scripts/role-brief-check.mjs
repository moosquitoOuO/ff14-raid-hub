import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'});
try{
 const {raids,livePhases}=await server.ssrLoadModule('/src/data/raids.ts');
 const {roleBrief}=await server.ssrLoadModule('/src/lib/roleBriefs.ts');
 const {roles}=await server.ssrLoadModule('/src/lib/guideSections.ts');
 let guides=0,covered=0,roleCount=0;
 for (let raid of raids) for (let phase of livePhases(raid)) {
  if(!phase.guide)continue;
  guides++; const key=raid.id+'/'+phase.id;
  let active=false;
  for(let role of roles){
   const brief=roleBrief(key,phase.guide.markdown,role,false);
   if(!brief)continue;
   active=true;roleCount++;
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
  if(active){covered++;console.log('Covered',key);}
 }
 assert.equal(covered,5);assert.equal(roleCount,40);
 console.log({guides,covered,roleCount});
}finally{await server.close();}
