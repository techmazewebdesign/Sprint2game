// Server-authoritative fictional construction and rescue world.
export const CATALOG={generator:{name:'Generator',cost:3,color:0xe9b35f},habitat:{name:'Habitat',cost:4,color:0x74d9bd},relay:{name:'Signal relay',cost:2,color:0x77b9ed},lab:{name:'Research lab',cost:5,color:0xb8a5ee},workshop:{name:'Workshop',cost:4,color:0xde9f64,private:true},office:{name:'Company headquarters',cost:6,color:0x91b3c9,private:true},residence:{name:'Residential tower',cost:5,color:0xb4d8c8},hospital:{name:'Rescue hospital',cost:6,color:0xd9e6ef},transit:{name:'Transit hub',cost:4,color:0xf2bc76},cityhall:{name:'City hall',cost:7,color:0x8cafd6},mine:{name:'Mineral extractor',cost:5,color:0xa98c68,private:true},solar:{name:'Solar farm',cost:4,color:0x658db7,private:true},greenhouse:{name:'Greenhouse',cost:4,color:0x79be8f,private:true},refinery:{name:'Materials refinery',cost:6,color:0x9aafba,private:true},school:{name:'Engineering academy',cost:5,color:0xa6c2d6},factory:{name:'Custom factory',cost:6,color:0x8798a0,private:true}};
export const fresh=()=>({version:1,width:20,height:16,credits:12,rescued:0,round:1,crew:{x:16,z:10},machines:[{id:'power',type:'generator',x:7,z:5,progress:0},{id:'oxygen',type:'habitat',x:12,z:5,progress:0}],players:{},events:['Station offline. Restore power and oxygen.'],serial:2,day:'',requests:0});
export const MAX_PLAYERS=32;
const MAX_WIDTH=80,MAX_HEIGHT=40,MAX_MACHINES=96;
export const ROLES=['systems','rescue','builder','industrial','logistics','researcher'];
const RESOURCES=['ore','energy','food','parts'];
function stock(p,r){return r==='parts'?p.parts:p.resources[r];}
function adjust(p,r,n){if(r==='parts')p.parts+=n;else p.resources[r]+=n;}
function nearestFree(s,x,z){let points=[];for(let i=1;i<s.width;i++)for(let j=1;j<s.height;j++)if(!s.machines.some(m=>Math.hypot(m.x-i,m.z-j)<2)&&Math.hypot(s.crew.x-i,s.crew.z-j)>2&&!Object.values(s.players).some(p=>Math.hypot(p.x-i,p.z-j)<1.5))points.push([i,j]);points.sort((a,b)=>Math.hypot(a[0]-x,a[1]-z)-Math.hypot(b[0]-x,b[1]-z));return points[0];}
export function migrate(s){
 if(s.version===8)return s;
 if(s.version===7)return upgrade8(s);
 if(s.version===6)return upgrade7(s);
 if(s.version===5)return upgrade6(s);
 if(s.version===4)return upgrade5(s);
 if(s.version===3){return upgrade4(s);}
 if(s.version!==2){s.version=2;s.companies=[];s.market=[];s.districts=[{id:'d1',name:'Asteria Central',x:0,z:0}];s.tradeSerial=0;for(const p of Object.values(s.players)){p.wallet=10;p.parts=0;p.company=null;}}
 s.version=3;s.width=Math.max(s.width,40);s.height=Math.max(s.height,24);s.routes=[];s.deliveries=0;
 for(const p of Object.values(s.players)){p.resources={ore:0,energy:0,food:0};p.deliveries=0;p.cargo=null;p.research=0;}
 for(const l of s.market)l.resource=l.resource||'parts';
 // Preserve existing structures and create three distinct transit-linked city centers.
 const centers=[['Asteria Central',4,4],['Helios Foundry',24,6],['Verdant Haven',29,19]];
 const hubs=[];for(const [name,x,z] of centers){let site=nearestFree(s,x,z);if(!site)continue;let hub={id:'hub'+(++s.serial),type:'transit',x:site[0],z:site[1],progress:2,city:name};s.machines.push(hub);hubs.push(hub);let city=s.districts.find(d=>d.name===name);if(city)Object.assign(city,{x:hub.x,z:hub.z,hub:hub.id});else s.districts.push({id:'d'+s.serial,name,x:hub.x,z:hub.z,hub:hub.id});}
 for(let i=1;i<hubs.length;i++)s.routes.push({id:'r'+(++s.serial),a:hubs[0].id,b:hubs[i].id});
 s.events.unshift('Three cities connected by the Asteria Transit Network.');s.events=s.events.slice(0,12);
 return upgrade4(s);
}
function upgrade4(s){s.version=4;s.incidents=[];s.incidentSerial=0;s.nextIncident=0;s.civilianRescues=0;for(const p of Object.values(s.players)){p.interior=null;p.vehicle=null;}for(const d of s.districts){d.population=24;d.sheltered=0;d.food=12;d.energy=12;}return upgrade5(s);}
export const SECTORS=[
 {id:'asteria',name:'Asteria',kind:'temperate planet',theme:'temperate',export:'food'},
 {id:'meridian',name:'Meridian Orbital',kind:'orbital station',theme:'orbital',export:'parts'},
 {id:'kestrel',name:'Kestrel',kind:'desert planet',theme:'desert',export:'ore'},
 {id:'nereid',name:'Nereid',kind:'ice planet',theme:'ice',export:'energy'},
 {id:'echo',name:'Echo Array',kind:'satellite',theme:'satellite',export:'parts'}];
