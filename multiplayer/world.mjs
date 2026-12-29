// Server-authoritative fictional construction and rescue world.
export const CATALOG={generator:{name:'Generator',cost:3,color:0xe9b35f},habitat:{name:'Habitat',cost:4,color:0x74d9bd},relay:{name:'Signal relay',cost:2,color:0x77b9ed},lab:{name:'Research lab',cost:5,color:0xb8a5ee}};
export const fresh=()=>({version:1,width:20,height:16,credits:12,rescued:0,round:1,crew:{x:16,z:10},machines:[{id:'power',type:'generator',x:7,z:5,progress:0},{id:'oxygen',type:'habitat',x:12,z:5,progress:0}],players:{},events:['Station offline. Restore power and oxygen.'],serial:2,day:'',requests:0});
const online=(p,now)=>now-p.seen<45000;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const valid=(s,x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=1&&z>=1&&x<=s.width-1&&z<=s.height-1;
const blocked=(s,x,z)=>s.machines.some(m=>Math.hypot(x-m.x,z-m.z)<.83);
const position=(s,x,z)=>valid(s,x,z)&&!blocked(s,x,z);
const append=(s,t)=>{s.events.unshift(t);s.events=s.events.slice(0,12);};
const ready=s=>s.machines.every(m=>m.progress===2);
function publicView(s,token,now){let p=Object.hasOwn(s.players,token)?s.players[token]:null;return {width:s.width,height:s.height,credits:s.credits,rescued:s.rescued,round:s.round,crew:s.crew,machines:s.machines,events:s.events,ready:ready(s),players:Object.values(s.players).filter(p=>online(p,now)).map(({id,role,x,z})=>({id,role,x,z})),me:p?{id:p.id,role:p.role,x:p.x,z:p.z,seq:p.seq}:null};}
export function apply(s,a,now=Date.now(),makeToken=()=>crypto.randomUUID()){
 const bad=(message,status=400)=>({status,body:{ok:false,message,...(Object.hasOwn(s.players,a?.token)?{view:publicView(s,a.token,now)}:{})}});
 if(!a||typeof a!=='object'||Array.isArray(a))return bad('Invalid action');
 if(a.type==='join'){
  if(typeof a.token==='string'&&Object.hasOwn(s.players,a.token)){let p=s.players[a.token];if(!online(p,now)&&Object.values(s.players).filter(q=>online(q,now)).length>=8)return bad('Station full. Try again shortly.',409);p.seen=now;return {status:200,body:{ok:true,token:a.token,view:publicView(s,a.token,now)}};}
  if(a.token)return bad('Session not found. Start a new engineer.',401);
  if(Object.values(s.players).filter(p=>online(p,now)).length>=8)return bad('Station full. Try again shortly.',409);
  for(const [k,p] of Object.entries(s.players))if(now-p.seen>7*86400000)delete s.players[k];
  if(Object.keys(s.players).length>=128)return bad('Pilot roster is full.',409);
  if(!['systems','rescue','builder'].includes(a.role))return bad('Choose an engineering role');
  const token=makeToken(),id='ENG-'+String(++s.serial).padStart(3,'0');
  if(!token||Object.hasOwn(s.players,token))return bad('Session unavailable',503);
  s.players[token]={id,role:a.role,x:2,z:2,seen:now,lastMove:now,lastAction:0,seq:0};append(s,id+' joined the station.');
  return {status:200,body:{ok:true,token,view:publicView(s,token,now)}};
 }
 const token=typeof a.token==='string'?a.token:'',p=Object.hasOwn(s.players,token)?s.players[token]:null;
 if(!p)return bad('Session not found. Rejoin.',401);
 if(!online(p,now)&&Object.values(s.players).filter(q=>online(q,now)).length>=8)return bad('Station full',409);
 p.seen=now;
 if(a.type==='sync')return {status:200,body:{ok:true,view:publicView(s,token,now)}};
 if(a.type==='leave'){p.seen=now-46000;return {status:200,body:{ok:true}}}
 if(!Number.isSafeInteger(a.seq)||a.seq<1)return bad('Invalid action sequence');
 if(a.seq<=p.seq)return {status:200,body:{ok:true,duplicate:true,view:publicView(s,token,now)}};
 if(a.seq!==p.seq+1)return bad('Synchronize before acting',409);
 if(now-p.lastAction<280)return bad('Wait briefly before the next action',429);
 let message='';
 if(a.type==='move'){
  if(!position(s,a.x,a.z))return bad('Select an open floor position');
  const travel=dist(p,a),allow=Math.min(4,Math.max(.4,(now-p.lastMove)/1000*3+0.25));
  if(travel>allow)return bad('Move in shorter steps');
  for(let i=1;i<=Math.ceil(travel/.2);i++){let t=i/Math.ceil(travel/.2);if(!position(s,p.x+(a.x-p.x)*t,p.z+(a.z-p.z)*t))return bad('Machine blocks that route');}
  p.x=Math.round(a.x*100)/100;p.z=Math.round(a.z*100)/100;p.lastMove=now;
 }else if(a.type==='repair'){
  const m=s.machines.find(m=>m.id===a.id);if(!m||m.progress===2)return bad('Machine is already online');
  if(dist(p,m)>2.35)return bad('Move closer to the machine');
  // Two physical contributions; separate engineers may perform consecutive stages.
  m.progress++;m.lastEngineer=p.id;message=p.id+(m.progress===2?' restored ':' isolated ')+CATALOG[m.type].name+'.';if(m.progress===2)s.credits+=2;
 }else if(a.type==='build'){
  if(!Object.hasOwn(CATALOG,a.machine)||s.machines.length>=32)return bad('Blueprint unavailable or station at capacity');
  const c=CATALOG[a.machine],x=a.x,z=a.z;if(!Number.isInteger(x)||!Number.isInteger(z)||!valid(s,x,z)||dist(p,{x,z})>2.7||dist(s.crew,{x,z})<1.6||s.machines.some(m=>dist(m,{x,z})<2)||Object.values(s.players).some(q=>online(q,now)&&dist(q,{x,z})<1.15))return bad('Choose a clear nearby construction tile');
  if(s.credits<c.cost)return bad('Not enough shared credits');
  s.credits-=c.cost;s.machines.push({id:'m'+(++s.serial),type:a.machine,x,z,progress:2,lastEngineer:p.id});message=p.id+' built '+c.name+'.';
 }else if(a.type==='rescue'){
  if(!ready(s)||dist(p,s.crew)>2.35)return bad('Restore all failed systems and approach the crew beacon.');
  s.rescued++;s.round++;s.credits+=5;message=p.id+' secured crew '+s.rescued+'. A new distress call is incoming.';
  // A new rescue objective, not a reset of player-built infrastructure.
  let target=s.machines[(s.round-2)%s.machines.length];target.progress=0;s.crew={x:s.width-3,z:s.round%2?3:s.height-3};
 }else if(a.type==='expand'){
  if(s.width>=36||s.machines.length<4||s.credits<8||p.x<s.width-4)return bad('Build four machines, earn 8 credits and reach the east boundary.');
  s.credits-=8;s.width+=4;message=p.id+' opened a new construction sector.';
 }else return bad('Unknown operation');
 p.seq=a.seq;p.lastAction=now;if(message)append(s,message);
 return {status:200,body:{ok:true,message,view:publicView(s,token,now)}};
}
