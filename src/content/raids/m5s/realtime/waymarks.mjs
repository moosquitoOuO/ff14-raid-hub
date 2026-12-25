// XivStrat MMW field-marker preset: https://xivstrat.cn/07/m5s#waymark
// https://cos.xivstrat.cn/waymarks/07/AacCruiserweight/UISAVE.DAT
// Read the four 104-byte presets at offset 55769 after XOR 0x31 (map IDs
// 1020/1022/1024/1026). XYZ in thousandths of a yalm. Original images:
// https://cos.xivstrat.cn/waymarks/07/{m5s,m6s,m7s_p2,m7s_p3,m8s}.webp
// Canvas +x east, +y south; M7 P2's internal diagram coordinates mirror X
// (horizontal strategy diagram uses rotated view), so all visible geometry,
// input and coaching must reflect X together. Its physical markers are B/D only.
const square=(r,d)=>[['A',0,-r],['B',r,0],['C',0,r],['D',-r,0],['1',-d,-d],['2',d,-d],['3',d,d],['4',-d,d]];
export const m7P2ToPhysical=([x,y])=>[-x,y];
export const m7PhysicalPoint=(phase,p)=>phase==='p2'&&p?m7P2ToPhysical(p):p;
const m7p3=square(10,10).filter(([name])=>name!=='B'&&name!=='D');
const m7p2=[['B',3.4,-3.4],['D',-3.401,3.399]];
export function waymarks(raid,phase){
 if(raid==='m5s')return square(10,12.5);
 if(raid==='m6s')return square(10,10);
 if(raid==='m7s')return (phase==='p2'?m7p2:phase==='p3'?m7p3:[]).map(m=>[...m]);
 if(raid==='m8s')return ['p1','p2','p3'].includes(phase)?square(8.5,6):[];
 return [];
}
export function drawWaymarks(ctx,raid,phase){
 const mirrored=raid==='m7s'&&phase==='p2';
 const colors=['#ff777e','#f1d961','#79c4ff','#b998ff'];
 for(const [name,wx,wy] of waymarks(raid,phase)){
   const [x,y]=mirrored?m7P2ToPhysical([wx,wy]):[wx,wy];
   const n='ABCD1234'.indexOf(name),color=colors[n%4];
   ctx.save();ctx.translate(x,y);if(mirrored)ctx.scale(-1,1);
   // Markers depict arena landmarks, never an instruction or safe-zone overlay.
   ctx.beginPath();if(n<4)ctx.arc(0,0,.92,0,2*Math.PI);else ctx.rect(-.92,-.92,1.84,1.84);
   ctx.strokeStyle=color;ctx.lineWidth=.12;ctx.fillStyle=color+'24';ctx.fill();ctx.stroke();
   ctx.font='bold 1.12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(name,0,0);ctx.restore();
 }
}
