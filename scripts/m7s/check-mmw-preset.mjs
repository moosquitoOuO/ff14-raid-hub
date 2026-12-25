// Reproduce the published MMW coordinates without copying the original preset
// into the repo. Download https://cos.xivstrat.cn/waymarks/07/AacCruiserweight/UISAVE.DAT
// and pass the local file: node scripts/m7s/check-mmw-preset.mjs /path/UISAVE.DAT
// Format: https://github.com/PunishedPineapple/UISAVE_Reader and
// https://github.com/PunishedPineapple/WaymarkLibrarian (104-byte preset).
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {waymarks} from '../../src/content/raids/m5s/realtime/waymarks.mjs';
const raw=fs.readFileSync(process.argv[2]);
const data=Buffer.from(raw.map(b=>b^0x31));
const records=[];
for(let offset=55769;offset<=56081;offset+=104){
 const mapId=data.readUInt16LE(offset+98),mask=data.readUInt8(offset+96);assert.equal(mask,255);
 const points=Object.fromEntries([..."ABCD1234"].map((name,i)=>[name,Array.from({length:3},(_,j)=>data.readInt32LE(offset+i*12+j*4))]));
 records.push({mapId,points});
}
assert.deepEqual(records.map(p=>p.mapId),[1020,1022,1024,1026]);
function compare(record,raid,phase,[ox,oz],height){
 const source=Object.entries(record.points).filter(([,p])=>p[1]===height).map(([n,[x,,z]])=>[n,(x-ox)/1000,(z-oz)/1000]);
 assert.deepEqual(source.sort((a,b)=>a[0].localeCompare(b[0])),waymarks(raid,phase).sort((a,b)=>a[0].localeCompare(b[0])));
}
compare(records[0],'m5s','p1',[100000,100000],0);
compare(records[1],'m6s','p1',[100000,100000],0);
compare(records[2],'m7s','p2',[100000,5000],0);
compare(records[2],'m7s','p3',[100000,5000],-200000);
compare(records[3],'m8s','p1',[100000,100000],0);
console.log('MMW source preset SHA256',createHash('sha256').update(raw).digest('hex'));
console.log('Decoded map IDs, XYZ and height split:',JSON.stringify(records,null,2));
