// MMW/ XivStrat p1 土風魔技, checked against BossMod WindfangStonefang.cs.
// World units are yalms; north is -Y and the true front-half radius is 12.
const P=Math.PI;
const earth=['MT','D4','ST','D2','H2','D1','H1','D3'];
const wind=[['MT','D3'],['ST','D4'],['H2','D2'],['H1','D1']];
const at=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r];
const main=(groups,p)=>Object.fromEntries(groups.flatMap((g,i)=>g.map((k,j)=>[k,p(i,j)])));
export function p1EarthWind(random){
 const isEarth=random()<.5, diagonals=random()<.5;
 const d=diagonals?P/4:0;
 const hazards=[d-P/2,d].map(a=>({kind:'rect',x:0,y:0,a,w:30,h:6,show:true,message:'被光牙的 6m 直線掃到'}));
 const props=Array.from({length:4},(_,i)=>{
   const [x,y]=at(d+i*P/2,10.6);
   return {x,y,r:.55,label:'光牙'};
 });
 const base={sec:6,arenaRadius:12,hazards,props};
 const heading=diagonals?'光牙：X':'光牙：十字';
 if(isEarth){
   const groups=earth.map(k=>[k]);
   const headings=earth.map((_,i)=>(i-.5)*P/4);
   return {...base,name:'土之魔技',cue:'鋼鐵・'+heading,
     targets:main(groups,i=>at(headings[i],10.4)),
     checks:[{kind:'roleCones',p:[0,0],groups:groups.map(g=>[g,P*25/180])},
       {kind:'fixedAngles',groups,headings,message:'土之魔技：站回指定八方，不與鄰位互換'}],
     hazards:[...hazards,{kind:'circle',x:0,y:0,r:9,show:true,message:'踩進土之魔技鋼鐵'}]};
 }
 const support=random()<.5;
 const groups=wind.map(g=>support?[g[1],g[0]]:[...g]);
 const headings=wind.map((_,i)=>(diagonals?0:-P/4)+i*P/2);
 return {...base,name:'風之魔技',cue:'月環・'+heading,marks:groups.map(g=>g.at(-1)),
   statusTeachOnly:true,status:Object.fromEntries(groups.flatMap(g=>[[g[0],'跟同色搭檔分攤'],[g[1],'25° 分攤引導'] ])),
   targets:main(groups,(i,j)=>at(headings[i]+(j-.5)*.075,6.2+j*.35)),
   checks:[{kind:'roleCones',p:[0,0],groups:groups.map(g=>[g,P*25/180])},
     {kind:'fixedAngles',groups,headings,message:'風之魔技：到各自同色標點的安全扇區'}],
   hazards:[...hazards,{kind:'donut',x:0,y:0,inner:8,r:20,show:true,message:'沒有進風之魔技月環內側'}]};
}