const FLIGHTS=[['asteria','meridian'],['meridian','kestrel'],['meridian','nereid'],['meridian','echo'],['kestrel','nereid']];
const LOCAL=new Set(['width','height','machines','crew','districts','routes','round','incidents','nextIncident','people','npcTick','families']);
const sectorId=p=>p?.sector||'asteria';
function upgrade5(s){
 s.version=5;s.sectors={};s.spaceDeliveries=0;
 const layouts={meridian:{width:24,height:22,sites:[['transit',4,4],['habitat',10,5],['generator',16,5],['lab',9,13],['hospital',17,15],['relay',4,16]]},kestrel:{width:36,height:26,sites:[['transit',4,4],['mine',14,8],['refinery',20,8],['generator',14,17],['habitat',26,18],['solar',26,6]]},nereid:{width:32,height:28,sites:[['transit',4,4],['generator',12,6],['greenhouse',20,8],['habitat',10,17],['solar',25,20],['lab',21,15]]},echo:{width:19,height:17,sites:[['transit',4,4],['relay',10,5],['generator',14,11],['lab',6,11]]}};
 for(const d of SECTORS.slice(1)){let l=layouts[d.id],machines=l.sites.map(([type,x,z],i)=>({id:d.id+'-'+i,type,x,z,progress:i===1?0:2,...(i===0?{city:d.name+' Port'}:{})}));s.sectors[d.id]={width:l.width,height:l.height,machines,crew:{x:l.width-3,z:l.height-3},districts:[{id:d.id+'-city',name:d.name,x:4,z:4,hub:machines[0].id,population:d.id==='echo'?8:36,sheltered:0,food:12,energy:12}],routes:[],round:1,incidents:[],nextIncident:0};}
 for(const p of Object.values(s.players)){p.sector='asteria';p.spaceCargo=null;p.spaceDeliveries=0;}
 return upgrade6(s);
}
const COORDS=[[13,48],[42,48],[75,16],[78,78],[42,15]];
function upgrade6(s){s.version=6;s.universe=SECTORS.map((d,i)=>({...d,x:COORDS[i][0],z:COORDS[i][1]}));s.flights=FLIGHTS.map(r=>[...r]);s.people={};s.npcTick=0;for(const r of Object.values(s.sectors)){r.people={};r.npcTick=0;}for(const p of Object.values(s.players))p.flight=null;return upgrade7(s);}
const companyAccount=c=>{c.balance??=0;c.inventory??={ore:0,energy:0,food:0,parts:0};c.auto??=false;c.shipments??=[];c.ledger??=[];c.produced??=0;c.sold??=0;c.cursor??=0;return c;};
function upgrade7(s){s.version=7;s.economy={last:0,ticks:0,volume:0,prices:{ore:2,energy:2,food:2,parts:3},events:[]};for(const c of s.companies)companyAccount(c);return upgrade8(s);}
const SHIPS={explorer:{speed:12,color:'silver'},freighter:{speed:9,color:'amber'},rescue:{speed:14,color:'teal'}};
const PAINTS=['silver','amber','teal','red'];
function designDefaults(p){p.designs??={ship:{class:'explorer',paint:'silver'},factory:{resource:'parts',layout:'compact'}};return p.designs;}
function upgrade8(s){s.version=8;s.robots=[];s.robotTick=0;s.families={};for(const r of Object.values(s.sectors))r.families={};for(const p of Object.values(s.players))designDefaults(p);return s;}
function production(m){return m.type==='factory'?{resource:m.design?.resource||'parts',qty:m.design?.layout==='industrial'?3:2,cost:m.design?.layout==='industrial'?2:1}: {resource:{mine:'ore',solar:'energy',greenhouse:'food',refinery:'parts',workshop:'parts'}[m.type],qty:2,cost:1};}
function robotTick(s,now){if(now-(s.robotTick||0)<8000)return;s.robotTick=now;for(const r of s.robots){if(!r.enabled||!r.program.length)continue;let w=r.sector==='asteria'?s:s.sectors[r.sector];if(!w)continue;let op=r.program[r.step%r.program.length],m=w.machines.find(m=>m.id===op.target);if(!m){r.status='Target unavailable';r.step++;continue;}let dx=m.x-r.x,dz=m.z-r.z,d=Math.hypot(dx,dz);if(d>1.8){let k=Math.min(1.7,d-1.6)/d;let moved=false;for(const [x,z] of [[r.x+dx*k,r.z+dz*k],[r.x+dx*k,r.z],[r.x,r.z+dz*k]])if(position(w,x,z)){r.x=x;r.z=z;moved=true;break;}r.status=moved?'Travelling to '+CATALOG[m.type].name:'Route obstructed';continue;}if(op.task==='repair'&&m.progress<2){if(r.charge<1){r.status='Recharge required';continue;}r.charge--;m.progress++;m.lastEngineer=r.id;if(m.progress===2)s.credits+=1;r.status='Repaired '+CATALOG[m.type].name+' ('+m.progress+'/2)';}else r.status=op.task==='repair'?'System online':op.task==='survey'?'Survey: '+CATALOG[m.type].name+' '+m.progress+'/2':'Patrol complete';r.completed++;r.step++;}}
function assistantHint(s,p){if(!p)return 'Choose your engineering role.';if(p.flight?.cabin)return 'Inspect the engine, cargo deck and cockpit; return to the entrance to resume flight.';if(p.flight)return 'Set a course to a connected beacon, pilot and dock within range.';if(p.interior)return 'Walk to the diagnostic console, fix the system and return to the entrance.';const incident=s.incidents[0];if(incident)return 'Emergency: approach '+(s.machines.find(m=>m.id===incident.hub)?.city||'the affected hub')+', enter and restore its console.';let failed=s.machines.filter(m=>m.progress<2).sort((a,b)=>dist(p,a)-dist(p,b))[0];if(failed)return 'Nearest failed system: '+CATALOG[failed.type].name+'. Approach and repair or program a maintenance robot.';if(!p.company)return 'Found a company to design a factory and automate production.';return 'Build, trade, train citizens at an academy, or expand the frontier.';}
function economicRegions(s){return [{id:'asteria',world:s},...Object.entries(s.sectors).map(([id,world])=>({id,world}))];}
function companyLog(c,t,msg){c.ledger.unshift({at:t,event:msg});c.ledger=c.ledger.slice(0,8);}
function tickEconomy(s,now){
 const e=s.economy;if(!e.last){e.last=now;return;}if(now-e.last<30000)return;e.last=now;e.ticks++;
 const regions=economicRegions(s),cities=regions.flatMap(r=>r.world.districts.map(d=>({d,sector:r.id,world:r.world})));
 for(const {d} of cities){d.budget=Math.min(80,(d.budget??24)+Math.max(1,Math.floor((d.population||6)/20)));d.ore??=4;d.parts??=4;if(e.ticks%3===0){d.ore=Math.max(0,d.ore-1);d.parts=Math.max(0,d.parts-1);}}
 for(const r of RESOURCES){let avg=cities.reduce((v,c)=>v+(c.d[r]||0),0)/Math.max(1,cities.length);e.prices[r]=Math.max(1,Math.min(5,(r==='parts'?3:2)+(avg<5?1:avg>20?-1:0)));}
 for(const c0 of s.companies){const c=companyAccount(c0);for(const cargo of [...c.shipments])if(now>=cargo.arrive){let city=cities.find(q=>q.sector===cargo.to&&q.d.id===cargo.city),value=cargo.qty*cargo.price;if(city&&city.d.budget>=value&&(city.d[cargo.resource]||0)+cargo.qty<=250){city.d.budget-=value;city.d[cargo.resource]=(city.d[cargo.resource]||0)+cargo.qty;c.balance=Math.min(100000,c.balance+value);c.sold+=cargo.qty;e.volume+=value;companyLog(c,now,'Delivered '+cargo.qty+' '+cargo.resource+'; earned '+value+' cr.');}else {c.inventory[cargo.resource]=Math.min(100,c.inventory[cargo.resource]+cargo.qty);companyLog(c,now,'Shipment returned: buyer unavailable.');}c.shipments=c.shipments.filter(v=>v!==cargo);}
  if(!c.auto)continue;
  const facilities=regions.flatMap(r=>r.world.machines.filter(m=>m.company===c.id&&m.progress===2&&['mine','solar','greenhouse','refinery','workshop','factory'].includes(m.type)).map(m=>({m,sector:r.id,world:r.world})));
  if(!facilities.length)continue;
  const f=facilities[c.cursor++%facilities.length],{resource,qty,cost}=production(f.m);
  if(c.balance>=cost&&c.inventory[resource]<=100-qty&&(f.m.type!=='refinery'||c.inventory.ore>=2&&c.inventory.energy>=1)){c.balance-=cost;if(f.m.type==='refinery'){c.inventory.ore-=2;c.inventory.energy--;}c.inventory[resource]+=qty;c.produced+=qty;companyLog(c,now,'Produced '+qty+' '+resource+' at '+f.sector+'.');}
  if(c.shipments.length>=2)continue;
  const r=RESOURCES.find(r=>c.inventory[r]>=2);if(!r)continue;
  const localLink=(q)=>q.sector===f.sector||connected(s,f.sector,q.sector),buyer=cities.filter(q=>localLink(q)&&q.d.hub&&q.world.machines.some(m=>m.id===q.d.hub&&m.progress===2)&&q.d.budget>=e.prices[r]*2&&(q.d[r]||0)<18).sort((a,b)=>(a.d[r]||0)-(b.d[r]||0))[0];
  if(buyer){c.inventory[r]-=2;c.shipments.push({resource:r,qty:2,from:f.sector,to:buyer.sector,city:buyer.d.id,price:e.prices[r],arrive:now+(buyer.sector===f.sector?15000:45000)});companyLog(c,now,'Dispatched '+r+' to '+buyer.d.name+'.');}
 }
 e.events.unshift('Cycle '+e.ticks+' · trade volume '+e.volume+' cr');e.events=e.events.slice(0,6);
}
function scoped(root,token){const local=()=>root.sectors[sectorId(root.players[token])]||root;return new Proxy(root,{get(t,k){return LOCAL.has(k)?local()[k]:t[k];},set(t,k,v){if(LOCAL.has(k))local()[k]=v;else t[k]=v;return true;}});}
function localSector(s,id){return s.sectors[id]||null;}
function connected(s,a,b){return s.flights.some(([x,y])=>x===a&&y===b||x===b&&y===a);}
function port(s,p){return s.machines.find(m=>m.type==='transit'&&m.progress===2&&dist(p,m)<=2.35);}
function localPlayers(s,p){return Object.values(s.players).filter(q=>sectorId(q)===sectorId(p));}
function spaceDirectory(s){return s.universe.map(d=>({...d,connections:s.flights.filter(r=>r.includes(d.id)).map(r=>r.find(x=>x!==d.id)),exports:d.export}));}
function npcs(s,now){
 const roster=s.people||(s.people={}),out=[];let tick=now-(s.npcTick||0)>=5000;if(tick)s.npcTick=now;
 for(const d of s.districts.slice(0,5)){const count=Math.min(3,Math.max(1,Math.ceil((d.population||8)/12)));for(let i=0;i<count;i++){const id=d.id+'-npc-'+i,role=['technician','medic','resident'][i],alert=s.incidents.some(v=>v.city===d.id);let n=roster[id];if(!n){n=roster[id]={id,role,name:['Mira','Noor','Ari','Sol','Iris','Kai'][(i+d.id.length)%6]+' '+d.name.split(' ')[0],x:Math.min(s.width-1,Math.max(1,d.x+1.5+i*.35)),z:Math.min(s.height-1,Math.max(1,d.z+1.3)),need:0,experience:0,goal:'settling in',memory:[]};}
 n.family??=d.id+'-family-'+Math.floor(i/2);n.education??=0;n.career??='Trainee';n.ambition??={technician:'Become chief systems engineer',medic:'Build a trusted clinic',resident:'Build a stable home'}[role];n.ambitionProgress??=0;n.social??=0;n.relationships??={};
 let goal=alert?'seeking shelter':n.need>=7?'resting and eating':n.social>=5?'meeting a friend':n.education<100&&n.experience%5===0&&s.machines.some(m=>m.type==='school'&&m.progress===2)?'studying':role==='medic'?'patrolling clinic':role==='technician'?'inspecting systems':'commuting';
 if(goal!==n.goal){n.memory.push({at:now,event:goal==='seeking shelter'?'Emergency reported; heading to shelter.':n.goal==='seeking shelter'?'Emergency cleared; returning to duty.':'New goal: '+goal});n.memory=n.memory.slice(-6);n.goal=goal;n.experience++;}
 if(tick){let type=alert||goal==='meeting a friend'?'transit':goal==='studying'?'school':goal==='resting and eating'||role==='resident'?'habitat':role==='medic'?'hospital':'generator',target=s.machines.filter(m=>m.type===type&&m.progress===2).sort((a,b)=>dist(n,a)-dist(n,b))[0]||s.machines.find(m=>m.id===d.hub)||d;let tx=Math.min(s.width-1,Math.max(1,target.x+1.4)),tz=Math.min(s.height-1,Math.max(1,target.z+1.2)),dx=tx-n.x,dz=tz-n.z,len=Math.hypot(dx,dz);if(len>.5){let k=Math.min(2,len)/len;for(let [x,z] of [[n.x+dx*k,n.z+dz*k],[n.x+dx*k,n.z],[n.x,n.z+dz*k]])if(position(s,x,z)){n.x=x;n.z=z;break;}}else if(goal==='resting and eating')n.need=0;else if(goal==='meeting a friend'){n.social=0;}else if(goal==='studying'){n.education=Math.min(100,n.education+10);n.experience++;n.memory.push({at:now,event:'Completed academy training.'});n.memory=n.memory.slice(-6);}else if(!alert){n.experience++;n.need=Math.min(10,n.need+1);n.social=Math.min(10,n.social+1);n.ambitionProgress=Math.min(100,n.ambitionProgress+2);if(n.ambitionProgress===100&&!n.achieved){n.achieved=true;n.memory.push({at:now,event:'Achieved ambition: '+n.ambition});n.memory=n.memory.slice(-6);}}}
 let newCareer=n.experience>=30&&n.education>=40?'Senior':n.experience>=12?'Qualified':'Trainee';if(n.career!==newCareer){n.career=newCareer;n.memory.push({at:now,event:'Career advanced: '+newCareer});n.memory=n.memory.slice(-6);}out.push(n);}}
 const families=s.families||(s.families={});for(const n of out){let f=families[n.family]??={id:n.family,name:n.name.split(' ').at(-1)+' household',members:[],learner:n.family+'-student',schoolProgress:0};if(!f.members.includes(n.id))f.members.push(n.id);}
 if(tick&&s.machines.some(m=>m.type==='school'&&m.progress===2))for(const f of Object.values(families))f.schoolProgress=Math.min(100,f.schoolProgress+2);
 if(tick){for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++){let a=out[i],b=out[j];if(dist(a,b)>2.8)continue;for(const [x,y] of [[a,b],[b,a]]){let bond=x.relationships[y.id];if(!bond&&Object.keys(x.relationships).length>=4)continue;bond=x.relationships[y.id]??={name:y.name,affinity:0,meetings:0};bond.affinity=Math.min(100,bond.affinity+(x.goal==='seeking shelter'?3:2));bond.meetings++;if(bond.meetings===1||bond.affinity===20){x.memory.push({at:now,event:(bond.meetings===1?'Met ':'Became friends with ')+y.name});x.memory=x.memory.slice(-6);}}}}
 return out.map(n=>({...n,status:n.goal,household:families[n.family]}));
}
const online=(p,now)=>now-p.seen<45000;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const valid=(s,x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=1&&z>=1&&x<=s.width-1&&z<=s.height-1;
const blocked=(s,x,z)=>s.machines.some(m=>Math.hypot(x-m.x,z-m.z)<.83);
const position=(s,x,z)=>valid(s,x,z)&&!blocked(s,x,z);
const INDOOR_BOUNDS={x:5,z:7};
function indoorOpen(x,z){return Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=4.5&&Math.abs(z)<=6.5&&!(Math.abs(z)<3.8&&Math.abs(x)>1.8);}
function tickCities(s,now){
 for(const d of s.districts){d.population??=24;d.sheltered??=0;d.food??=12;d.energy??=12;}
 if(!s.nextIncident){s.nextIncident=now+45000;return;}
 if(now<s.nextIncident)return;
 s.nextIncident=now+90000;
 for(const d of s.districts){let homes=s.machines.filter(m=>['residence','habitat'].includes(m.type)&&m.progress===2&&dist(d,m)<10).length;d.population=Math.min(250,Math.max(d.population,24+homes*12));d.food=Math.max(0,d.food-1);d.energy=Math.max(0,d.energy-1);}
 const city=s.districts.filter(d=>d.hub&&s.machines.some(m=>m.id===d.hub&&m.progress===2)&&!s.incidents.some(i=>i.city===d.id))[0];
 if(city&&s.incidents.length<3){const n=++s.incidentSerial,types=['Power instability','Life-support pressure loss','Evacuation alarm'];let target=s.machines.find(m=>m.id===city.hub);s.incidents.push({id:'i'+n,city:city.id,hub:target.id,type:types[(n-1)%3],stage:0,people:Math.min(city.population,4+n%5),created:now});city.sheltered+=Math.min(city.population,4+n%5);append(s,city.name+': '+types[(n-1)%3]+'. Respond at the hub.');}
}
const append=(s,t)=>{s.events.unshift(t);s.events=s.events.slice(0,12);};
const ready=s=>s.machines.every(m=>m.progress===2);
function publicView(s,token,now){let p=Object.hasOwn(s.players,token)?s.players[token]:null;return {version:s.version,robots:s.robots.filter(r=>r.sector===sectorId(p)),assistant:assistantHint(s,p),economy:s.economy,maxPlayers:MAX_PLAYERS,flightPeers:Object.values(s.players).filter(q=>q.flight&&online(q,now)).map(q=>({id:q.id,...q.flight})),sector:sectorId(p),sectors:spaceDirectory(s),spaceDeliveries:s.spaceDeliveries,npcs:npcs(s,now),totalOnline:Object.values(s.players).filter(q=>online(q,now)).length,incidents:s.incidents,civilianRescues:s.civilianRescues,routes:s.routes,deliveries:s.deliveries,roles:ROLES,companies:s.companies,market:s.market,districts:s.districts,width:s.width,height:s.height,credits:s.credits,rescued:s.rescued,round:s.round,crew:s.crew,machines:s.machines,events:s.events,ready:ready(s),players:localPlayers(s,p).filter(p=>online(p,now)&&!p.flight).map(({id,role,x,z,interior,vehicle})=>({id,role,x,z,interior,vehicle})),me:p?{id:p.id,role:p.role,x:p.x,z:p.z,seq:p.seq,wallet:p.wallet,parts:p.parts,company:p.company,resources:p.resources,deliveries:p.deliveries,cargo:p.cargo||null,research:p.research||0,interior:p.interior||null,vehicle:p.vehicle||null,sector:sectorId(p),spaceCargo:p.spaceCargo||null,spaceDeliveries:p.spaceDeliveries||0,flight:p.flight||null,designs:designDefaults(p)}:null};}
export function apply(s,a,now=Date.now(),makeToken=()=>crypto.randomUUID()){
 migrate(s);
 const root=s;s=scoped(root,typeof a?.token==='string'?a.token:'');
 const bad=(message,status=400)=>({status,body:{ok:false,message,...(Object.hasOwn(s.players,a?.token)?{view:publicView(s,a.token,now)}:{})}});
 if(!a||typeof a!=='object'||Array.isArray(a))return bad('Invalid action');
 if(a.type==='join'){
  if(typeof a.token==='string'&&Object.hasOwn(s.players,a.token)){let p=s.players[a.token];if(!online(p,now)&&Object.values(s.players).filter(q=>online(q,now)).length>=MAX_PLAYERS)return bad('Station full. Try again shortly.',409);p.seen=now;tickCities(s,now);tickEconomy(root,now);robotTick(root,now);return {status:200,body:{ok:true,token:a.token,view:publicView(s,a.token,now)}};}
  if(a.token)return bad('Session not found. Start a new engineer.',401);
  if(Object.values(s.players).filter(p=>online(p,now)).length>=MAX_PLAYERS)return bad('Station full. Try again shortly.',409);
  for(const [k,p] of Object.entries(s.players))if(now-p.seen>7*86400000&&!p.company&&!s.robots.some(r=>r.owner===p.id)&&!p.flight&&!p.spaceCargo&&!p.cargo&&![...root.machines,...Object.values(root.sectors).flatMap(r=>r.machines)].some(m=>m.owner===p.id)&&!s.market.some(l=>l.seller===p.id))delete s.players[k];
  if(Object.keys(s.players).length>=128)return bad('Pilot roster is full.',409);
  if(!ROLES.includes(a.role))return bad('Choose an engineering role');
  const token=makeToken(),id='ENG-'+String(++s.serial).padStart(3,'0');
  if(!token||Object.hasOwn(s.players,token))return bad('Session unavailable',503);
  s.players[token]={id,role:a.role,x:2,z:2,seen:now,lastMove:now,lastAction:0,seq:0,wallet:10,parts:0,company:null,resources:{ore:0,energy:0,food:0},deliveries:0,cargo:null,research:0,interior:null,vehicle:null,sector:'asteria',spaceCargo:null,spaceDeliveries:0,flight:null};tickCities(s,now);tickEconomy(root,now);robotTick(root,now);append(s,id+' joined the station.');
  return {status:200,body:{ok:true,token,view:publicView(s,token,now)}};
 }
 const token=typeof a.token==='string'?a.token:'',p=Object.hasOwn(s.players,token)?s.players[token]:null;
 if(!p)return bad('Session not found. Rejoin.',401);
 if(!online(p,now)&&Object.values(s.players).filter(q=>online(q,now)).length>=MAX_PLAYERS)return bad('Station full',409);
 p.seen=now;tickCities(s,now);tickEconomy(root,now);robotTick(root,now);
 if(a.type==='sync')return {status:200,body:{ok:true,view:publicView(s,token,now)}};
 if(a.type==='leave'){p.seen=now-46000;return {status:200,body:{ok:true}}}
 if(!Number.isSafeInteger(a.seq)||a.seq<1)return bad('Invalid action sequence');
 if(a.seq<=p.seq)return {status:200,body:{ok:true,duplicate:true,view:publicView(s,token,now)}};
 if(a.seq!==p.seq+1)return bad('Synchronize before acting',409);
 if(now-p.lastAction<280)return bad('Wait briefly before the next action',429);
 let message='';
 if(p.interior&&!['interiorMove','exitInterior','interiorFix'].includes(a.type))return bad('Exit the interior before doing that.');
 if(p.vehicle&&!['move','dismount'].includes(a.type))return bad('Park or land first.');
 if(p.flight&&!['spaceFly','spaceDock','cabinEnter','cabinMove','cabinExit','cabinInspect'].includes(a.type))return bad('Dock your spacecraft before carrying out surface operations.');
 if(p.flight?.cabin&&!['cabinMove','cabinExit','cabinInspect'].includes(a.type))return bad('Return to the cockpit before piloting or docking.');
 if(a.type==='saveShipDesign'){
  if(!Object.hasOwn(SHIPS,a.class)||!PAINTS.includes(a.paint))return bad('Choose an approved chassis and paint.');
  designDefaults(p).ship={class:a.class,paint:a.paint};message='Spacecraft design saved for next launch.';
 }else if(a.type==='saveFactoryDesign'){
  if(!RESOURCES.includes(a.resource)||!['compact','industrial'].includes(a.layout))return bad('Choose a production module and layout.');
  designDefaults(p).factory={resource:a.resource,layout:a.layout};message='Factory blueprint saved. Build a custom factory to apply it.';
 }else if(a.type==='robotCreate'){
  if(p.parts<1||p.wallet<2||s.robots.length>=40||s.robots.filter(r=>r.owner===p.id).length>=2)return bad('Robot requires 1 part, 2 game credits and a free robot slot.');
  p.parts--;p.wallet-=2;let id='BOT-'+(++s.serial);s.robots.push({id,owner:p.id,sector:sectorId(p),x:p.x,z:p.z,charge:4,program:[],step:0,enabled:false,completed:0,status:'Awaiting program'});message=id+' deployed.';
 }else if(a.type==='robotProgram'||a.type==='robotCharge'){
  let r=s.robots.find(r=>r.id===a.id&&r.owner===p.id&&r.sector===sectorId(p));if(!r)return bad('Choose one of your robots in this sector.');
  if(a.type==='robotCharge'){if(p.resources.energy<1||r.charge>=6)return bad('Requires one energy unit and depleted robot battery.');p.resources.energy--;r.charge=Math.min(6,r.charge+3);r.status='Charged';message='Robot recharged.';}
  else {if(!Array.isArray(a.program)||a.program.length>3||a.program.some(v=>!v||!['survey','repair','patrol'].includes(v.task)||!s.machines.some(m=>m.id===v.target)))return bad('Program up to three valid in-game tasks and targets.');r.program=a.program.map(({task,target})=>({task,target}));r.step=0;r.enabled=r.program.length>0;r.status=r.enabled?'Running program':'Paused';message='Robot program saved.';}
 }else if(a.type==='cabinEnter'){
  if(!p.flight||p.flight.cabin)return bad('Launch a spacecraft before entering its cabin.');
  p.flight.cabin={x:0,z:5.7};p.flight.inspections??={};message='Entered spacecraft. Explore the engine bay, cargo deck and cockpit.';
 }else if(a.type==='cabinMove'){
  let c=p.flight?.cabin;if(!c||!indoorOpen(a.x,a.z))return bad('Choose an open cabin aisle.');
  let d=dist(c,a),allow=Math.min(3,Math.max(.5,(now-p.lastMove)/1000*3+.25));if(d>allow)return bad('Move in shorter steps.');
  for(let i=1;i<=Math.ceil(d/.15);i++){let t=i/Math.ceil(d/.15);if(!indoorOpen(c.x+(a.x-c.x)*t,c.z+(a.z-c.z)*t))return bad('Cabin equipment blocks the aisle.');
  }c.x=a.x;c.z=a.z;p.lastMove=now;
 }else if(a.type==='cabinInspect'){
  let c=p.flight?.cabin,stations={engine:{x:0,z:5.2},cargo:{x:0,z:0},cockpit:{x:0,z:-5.2}},target=stations[a.station];if(!c||!Object.hasOwn(stations,a.station)||dist(c,target)>1.5)return bad('Walk to the selected spacecraft station.');
  p.flight.inspections??={};p.flight.inspections[a.station]=now;message={engine:'Coolant, propulsion and power systems checked.',cargo:'Cargo secured: '+(p.spaceCargo?p.spaceCargo.resource+' manifest verified.':'hold empty.'),cockpit:'Navigation and docking telemetry verified.'}[a.station];
 }else if(a.type==='cabinExit'){
  if(!p.flight?.cabin||dist(p.flight.cabin,{x:0,z:5.7})>1.8)return bad('Return to the entrance before resuming flight.');p.flight.cabin=null;p.flight.at=now;message='Back at flight controls.';
 }else if(a.type==='spaceLaunch'){
  let from=sectorId(p),start=s.universe.find(d=>d.id===from),dest=s.universe.find(d=>d.id===a.to);if(p.flight||!port(s,p)||!start||!dest||!connected(s,from,dest.id))return bad('Approach an online spaceport and select a connected destination.');
  p.flight={from,to:dest.id,x:start.x,z:start.z,at:now,design:{...designDefaults(p).ship}};message='Launched. Pilot toward '+dest.name+' and dock when in range.';
 }else if(a.type==='spaceFly'){
  let f=p.flight;if(!f||!Number.isFinite(a.x)||!Number.isFinite(a.z)||a.x<2||a.x>98||a.z<2||a.z>98)return bad('Stay inside the navigation area.');
  let allow=Math.min(9,Math.max(.5,(now-f.at)/1000*(SHIPS[f.design?.class]?.speed||12)+.5));if(Math.hypot(a.x-f.x,a.z-f.z)>allow)return bad('Flight step too large.');
  f.x=Math.round(a.x*100)/100;f.z=Math.round(a.z*100)/100;f.at=now;
 }else if(a.type==='spaceDock'){
  let f=p.flight,dest=s.universe.find(d=>d.id===a.to);if(!f||!dest||!(dest.id===f.from||connected(s,f.from,dest.id))||dist(f,dest)>3.5)return bad('Approach a connected docking beacon within 3.5 navigation units.');
  const destination=dest.id==='asteria'?root:localSector(root,dest.id),hub=destination?.machines.find(m=>m.type==='transit'&&m.progress===2);if(!hub)return bad('Destination port offline.');
  let site=[[hub.x+1.35,hub.z],[hub.x-1.35,hub.z],[hub.x,hub.z+1.35],[hub.x,hub.z-1.35]].find(([x,z])=>position(destination,x,z));if(!site)return bad('Destination landing pad is obstructed.');
  p.flight=null;p.sector=dest.id;p.x=site[0];p.z=site[1];p.lastMove=now;message=p.id+' docked at '+dest.name+'.';tickCities(s,now);
 }else if(a.type==='foundSector'){
  const name=typeof a.name==='string'?a.name.trim():'',kind=a.kind,from=sectorId(p),fee=kind==='station'?8:12;
  if(!['station','planet'].includes(kind)||!port(s,p)||!p.company||s.credits<fee||p.parts<2||s.universe.length>=12||!name||name.length>26||!/^[a-zA-Z0-9 -]+$/.test(name)||s.universe.some(d=>d.name.toLowerCase()===name.toLowerCase()))return bad('Found a company, reach a port, supply 2 parts and '+fee+' treasury credits; choose a unique name (1–26 characters).');
  let spot=[[20,16],[20,80],[51,80],[89,48],[7,7],[92,93],[7,93]].find(([x,z])=>s.universe.every(d=>Math.hypot(x-d.x,z-d.z)>12));if(!spot)return bad('No open coordinates in the pilot universe.');
  let id='sector'+(++s.serial),station=kind==='station',hub=id+'-port';s.credits-=fee;p.parts-=2;s.universe.push({id,name,kind:station?'player-built orbital station':'new frontier planet',theme:station?'orbital':'desert',export:station?'parts':'ore',x:spot[0],z:spot[1],founder:p.id,company:p.company});s.flights.push([from,id]);
  root.sectors[id]={width:station?24:32,height:station?20:26,machines:[{id:hub,type:'transit',x:4,z:4,progress:2,city:name+' Port'},{id:id+'-power',type:'generator',x:8,z:5,progress:0}],crew:{x:12,z:12},districts:[{id:id+'-city',name,x:4,z:4,hub,population:6,sheltered:0,food:8,energy:5}],routes:[],round:1,incidents:[],nextIncident:0,people:{},npcTick:0};message=p.id+' founded '+name+'. Fly there and build its infrastructure.';
 }else if(a.type==='spaceJump'){
  const dest=s.universe.find(d=>d.id===a.to),from=sectorId(p);if(!dest||!connected(s,from,dest.id)||!port(s,p))return bad('Approach an online spaceport and select a connected destination.');
  const destination=dest.id==='asteria'?root:localSector(root,dest.id);let hub=destination.machines.find(m=>m.type==='transit'&&m.progress===2);if(!hub)return bad('Destination port offline.');
  let site=[[hub.x+1.35,hub.z],[hub.x-1.35,hub.z],[hub.x,hub.z+1.35],[hub.x,hub.z-1.35]].find(([x,z])=>position(destination,x,z));if(!site)return bad('Destination landing pad is obstructed.');
  p.sector=dest.id;p.x=site[0];p.z=site[1];p.lastMove=now;message=p.id+' landed at '+dest.name+'.';tickCities(s,now);
 }else if(a.type==='spaceExport'){
  const here=s.universe.find(d=>d.id===sectorId(p));if(!port(s,p)||p.wallet<2||stock(p,here.export)+2>100||now-(p.lastExport||0)<10000)return bad('Approach a spaceport with 2 credits; export terminal cooldown 10 seconds.');
  p.wallet-=2;adjust(p,here.export,2);p.lastExport=now;message='Purchased two local export units: '+here.export+'.';
 }else if(a.type==='spaceLoad'){
  const from=sectorId(p),dest=s.universe.find(d=>d.id===a.to);if(p.spaceCargo||!dest||!connected(s,from,dest.id)||!port(s,p)||!RESOURCES.includes(a.resource)||stock(p,a.resource)<2)return bad('Load two resource units for a connected sector at an online spaceport.');
  adjust(p,a.resource,-2);p.spaceCargo={from,to:dest.id,resource:a.resource,qty:2};message='Interplanetary freight sealed for '+dest.name+'.';
 }else if(a.type==='spaceDeliver'){
  const cargo=p.spaceCargo,h=port(s,p);if(!cargo||cargo.to!==sectorId(p)||!h)return bad('Land at the booked destination and approach the port.');
  let d=s.districts.find(d=>d.hub===h.id)||s.districts[0];if(d&&['food','energy'].includes(cargo.resource))d[cargo.resource]=Math.min(250,(d[cargo.resource]||0)+cargo.qty);
  p.spaceCargo=null;p.wallet=Math.min(100000,p.wallet+(p.role==='logistics'?6:5));p.spaceDeliveries++;s.spaceDeliveries++;s.credits++;message='Interplanetary delivery accepted: '+cargo.resource+'.';
 }else if(a.type==='enterInterior'){
  const m=s.machines.find(m=>m.id===a.id);if(!m||dist(p,m)>2.35)return bad('Approach the building entrance.');
  p.interior={id:m.id,x:0,z:5.7};message='Entered '+CATALOG[m.type].name+'. Walk to the control console.';
 }else if(a.type==='interiorMove'){
  if(!p.interior||!indoorOpen(a.x,a.z))return bad('Choose an open interior aisle.');
  let q=p.interior,d=dist(q,a),allow=Math.min(3,Math.max(.5,(now-p.lastMove)/1000*3+.25));if(d>allow)return bad('Move in shorter steps.');
  for(let i=1;i<=Math.ceil(d/.15);i++){let t=i/Math.ceil(d/.15);if(!indoorOpen(q.x+(a.x-q.x)*t,q.z+(a.z-q.z)*t))return bad('Equipment blocks the aisle.');}
  q.x=a.x;q.z=a.z;p.lastMove=now;
 }else if(a.type==='exitInterior'){
  if(!p.interior||dist(p.interior,{x:0,z:5.7})>1.8)return bad('Return to the entrance to exit.');p.interior=null;message='Returned outside.';
 }else if(a.type==='interiorFix'){
  if(!p.interior||dist(p.interior,{x:0,z:-5.2})>1.8)return bad('Walk to the control console.');
  let m=s.machines.find(m=>m.id===p.interior.id);if(!m)return bad('Building unavailable.');
  let incident=s.incidents.find(i=>i.hub===m.id);
  if(incident){incident.stage++;if(incident.stage===2){let city=s.districts.find(d=>d.id===incident.city);city.sheltered=Math.max(0,city.sheltered-incident.people);s.civilianRescues+=incident.people;s.incidents=s.incidents.filter(i=>i!==incident);p.wallet=Math.min(100000,p.wallet+3);s.credits+=2;message='Emergency resolved. '+incident.people+' civilians secured.';}else message='Emergency isolated. Verify and restore the console.';}
  else if(m.progress<2){m.progress++;if(m.progress===2){s.credits+=2;p.wallet=Math.min(100000,p.wallet+1);}message='Interior system '+(m.progress===2?'restored.':'isolated.');}else return bad('Console reads nominal; no fault to repair.');
 }else if(a.type==='mount'){
  if(!['rover','spacecraft'].includes(a.vehicle)||!s.machines.some(m=>m.type==='transit'&&m.progress===2&&dist(p,m)<=2.35))return bad('Board a rover or spacecraft at an online transit hub.');
  p.vehicle=a.vehicle;p.lastMove=now;message='Boarded '+a.vehicle+'. Tap destination to pilot.';
 }else if(a.type==='dismount'){
  if(!p.vehicle||!position(s,p.x,p.z))return bad('Land on clear ground before exiting.');
  p.vehicle=null;message='Vehicle secured.';
 }else if(a.type==='move'){
  const canMove=p.vehicle==='spacecraft'?(s,x,z)=>valid(s,x,z):position;
  if(!canMove(s,a.x,a.z))return bad('Select an open floor position');
  const travel=dist(p,a),allow=Math.min(p.vehicle?8:4,Math.max(.4,(now-p.lastMove)/1000*(p.vehicle==='spacecraft'?10:p.vehicle==='rover'?6:3)+0.25));
  if(travel>allow)return bad('Move in shorter steps');
  for(let i=1;i<=Math.ceil(travel/.2);i++){let t=i/Math.ceil(travel/.2);if(!canMove(s,p.x+(a.x-p.x)*t,p.z+(a.z-p.z)*t))return bad('Machine blocks that route');}
  p.x=Math.round(a.x*100)/100;p.z=Math.round(a.z*100)/100;p.lastMove=now;
 }else if(a.type==='repair'){
  const m=s.machines.find(m=>m.id===a.id);if(!m||m.progress===2)return bad('Machine is already online');
  if(dist(p,m)>2.35)return bad('Move closer to the machine');
  // Two physical contributions; separate engineers may perform consecutive stages.
  m.progress++;m.lastEngineer=p.id;message=p.id+(m.progress===2?' restored ':' isolated ')+CATALOG[m.type].name+'.';if(m.progress===2){s.credits+=2;p.wallet=Math.min(100000,p.wallet+(p.role==='systems'?2:1));}
 }else if(a.type==='build'){
  if(!Object.hasOwn(CATALOG,a.machine)||s.machines.length>=MAX_MACHINES)return bad('Blueprint unavailable or station at capacity');
  const c=CATALOG[a.machine],x=a.x,z=a.z;if(!Number.isInteger(x)||!Number.isInteger(z)||!valid(s,x,z)||dist(p,{x,z})>2.7||dist(s.crew,{x,z})<1.6||s.machines.some(m=>dist(m,{x,z})<2)||localPlayers(s,p).some(q=>online(q,now)&&dist(q,{x,z})<1.15))return bad('Choose a clear nearby construction tile');
  if(c.private){
   if(!p.company)return bad('Found a company before building private property.');
   if(p.wallet<c.cost)return bad('Not enough personal credits.');
   if(a.machine==='office'&&s.machines.some(m=>m.type==='office'&&m.owner===p.id))return bad('Your company already has a headquarters.');
   p.wallet-=c.cost;
  }else{
   if(s.credits<c.cost)return bad('Not enough shared credits');
   if(a.machine==='cityhall'&&!s.machines.some(m=>m.type==='residence'))return bad('Build a residential tower before a city hall.');
   if(a.machine==='cityhall'&&s.machines.some(m=>m.type==='cityhall'&&dist(m,{x,z})<8))return bad('Choose a different district for the city hall.');
   s.credits-=c.cost;if(p.role==='builder')p.wallet=Math.min(100000,p.wallet+1);
  }
  let m={id:'m'+(++s.serial),type:a.machine,x,z,progress:2,lastEngineer:p.id,...(c.private?{owner:p.id,company:p.company}: {})};if(a.machine==='factory')m.design={...designDefaults(p).factory};s.machines.push(m);
  if(a.machine==='transit'){let city=s.districts.filter(d=>!d.hub&&dist(d,m)<8).sort((a,b)=>dist(a,m)-dist(b,m))[0];if(city){city.hub=m.id;m.city=city.name;}}
  if(a.machine==='cityhall'){const district={id:'d'+s.serial,name:'Asteria District '+(s.districts.length+1),x,z};s.districts.push(district);message=p.id+' founded '+district.name+'.';}else message=p.id+' built '+c.name+'.';
 }else if(a.type==='rescue'){
  if(!ready(s)||dist(p,s.crew)>2.35)return bad('Restore all failed systems and approach the crew beacon.');
  s.rescued++;s.round++;s.credits+=5;p.wallet=Math.min(100000,p.wallet+(p.role==='rescue'?4:3));message=p.id+' secured crew '+s.rescued+'. A new distress call is incoming.';
  // A new rescue objective, not a reset of player-built infrastructure.
  let critical=s.machines.filter(m=>['generator','habitat','relay','hospital','transit'].includes(m.type));let target=critical[(s.round-2)%critical.length]||s.machines[0];target.progress=0;let spot={x:s.width-3,z:s.round%2?3:s.height-3};if(blocked(s,spot.x,spot.z)){for(let x=s.width-2;x>=1;x--){if(!blocked(s,x,spot.z)){spot.x=x;break;}}}s.crew=spot;
 }else if(a.type==='expand'){
  const south=a.direction==='south';if(s.machines.length<4||s.credits<8||(south?p.z<s.height-4||s.height>=MAX_HEIGHT:p.x<s.width-4||s.width>=MAX_WIDTH))return bad('Build four machines, earn 8 credits and reach the selected frontier.');
  s.credits-=8;if(south)s.height+=4;else s.width+=4;message=p.id+' opened a new '+(south?'southern':'eastern')+' construction sector.';
 }else if(a.type==='company'){
  if(p.company)return bad('You already own a company.');
  if(p.wallet<2||s.companies.length>=64)return bad('You need 2 personal credits and an available company slot.');
  p.wallet-=2;const company={id:'c'+(++s.serial),name:p.id+' Works',owner:p.id};s.companies.push(companyAccount(company));p.company=company.id;message=p.id+' founded '+company.name+'.';
 }else if(a.type==='companyMode'||a.type==='companyFund'||a.type==='companyWithdraw'){
  let c=s.companies.find(q=>q.id===p.company&&q.owner===p.id);if(!c)return bad('Found your own company first.');companyAccount(c);
  if(a.type==='companyMode'){if(typeof a.enabled!=='boolean')return bad('Choose enable or pause.');c.auto=a.enabled;message='Autonomous company '+(c.auto?'enabled.':'paused; existing shipments will finish.');}
  else {let n=a.amount;if(!Number.isInteger(n)||n<1||n>20)return bad('Transfer 1–20 game credits.');if(a.type==='companyFund'){if(p.wallet<n||c.balance+n>100000)return bad('Insufficient credits.');p.wallet-=n;c.balance+=n;}else {if(c.balance<n||p.wallet+n>100000)return bad('Insufficient company balance.');c.balance-=n;p.wallet+=n;}message='Company transfer completed.';}companyLog(c,now,message);
 }else if(a.type==='produce'){
  const m=s.machines.find(m=>m.id===a.id&&m.type==='workshop');if(!m||m.owner!==p.id||m.progress!==2||dist(p,m)>2.35)return bad('Approach your own operational workshop.');
  if(p.parts>=100||now-(m.lastProduction||0)<10000)return bad('Workshop is cooling down or inventory is full.');
  if(p.wallet<1)return bad('Production requires 1 personal credit.');
  p.wallet--;p.parts=Math.min(100,p.parts+2);m.lastProduction=now;message=p.id+' manufactured two machine parts.';
 }else if(a.type==='resource'){
  const m=s.machines.find(m=>m.id===a.id&&['mine','solar','greenhouse','refinery','factory'].includes(m.type));
  if(!m||m.owner!==p.id||m.progress!==2||dist(p,m)>2.35)return bad('Approach your own operational production facility.');
  if(now-(m.lastProduction||0)<10000)return bad('Facility is cooling down.');
  let spec=production(m),resource=spec.resource,qty=m.type==='factory'?spec.qty:p.role==='industrial'?3:2;
  if(stock(p,resource)+qty>100)return bad('Resource storage full.');
  if(m.type==='refinery'){if(p.resources.ore<2||p.resources.energy<1)return bad('Refining requires 2 ore and 1 energy.');p.resources.ore-=2;p.resources.energy--;}
  else {if(p.wallet<spec.cost)return bad('Not enough personal credits for production.');p.wallet-=spec.cost;}
  adjust(p,resource,qty);m.lastProduction=now;message=p.id+' produced '+qty+' '+resource+'.';
 }else if(a.type==='specialize'){
  if(!ROLES.includes(a.role)||!s.machines.some(m=>m.type==='transit'&&m.progress===2&&dist(p,m)<=2.35))return bad('Choose a profession at an online transit hub.');
  p.role=a.role;message=p.id+' specialized as '+a.role+'.';
 }else if(a.type==='connect'){
  const from=s.machines.find(m=>m.id===a.from&&m.type==='transit'&&m.progress===2),to=s.machines.find(m=>m.id===a.to&&m.type==='transit'&&m.progress===2);
  if(!from||!to||from===to||dist(p,from)>2.35||s.credits<3||s.routes.length>=32||s.routes.some(r=>(r.a===from.id&&r.b===to.id)||(r.b===from.id&&r.a===to.id)))return bad('Select two distinct online transit hubs, approach the origin, and have 3 treasury credits.');
  s.credits-=3;s.routes.push({id:'r'+(++s.serial),a:from.id,b:to.id});message=p.id+' commissioned a transit connection.';
 }else if(a.type==='travel'){
  const from=s.machines.find(m=>m.id===a.from&&m.type==='transit'&&m.progress===2),to=s.machines.find(m=>m.id===a.to&&m.type==='transit'&&m.progress===2);
  if(!from||!to||from===to||dist(p,from)>2.35||!s.routes.some(r=>(r.a===from.id&&r.b===to.id)||(r.b===from.id&&r.a===to.id)))return bad('Approach an online transit hub connected to your destination.');
  let site=[[to.x+1.35,to.z],[to.x-1.35,to.z],[to.x,to.z+1.35],[to.x,to.z-1.35]].find(([x,z])=>position(s,x,z));if(!site)return bad('Destination platform is obstructed.');
  p.x=site[0];p.z=site[1];p.lastMove=now;message=p.id+' arrived at '+(to.city||'Transit hub')+'.';
 }else if(a.type==='dispatch'){
  const from=s.machines.find(m=>m.id===a.from&&m.type==='transit'&&m.progress===2),to=s.machines.find(m=>m.id===a.to&&m.type==='transit'&&m.progress===2);
  if(p.cargo||!from||!to||dist(p,from)>2.35||!['ore','energy','food'].includes(a.resource)||stock(p,a.resource)<2||!s.routes.some(r=>(r.a===from.id&&r.b===to.id)||(r.b===from.id&&r.a===to.id)))return bad('Load two resource units at a connected origin hub; finish current cargo first.');
  adjust(p,a.resource,-2);p.cargo={resource:a.resource,qty:2,from:from.id,to:to.id};message=p.id+' loaded freight for '+(to.city||'Transit hub')+'.';
 }else if(a.type==='delivery'){
  const hub=s.machines.find(m=>m.id===a.id&&m.type==='transit'&&m.progress===2),cargo=p.cargo;
  if(!hub||!cargo||cargo.to!==hub.id||dist(p,hub)>2.35)return bad('Take the booked cargo to its destination hub.');
  let city=s.districts.find(d=>d.hub===hub.id);if(city&&['food','energy'].includes(cargo.resource))city[cargo.resource]=Math.min(250,(city[cargo.resource]||0)+cargo.qty);p.cargo=null;p.wallet=Math.min(100000,p.wallet+(p.role==='logistics'?4:3));s.credits+=1;p.deliveries++;s.deliveries++;message=p.id+' delivered '+cargo.resource+' to '+(hub.city||'the city')+'.';
 }else if(a.type==='research'){
  const lab=s.machines.find(m=>m.id===a.id&&m.type==='lab'&&m.progress===2);
  if(!lab||dist(p,lab)>2.35||now-(p.lastResearch||0)<15000)return bad('Approach an online research lab; experiment cooldown 15 seconds.');
  p.research=Math.min(10000,(p.research||0)+(p.role==='researcher'?2:1));p.lastResearch=now;p.wallet=Math.min(100000,p.wallet+1);message=p.id+' completed a research experiment.';
 }else if(a.type==='list'){
  const resource=a.resource||'parts';if(!RESOURCES.includes(resource)||!Number.isInteger(a.qty)||a.qty<1||a.qty>10||!Number.isInteger(a.price)||a.price<1||a.price>10||stock(p,resource)<a.qty||s.market.length>=40||s.market.filter(l=>l.seller===p.id).length>=4)return bad('List 1–10 available parts at 1–10 credits each (max 4 offers).');
  adjust(p,resource,-a.qty);s.market.push({id:'l'+(++s.tradeSerial),seller:p.id,company:p.company,resource,qty:a.qty,price:a.price});message=p.id+' listed '+a.qty+' '+resource+'.';
 }else if(a.type==='buy'){
  const i=s.market.findIndex(l=>l.id===a.id),l=s.market[i];if(!l||l.seller===p.id)return bad('Offer unavailable or owned by you.');
  const seller=Object.values(s.players).find(q=>q.id===l.seller),total=l.price*l.qty;
  if(!seller||p.wallet<total||stock(p,l.resource||'parts')+l.qty>100||seller.wallet+total>100000)return bad('Trade cannot be completed with current balance or inventory.');
  p.wallet-=total;seller.wallet+=total;adjust(p,l.resource||'parts',l.qty);s.market.splice(i,1);message=p.id+' bought '+l.qty+' '+(l.resource||'parts')+' from '+seller.id+'.';
 }else if(a.type==='cancel'){
  const i=s.market.findIndex(l=>l.id===a.id&&l.seller===p.id),l=s.market[i];if(!l||stock(p,l.resource||'parts')+l.qty>100)return bad('Offer not yours or inventory full.');
  adjust(p,l.resource||'parts',l.qty);s.market.splice(i,1);message=p.id+' cancelled a resource offer.';
 }else if(a.type==='supply'){
  const m=s.machines.find(m=>m.id===a.id&&m.progress<2);if(!m||dist(p,m)>2.35||p.parts<1)return bad('Bring a part to a failed machine.');
  p.parts--;m.progress++;m.lastEngineer=p.id;if(m.progress===2){s.credits+=2;p.wallet=Math.min(100000,p.wallet+1);}message=p.id+' installed a replacement part.';

 }else return bad('Unknown operation');
 p.seq=a.seq;p.lastAction=now;if(message)append(s,message);
 return {status:200,body:{ok:true,message,view:publicView(s,token,now)}};
}
