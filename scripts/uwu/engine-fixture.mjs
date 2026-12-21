export default {
 title:"即時測試",
 description:"恆定計時與走位",
 chapters:[{id:"all",label:"全段",description:"一次跑到底"},{id:"safe",label:"移動"}],
 build({role,chapter,seed,api}){
  api.at(0,w=>{w.cue("開始");w.unit("boss",{x:0,y:-20,label:"王",radius:6})});
  api.at(.65,w=>w.cue("第二個事件"));
  if(chapter==="all"){
    api.danger({start:.25,end:1.65,shape:{kind:"circle",x:0,y:0,r:20},label:"圓傷"});
    api.danger({start:1.7,end:2.25,hidden:true,shape:{kind:"line",x1:-50,y1:-35,x2:50,y2:-35,width:6},label:"隱藏線"});
  }
  api.onAction((w,a)=>{if(a==="guard"&&w.use(a,.5)){w.note("技能運作");w.buff("測試效果",.4)}});
  return {duration:2.5,spawn:[0,0],actions:{guard:"測試技能"}};
 }
};
