import test from 'node:test';
import assert from 'node:assert/strict';
import {physicalPoint,boardScale,rotateInput} from '../../public/workshop/mmw-shared/arena.mjs';
import {waymarks} from '../../src/content/raids/m5s/realtime/waymarks.mjs';
import {space} from '../../src/content/raids/m7s/realtime/extra.mjs';
const near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol,JSON.stringify({a,b}));
test('same physical field markers for every MMW phase; M7 P2 mirror is self inverse',()=>{
 for(const [raid,n] of [['m5s',3],['m6s',5],['m7s',3],['m8s',7]])for(let i=1;i<=n;i++){
  const phase='p'+i;for(const [name,x,y] of waymarks(raid,phase)){const model=physicalPoint(raid,phase,[x,y]);assert.deepEqual(physicalPoint(raid,phase,model),[x,y]);assert(name);}
 }
 assert.deepEqual(waymarks('m7s','p2'),[['B',3.4,-3.4],['D',-3.401,3.399]]);
 assert.deepEqual(physicalPoint('m7s','p2',[3.4,-3.4]),[-3.4,-3.4]);
 assert.deepEqual(physicalPoint('m7s','p1',[3.4,-3.4]),[3.4,-3.4]);
});
test('native floor decal projection scale exactly reproduces canonical pixels per yalm',()=>{
 near(boardScale('m5s','p1',false),512/40);near(boardScale('m6s','p1',false),512/40);near(boardScale('m7s','p2',false),512/50);near(boardScale('m8s','p1',false),440/40);
 near(boardScale('m8s','p5',true),364/40);assert.deepEqual(space('p2'),[12.5,25]);
});
test('camera-relative movement is rotationally invariant and overhead is physical north on mirrored map',()=>{
 for(const [raid,phase] of [['m5s','p1'],['m6s','p1'],['m7s','p2'],['m8s','p5']]){
  for(let i=0;i<64;i++){const angle=i*Math.PI/32;for(const input of [[1,0],[0,-1],[-1,1]]){
    const world=physicalPoint(raid,phase,rotateInput(raid,phase,input,angle,false));
    near(Math.hypot(...world),Math.hypot(...input));
    const expected=[input[0]*Math.cos(angle)+input[1]*Math.sin(angle),-input[0]*Math.sin(angle)+input[1]*Math.cos(angle)];near(world[0],expected[0]);near(world[1],expected[1]);
    const top=physicalPoint(raid,phase,rotateInput(raid,phase,input,angle,true));assert.deepEqual(top,input);
  }}
 }
});
