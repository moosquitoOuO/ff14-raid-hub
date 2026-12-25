import assert from 'node:assert/strict';
import test from 'node:test';
import {spokenObservation} from '../../public/workshop/shared/lina-lesson-pages.mjs';
test('FRU role and visible mechanic are spoken naturally, not a formal header',()=>{
 assert.equal(spokenObservation('D1 · 暴風破・第一輪扇形','','先看隊友和王的位置！','tc'),'D1，現在我們來看暴風破的第一輪扇形。\n先看隊友和王的位置！');
 assert.equal(spokenObservation('第 7/13 段｜第二次水雷','','看自己的弱點。','tc'),'現在來看「第二次水雷」這一步。\n看自己的弱點。');
});
test('avoid repeating known dialogue and retain current visible-status sentence',()=>{
 assert.equal(spokenObservation('D1 · 暴風破・第一輪扇形','','D1，暴風破第一輪扇形先看王。','tc'),'D1，暴風破第一輪扇形先看王。');
 assert.equal(spokenObservation('下一個站位','看頭上！你是 4 號欸。','確認頭上數字。','tc'),'看頭上！你是 4 號欸。\n\n確認頭上數字。');
 assert.equal(spokenObservation('D1 · First conal burst','','Look at party positions.','en'),'Look at party positions.');
});
