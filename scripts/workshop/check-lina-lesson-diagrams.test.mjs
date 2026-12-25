import assert from 'node:assert/strict';
import test from 'node:test';
import {lessonDiagramUrl,lessonDiagrams} from '../../public/workshop/shared/lina-lesson-pages.mjs';
const base='https://example.test/ff14-raid-hub/en/workshop/shared/lina-lesson-pages.mjs';
const path='guides/tea/p3-inception/images/wormhole.svg';
const record={raid:'tea',phase:'p3',match:{tc:['斷絕'],en:['Wormhole']},
 diagrams:[{path,tc:{alt:'示意圖',caption:'攻略說明'},en:{alt:'Example',caption:'Guide details'}}]};
test('same-origin, correct locale and canonical guide path',()=>{
 assert.equal(lessonDiagramUrl(path,record,base),'https://example.test/ff14-raid-hub/en/'+path);
 assert.equal(lessonDiagramUrl(path,record,base.replace('/en/','/')),'https://example.test/ff14-raid-hub/'+path);
 assert.ok(lessonDiagramUrl('guides/tea/p2-sep/images/fig03_pass1-tc.svg',{raid:'tea',phase:'p2'},base));
 for(const ext of ['png','webp','jpg','jpeg','svg'])assert.ok(lessonDiagramUrl('guides/uwu/p2-ifrit/example.'+ext,{raid:'uwu',phase:'p2'},base));
 assert.ok(lessonDiagramUrl('guides/tea/p4-perfect/11_alpha_11h_safe_SE_pentagon.png',{raid:'tea',phase:'p4'},base));
 assert.ok(lessonDiagramUrl('guides/fru/images/p3-hourglass.svg',{raid:'fru',phase:'p3'},base));
});
test('reject external URLs, traversal, unrelated raids, wrong phases and non-image files',()=>{
 for(const p of [
  '/'+path,'//example.test/'+path,'https://example.test/'+path,path+'?x=1',path+'#x',path.replace('wormhole','../wormhole'),
  path.replace('wormhole','%2e%2e/wormhole'),path.replace('tea','uwu'),path.replace('p3-inception','p2-sep'),
  path.replace('svg','html'),path.replace('images/','images//'),path.replace('images','fake'),path.replaceAll('/','\\')
 ])assert.equal(lessonDiagramUrl(p,record,base),null,p);
});
test('only exact lesson mappings, localized copy, max two illustrations',()=>{
 assert.deepEqual(lessonDiagrams(record,'en',base),[{url:'https://example.test/ff14-raid-hub/en/'+path,alt:'Example',caption:'Guide details'}]);
 assert.deepEqual(lessonDiagrams({...record,match:{tc:[],en:[]}},'en',base),[]);
 assert.deepEqual(lessonDiagrams({...record,match:{tc:['斷絕'],en:[]}},'en',base),[]);
 assert.deepEqual(lessonDiagrams({...record,diagrams:[{path,tc:{alt:'圖',caption:'說明'}}]},'en',base),[]);
 assert.deepEqual(lessonDiagrams({...record,diagrams:[{path,en:{alt:' ',caption:'Valid'}}]},'en',base),[]);
 assert.equal(lessonDiagrams({...record,diagrams:[...record.diagrams,...record.diagrams,...record.diagrams]},'en',base).length,2);
 assert.deepEqual(lessonDiagrams(null,'en',base),[]);
});
