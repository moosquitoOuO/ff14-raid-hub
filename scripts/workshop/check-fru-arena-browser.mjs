// Isolated rendering regression against actual FRU source + synthetic geometry.
// Run from the repository root, CHROME_PATH optional if chromium installed.
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import puppeteer from 'puppeteer-core';
const cwd=process.cwd(),chrome=process.env.CHROME_PATH||'/usr/bin/chromium';
const server=http.createServer(async(req,res)=>{
 try{
  const p=new URL(req.url,'http://127.0.0.1').pathname;
  if(p==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="zh-Hant" data-theme="dark"><body><div id="box" style="width:640px;height:640px;position:relative"></div></body></html>');return}
  const f=resolve(cwd,'.'+p);if(!f.startsWith(cwd+sep))throw Error('path');
  res.setHeader('Content-Type',extname(f)==='.mjs'||extname(f)==='.js'?'text/javascript':'text/plain');
  res.end(await readFile(f))
 }catch{res.statusCode=404;res.end('Not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();await page.setViewport({width:1180,height:820});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port);
 const result=await page.evaluate(async()=>{
  const {Arena3D,Arena2D,visibleFrame}=await import('/public/workshop/fru-shared/arena.mjs');
  const {getPhases}=await import('/src/content/raids/fru/realtime/phases.mjs');
  const phases=getPhases(17),roles=['MT','ST','H1','H2','D1','D2','D3','D4'],box=document.getElementById('box'),arena=new Arena3D(box);
  const A=(x,msg)=>{if(!x)throw Error(msg)}, near=(a,b,eps=1e-5)=>Math.abs(a-b)<eps;
  const mem0=()=>({facing:Object.fromEntries(roles.map(k=>[k,0])),action:{}});
  const views=[];
  for(const p of phases){
   const s=p.steps[0],pos=structuredClone(s.initial||s.targets),mem=mem0();
   arena.render({phase:p,step:s,pos,mem,t:0,elapsed:0,state:'ready',hero:'MT',flash:[],hints:false});
   arena.overhead=true;arena.render({phase:p,step:s,pos,mem,t:.25,elapsed:.25,state:'running',hero:'MT',flash:[],hints:false});
   const snap=arena.snapshot();A(snap.webgl&&snap.triangles>0,'native geometry '+p.id);
   A(roles.every(k=>near(snap.positions[k][0],pos[k][0])&&near(snap.positions[k][1],pos[k][1])),'authoritative actor coords '+p.id);
   const proj=arena.project(-6,8),q=arena.point({clientX:proj.x,clientY:proj.y});A(near(q[0],-6)&&near(q[1],8),'overhead raycast '+p.id);
   views.push({phase:p.id,triangles:snap.triangles,visibleProps:snap.visibleProps.length,boss:snap.boss});
   arena.overhead=false;arena.render({phase:p,step:s,pos,mem,t:.5,elapsed:.5,state:'running',hero:'MT',flash:[],hints:false});
   const z=arena.project(pos.MT[0],pos.MT[1]),w=arena.point({clientX:z.x,clientY:z.y});A(near(w[0],pos.MT[0])&&near(w[1],pos.MT[1]),'perspective raycast '+p.id)
  }
  const mechanicViews=[];
  for(const [id,i,u] of [['p1',6,.25],['p2',15,.5],['p25',1,.25],['p3',2,.5],['p4',3,.5],['p5',2,.84]]){
   const p=phases.find(q=>q.id===id),s=p.steps[i],pos=structuredClone(s.targets),mem=mem0();let t=s.sec*u;
   if(id==='p1')pos.MT=[0,0]; // fog signals must not be visible from center.
   if(id==='p3')mem.p3Returns={MT:[2,-2]};
   const f={phase:p,step:s,pos,mem,t,elapsed:t,state:'running',hero:'MT',flash:[],hints:false};
   let v=visibleFrame(f);
   if(id==='p1'){
    A(v.props.length===0&&!v.boss,'actual hidden raised/lowered clones');
    const nearClone=s.props[0];pos.MT=[nearClone.x*.86,nearClone.y*.86];v=visibleFrame(f);A(v.props.length>0&&v.props.length<8,'actual near clone');
   }
   if(id==='p2')A(v.props.filter(p=>p.model==='mirror').length===3&&v.boss,'actual mirror model and moving boss');
   if(id==='p25')A(v.props.filter(p=>p.model==='crystal').length===9&&!v.boss,'actual 8 crystals and ice veil');
   if(id==='p3')A(v.props.filter(p=>p.model==='hourglass').length===8&&v.props.some(p=>p.x===2&&p.y===-2),'actual hourglasses and stored return');
   if(id==='p4')A(v.props.filter(p=>p.model==='boss').length===2&&!v.boss,'two actual separate bosses');
   if(id==='p5')A(v.props.some(p=>p.kind==='directionArrow'),'actual exaline physical arrows even challenge');
   arena.overhead=true;arena.render(f);mechanicViews.push({id,step:i,props:v.props.length,models:arena.snapshot().models.filter(a=>a[2]>0),arrows:v.props.filter(p=>p.kind==='directionArrow').length});
  }
  const p={id:'p1'},pos=Object.fromEntries(roles.map((k,i)=>[k,[0,i-3.5]])),mem=mem0();pos.MT=[0,0];
  const prop=(label,x,y,r,extra={})=>({label,x,y,r,color:'#83a9e5',...extra});
  const s={name:'synthetic',sec:8,arenaRadius:20,arenaShape:'circle',targets:pos,boss:[0,0],bossTo:[10,-6],bossHeading:Math.PI/4,
   hazards:[{kind:'circle',x:6,y:0,r:2},{kind:'donut',x:0,y:0,r:6,inner:3,show:true}],
   hazardsAt(){return [{kind:'cone',x:0,y:0,a:0,r:28,arc:Math.PI/4,show:true}]},
   persistentAt(){return [{kind:'rect',x:2,y:0,w:1,h:5,a:Math.PI/2}]},
   props:[prop('Sword raised',19,0,1,{visibilityRadius:6.8}),prop('Light crystal',-3,0,1.1),prop('Red mirror',-10,0,1,{to:[10,0],via:[0,8],viaFraction:.5}),{kind:'directionArrow',x:3,y:4,a:Math.PI/2,color:'#ffd477d0'}],links:[['MT','H1','#ffdd77']]};
  const f={phase:p,step:s,pos,mem,t:2,elapsed:2,state:'running',hero:'MT',flash:[],hints:false,lesson:null};
  let v=visibleFrame(f);A(v.hazards.length===2,'challenge hazards only public');A(v.hint===null,'challenge no answer');A(v.props.length===3,'hidden clone');A(near(v.props[1].x,-5)&&near(v.props[1].y,4),'moving prop via');A(v.props[2].kind==='directionArrow','arrow cue preserved');A(v.boss.p.every((x,i)=>near(x,[4.125,-2.475][i])),'boss interpolation');
  arena.render(f);let snap=arena.snapshot();A(!snap.visibleProps.some(p=>p.label==='Sword raised'),'3D no hidden clone');
  pos.MT=[14,0];arena.render(f);snap=arena.snapshot();A(snap.visibleProps.some(p=>p.label==='Sword raised'),'visible clone at actual radius');
  pos.MT=[0,0];arena.render(f);snap=arena.snapshot();A(!snap.visibleProps.some(p=>p.label==='Sword raised'),'hide again immediately');
  A(snap.models.some(([k,pool,n])=>k==='clone'&&pool>=1&&n===0),'pool hides clone model');
  f.hints=true;arena.render(f);A(arena.snapshot().visibleProps.some(p=>p.label==='Sword raised'),'hint clone visible');A(visibleFrame(f).hint===null,'no raw answer in teacher mode');f.propHints=false;arena.render(f);A(!arena.snapshot().visibleProps.some(p=>p.label==='Sword raised'),'teacher can preserve actual fog vision');f.hints=false;
  arena.render(f);const initial=arena.snapshot();
  for(let i=0;i<30;i++){f.t=2+i*.01;arena.render(f)}
  const last=arena.snapshot();A(initial.geometryCount===last.geometryCount&&initial.textureCount===last.textureCount,'stable GPU resource counts');
  arena.overhead=false;arena.drag(82,0);const movement=arena.movement(0,-1),facing=arena.facing();A(near(Math.atan2(movement[1],movement[0]),facing),'camera relative forward equals face');
  box.style.width='320px';box.style.height='400px';arena.fit();arena.overhead=true;arena.render(f);
  const narrow=arena.snapshot(),pt=arena.project(6,-4),back=arena.point({clientX:pt.x,clientY:pt.y});
  A(narrow.drawBuffer[0]===320&&narrow.drawBuffer[1]===400,'native resize');A(near(back[0],6)&&near(back[1],-4),'resize exact raycast');
  arena.destroy();const fallback=new Arena2D(box);fallback.render(f);const fp=fallback.project(-9,11),fq=fallback.point({clientX:fp.x,clientY:fp.y});
  A(near(fq[0],-9)&&near(fq[1],11),'fallback exact raycast');A(!fallback.snapshot().visibleProps.some(p=>p.label==='Sword raised'),'fallback hidden clone');fallback.destroy();
  return {phases:views,mechanicViews,resources:{initial:[initial.geometryCount,initial.textureCount],last:[last.geometryCount,last.textureCount]},narrow:narrow.drawBuffer,raycast:true,visibility:true}
 });
 assert.equal(result.phases.length,6);assert.deepEqual(errors,[]);console.log(JSON.stringify(result,null,2));
}finally{await browser.close();server.close()}
