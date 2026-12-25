// MMW P2 Zari original cue / resolution illustrations:
// https://cos.xivstrat.cn/07/m7s/strange_seeds/zari_odd_case_1.webp
// https://cos.xivstrat.cn/07/m7s/strange_seeds/zari_odd_case_2.webp
// The flower body is the pre-resolution cue; the long lines are the eventual
// strike. Draw a simplified body at each actual dropped flower position; only
// explicit practice hints/teaching receive predictive collision polygons.
export function drawBloomCues(ctx,mem,showPrediction,drawShape){
 const fields=mem.bloomFields||[];
 if(!fields.length)return;
 if(showPrediction)for(const h of fields)drawShape(h,'#82c6fb55');
 for(const [x,y] of mem.flowers||[]){
  ctx.save();ctx.translate(x,y);ctx.beginPath();
  for(let i=0;i<16;i++){
   const angle=i*Math.PI/8,r=i%2?.62:1.55,px=Math.cos(angle)*r,py=Math.sin(angle)*r;
   if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
  }
  ctx.closePath();ctx.fillStyle='#ffce8e';ctx.fill();ctx.strokeStyle='#fff1c1';ctx.lineWidth=.12;ctx.stroke();
  ctx.beginPath();ctx.arc(0,0,.4,0,2*Math.PI);ctx.fillStyle='#fff8df';ctx.fill();ctx.restore();
 }
}
