import test from 'node:test';
import assert from 'node:assert/strict';
import {validBetaFiveStack, validBetaSplitStack, betaFiveMarker} from '../src/content/raids/tea/p4-perfect/simulator/beta-stack.mts';
const roles=['bigLight','smallLight','smallLight','smallLight','smallDarkNear','bigDark','smallDarkFar','smallDarkNone'];
const at=(i,x,y)=>({id:i,betaRole:roles[i],betaTether:i===1||i===4?"near":i===2||i===6?"far":undefined,x,y});
const five=()=>[at(0,0,-235),at(1,-8,-235),at(2,8,-235),at(3,0,-243),at(4,0,-220),at(5,240,0),at(6,0,240),at(7,-240,0)];
const split=()=>roles.map((r,i)=>at(i,i%3*4,i<4?-145:145));
test('β five stack uses actual untethered small-Light marker and exact five identities even when translated',()=>{const g=five();assert.equal(validBetaFiveStack(g),true);g.forEach(a=>{a.x+=30;a.y+=10});assert.equal(validBetaFiveStack(g),true)});
test('β A-region count is not enough: opposite edges miss actual Shared Sentence radius',()=>{const g=five();g[3].x=-60;g[4].x=60;assert.ok(g.filter(a=>Math.hypot(a.x,a.y+235)<=65).length===5);assert.equal(validBetaFiveStack(g),false)});
test('β five stack rejects a swapped far player and an extra player',()=>{let g=five();g[4].x=180;g[4].y=0;g[6].x=0;g[6].y=-235;assert.equal(validBetaFiveStack(g),false);g=five();g[5].x=0;g[5].y=-230;assert.equal(validBetaFiveStack(g),false)});
test('β 4/4 requires actual Beacon circles, not just the assigned A/C zones',()=>{let g=split();assert.equal(validBetaSplitStack(g),true);g[0].x=-55;g[1].x=55;assert.equal(g.filter(a=>Math.hypot(a.x,a.y+145)<=58).length,4);assert.equal(validBetaSplitStack(g),false)});
test('β split rejects wrong identity or shared occupancy between both circles',()=>{let g=split();[g[1].y,g[6].y]=[g[6].y,g[1].y];assert.equal(validBetaSplitStack(g),false);g=split();g[0].y=-20;g[5].y=20;for(const a of g)a.y=a.id<4?-20:20;assert.equal(validBetaSplitStack(g),false)});

test('β first stack is NOT centered on big light; all three small-light tether permutations identify the sole untethered marker',()=>{for(const marker of [1,2,3]){const g=five(),others=[1,2,3].filter(i=>i!==marker);g[marker].betaTether=undefined;g[others[0]].betaTether='near';g[others[1]].betaTether='far';assert.equal(betaFiveMarker(g).id,marker);assert.equal(validBetaFiveStack(g),true);g[0].x=-60;g[marker].x=0;g[4].x=60;assert.equal(validBetaFiveStack(g),true);g[marker].x=60;assert.equal(validBetaFiveStack(g),false)}});
