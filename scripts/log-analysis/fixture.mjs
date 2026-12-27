// Synthetic fabricated sample only, not a real player or pull.
const stamp = s => `2026-12-01T12:00:${String(s).padStart(2,"0")}.0000000+00:00`;
const SELF="10000001", OTHER="10000002", BOSS="40000001", UNKNOWN="E0000000";
const name = id=>({[SELF]:"Synthetic Self",[OTHER]:"Synthetic Other",[BOSS]:"Synthetic Training Enemy",[UNKNOWN]:""}[id]);
const line=(code,t,...v)=>[code,stamp(t),...v,"deadbeef"].join("|");
const snapshot=(t,seq,target,ability="Synthetic attack")=>{
  const fields=Array(54).fill("0"); Object.assign(fields,{0:"22",1:stamp(t),2:BOSS,3:name(BOSS),4:"AB1",5:ability,6:target,7:name(target),24:"3000",25:"5000",44:seq,45:"0",46:"2",47:"00",48:""});return fields.join("|")+"|deadbeef";
};
const result=(t,seq,target,hp,shield="20")=>line("37",t,target,name(target),seq,hp,"5000","1000","10000",shield,"","0","0","0","0");
const death=(t,target)=>line("25",t,target,name(target),BOSS,name(BOSS));
const status=(t,code="26")=>line(code,t,"AB","Synthetic shield","15.0",OTHER,name(OTHER),SELF,name(SELF),"00","5000","5000");
const cast=t=>line("20",t,BOSS,name(BOSS),"AB1","Synthetic attack",SELF,name(SELF),"3","0","0","0","0");
export const fixture=[
 line("01",0,"AB","Synthetic arena"),
 line("02",0,SELF,name(SELF)),
 line("03",0,SELF,name(SELF),"15","100","00","0","","0","0","5000","5000","0","0","","","0","0","0","0"),
 line("260",0,"0","0","1","1"),
 line("260",1,"1","1","1","1"),
 cast(2),status(3),snapshot(4,"00001234",SELF),snapshot(4,"00001234",OTHER),
 result(5,"00001234",OTHER,"4000"),result(6,"00001234",SELF,"2000"),status(7,"30"),death(8,SELF),
 result(10,"FF",SELF,"4000"),snapshot(11,"777",SELF,"<img src=x onerror=alert(1)>"),result(12,"777",SELF,"0"),death(13,SELF),
 line("260",14,"0","0","1","1"),
 line("260",15,"1","1","1","1"),cast(16),death(17,OTHER),line("260",18,"0","0","1","1")
].join("\n");
export { SELF,OTHER,BOSS,UNKNOWN,line,stamp,snapshot,result,cast,death,status };
