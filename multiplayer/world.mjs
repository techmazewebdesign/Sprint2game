// Server-authoritative fictional construction and rescue world.
export const CATALOG={generator:{name:'Generator',cost:3,color:0xe9b35f},habitat:{name:'Habitat',cost:4,color:0x74d9bd},relay:{name:'Signal relay',cost:2,color:0x77b9ed},lab:{name:'Research lab',cost:5,color:0xb8a5ee},workshop:{name:'Workshop',cost:4,color:0xde9f64,private:true},office:{name:'Company headquarters',cost:6,color:0x91b3c9,private:true},residence:{name:'Residential tower',cost:5,color:0xb4d8c8},hospital:{name:'Rescue hospital',cost:6,color:0xd9e6ef},transit:{name:'Transit hub',cost:4,color:0xf2bc76},cityhall:{name:'City hall',cost:7,color:0x8cafd6}};
export const fresh=()=>({version:1,width:20,height:16,credits:12,rescued:0,round:1,crew:{x:16,z:10},machines:[{id:'power',type:'generator',x:7,z:5,progress:0},{id:'oxygen',type:'habitat',x:12,z:5,progress:0}],players:{},events:['Station offline. Restore power and oxygen.'],serial:2,day:'',requests:0});
const MAX_WIDTH=64,MAX_HEIGHT=32,MAX_MACHINES=64;
export function migrate(s){
 if(s.version===2)return s;
 s.version=2;s.companies=[];s.market=[];s.districts=[{id:'d1',name:'Asteria Central',x:0,z:0}];s.tradeSerial=0;
 for(const p of Object.values(s.players)){p.wallet=10;p.parts=0;p.company=null;}
 return s;
}
const online=(p,now)=>now-p.seen<45000;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const valid=(s,x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=1&&z>=1&&x<=s.width-1&&z<=s.height-1;
const blocked=(s,x,z)=>s.machines.some(m=>Math.hypot(x-m.x,z-m.z)<.83);
const position=(s,x,z)=>valid(s,x,z)&&!blocked(s,x,z);
const append=(s,t)=>{s.events.unshift(t);s.events=s.events.slice(0,12);};
const ready=s=>s.machines.every(m=>m.progress===2);
function publicView(s,token,now){let p=Object.hasOwn(s.players,token)?s.players[token]:null;return {version:s.version,companies:s.companies,market:s.market,districts:s.districts,width:s.width,height:s.height,credits:s.credits,rescued:s.rescued,round:s.round,crew:s.crew,machines:s.machines,events:s.events,ready:ready(s),players:Object.values(s.players).filter(p=>online(p,now)).map(({id,role,x,z})=>({id,role,x,z})),me:p?{id:p.id,role:p.role,x:p.x,z:p.z,seq:p.seq,wallet:p.wallet,parts:p.parts,company:p.company}:null};}
export function apply(s,a,now=Date.now(),makeToken=()=>crypto.randomUUID()){
 migrate(s);
 const bad=(message,status=400)=>({status,body:{ok:false,message,...(Object.hasOwn(s.players,a?.token)?{view:publicView(s,a.token,now)}:{})}});
 if(!a||typeof a!=='object'||Array.isArray(a))return bad('Invalid action');
 if(a.type==='join'){
  if(typeof a.token==='string'&&Object.hasOwn(s.players,a.token)){let p=s.players[a.token];if(!online(p,now)&&Object.values(s.players).filter(q=>online(q,now)).length>=8)return bad('Station full. Try again shortly.',409);p.seen=now;return {status:200,body:{ok:true,token:a.token,view:publicView(s,a.token,now)}};}
  if(a.token)return bad('Session not found. Start a new engineer.',401);
  if(Object.values(s.players).filter(p=>online(p,now)).length>=8)return bad('Station full. Try again shortly.',409);
  for(const [k,p] of Object.entries(s.players))if(now-p.seen>7*86400000&&!p.company&&!s.machines.some(m=>m.owner===p.id)&&!s.market.some(l=>l.seller===p.id))delete s.players[k];
  if(Object.keys(s.players).length>=128)return bad('Pilot roster is full.',409);
  if(!['systems','rescue','builder'].includes(a.role))return bad('Choose an engineering role');
  const token=makeToken(),id='ENG-'+String(++s.serial).padStart(3,'0');
  if(!token||Object.hasOwn(s.players,token))return bad('Session unavailable',503);
  s.players[token]={id,role:a.role,x:2,z:2,seen:now,lastMove:now,lastAction:0,seq:0,wallet:10,parts:0,company:null};append(s,id+' joined the station.');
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
  m.progress++;m.lastEngineer=p.id;message=p.id+(m.progress===2?' restored ':' isolated ')+CATALOG[m.type].name+'.';if(m.progress===2){s.credits+=2;p.wallet=Math.min(100000,p.wallet+1);}
 }else if(a.type==='build'){
  if(!Object.hasOwn(CATALOG,a.machine)||s.machines.length>=MAX_MACHINES)return bad('Blueprint unavailable or station at capacity');
  const c=CATALOG[a.machine],x=a.x,z=a.z;if(!Number.isInteger(x)||!Number.isInteger(z)||!valid(s,x,z)||dist(p,{x,z})>2.7||dist(s.crew,{x,z})<1.6||s.machines.some(m=>dist(m,{x,z})<2)||Object.values(s.players).some(q=>online(q,now)&&dist(q,{x,z})<1.15))return bad('Choose a clear nearby construction tile');
  if(c.private){
   if(!p.company)return bad('Found a company before building private property.');
   if(p.wallet<c.cost)return bad('Not enough personal credits.');
   if(a.machine==='office'&&s.machines.some(m=>m.type==='office'&&m.owner===p.id))return bad('Your company already has a headquarters.');
   p.wallet-=c.cost;
  }else{
   if(s.credits<c.cost)return bad('Not enough shared credits');
   if(a.machine==='cityhall'&&!s.machines.some(m=>m.type==='residence'))return bad('Build a residential tower before a city hall.');
   if(a.machine==='cityhall'&&s.machines.some(m=>m.type==='cityhall'&&dist(m,{x,z})<8))return bad('Choose a different district for the city hall.');
   s.credits-=c.cost;
  }
  let m={id:'m'+(++s.serial),type:a.machine,x,z,progress:2,lastEngineer:p.id,...(c.private?{owner:p.id,company:p.company}: {})};s.machines.push(m);
  if(a.machine==='cityhall'){const district={id:'d'+s.serial,name:'Asteria District '+(s.districts.length+1),x,z};s.districts.push(district);message=p.id+' founded '+district.name+'.';}else message=p.id+' built '+c.name+'.';
 }else if(a.type==='rescue'){
  if(!ready(s)||dist(p,s.crew)>2.35)return bad('Restore all failed systems and approach the crew beacon.');
  s.rescued++;s.round++;s.credits+=5;p.wallet=Math.min(100000,p.wallet+3);message=p.id+' secured crew '+s.rescued+'. A new distress call is incoming.';
  // A new rescue objective, not a reset of player-built infrastructure.
  let critical=s.machines.filter(m=>['generator','habitat','relay','hospital','transit'].includes(m.type));let target=critical[(s.round-2)%critical.length]||s.machines[0];target.progress=0;let spot={x:s.width-3,z:s.round%2?3:s.height-3};if(blocked(s,spot.x,spot.z)){for(let x=s.width-2;x>=1;x--){if(!blocked(s,x,spot.z)){spot.x=x;break;}}}s.crew=spot;
 }else if(a.type==='expand'){
  const south=a.direction==='south';if(s.machines.length<4||s.credits<8||(south?p.z<s.height-4||s.height>=MAX_HEIGHT:p.x<s.width-4||s.width>=MAX_WIDTH))return bad('Build four machines, earn 8 credits and reach the selected frontier.');
  s.credits-=8;if(south)s.height+=4;else s.width+=4;message=p.id+' opened a new '+(south?'southern':'eastern')+' construction sector.';
 }else if(a.type==='company'){
  if(p.company)return bad('You already own a company.');
  if(p.wallet<2||s.companies.length>=64)return bad('You need 2 personal credits and an available company slot.');
  p.wallet-=2;const company={id:'c'+(++s.serial),name:p.id+' Works',owner:p.id};s.companies.push(company);p.company=company.id;message=p.id+' founded '+company.name+'.';
 }else if(a.type==='produce'){
  const m=s.machines.find(m=>m.id===a.id&&m.type==='workshop');if(!m||m.owner!==p.id||m.progress!==2||dist(p,m)>2.35)return bad('Approach your own operational workshop.');
  if(p.parts>=100||now-(m.lastProduction||0)<10000)return bad('Workshop is cooling down or inventory is full.');
  if(p.wallet<1)return bad('Production requires 1 personal credit.');
  p.wallet--;p.parts=Math.min(100,p.parts+2);m.lastProduction=now;message=p.id+' manufactured two machine parts.';
 }else if(a.type==='list'){
  if(!Number.isInteger(a.qty)||a.qty<1||a.qty>10||!Number.isInteger(a.price)||a.price<1||a.price>10||p.parts<a.qty||s.market.length>=40||s.market.filter(l=>l.seller===p.id).length>=4)return bad('List 1–10 available parts at 1–10 credits each (max 4 offers).');
  p.parts-=a.qty;s.market.push({id:'l'+(++s.tradeSerial),seller:p.id,company:p.company,qty:a.qty,price:a.price});message=p.id+' listed '+a.qty+' parts.';
 }else if(a.type==='buy'){
  const i=s.market.findIndex(l=>l.id===a.id),l=s.market[i];if(!l||l.seller===p.id)return bad('Offer unavailable or owned by you.');
  const seller=Object.values(s.players).find(q=>q.id===l.seller),total=l.price*l.qty;
  if(!seller||p.wallet<total||p.parts+l.qty>100||seller.wallet+total>100000)return bad('Trade cannot be completed with current balance or inventory.');
  p.wallet-=total;seller.wallet+=total;p.parts+=l.qty;s.market.splice(i,1);message=p.id+' bought '+l.qty+' parts from '+seller.id+'.';
 }else if(a.type==='cancel'){
  const i=s.market.findIndex(l=>l.id===a.id&&l.seller===p.id),l=s.market[i];if(!l||p.parts+l.qty>100)return bad('Offer not yours or inventory full.');
  p.parts+=l.qty;s.market.splice(i,1);message=p.id+' cancelled a parts offer.';
 }else if(a.type==='supply'){
  const m=s.machines.find(m=>m.id===a.id&&m.progress<2);if(!m||dist(p,m)>2.35||p.parts<1)return bad('Bring a part to a failed machine.');
  p.parts--;m.progress++;m.lastEngineer=p.id;if(m.progress===2){s.credits+=2;p.wallet=Math.min(100000,p.wallet+1);}message=p.id+' installed a replacement part.';

 }else return bad('Unknown operation');
 p.seq=a.seq;p.lastAction=now;if(message)append(s,message);
 return {status:200,body:{ok:true,message,view:publicView(s,token,now)}};
}
