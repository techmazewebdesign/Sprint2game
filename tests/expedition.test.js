const test=require('node:test'),assert=require('node:assert/strict'),A=require('../data/adventure');
test('all worlds have distinct optional expeditions reachable when systems restored',()=>{
 let total=0;for(let m of A.missions){assert(m.expeditions.length>=2);let s=A.create(m);s.done=m.tasks.map(t=>t.id);for(let e of m.expeditions){total++;let q=A.at(e.at);assert.equal(A.grid(m,s)[q.y][q.x],'floor');assert(A.path(A.grid(m,s),s.pos,q,true).length>0,m.id+' '+e.name);assert(!m.tasks.some(t=>t.at.join(',')===e.at.join(',')));}}assert.equal(total,23);
});
test('salvage and auxiliary aid require close proximity, cannot double claim, and credit only on extraction',()=>{
 let m=A.missions[0],run=A.newRun(),s=A.create(m,run),e=m.expeditions[0];s.pos={x:-10,y:-10};assert.equal(A.expedition(m,s,e.id),false);s.pos=A.at(e.at);assert(A.expedition(m,s,e.id));assert.equal(A.expedition(m,s,e.id),false);assert.equal(run.credits,0);assert.equal(A.rewardRun(run,s),0);let aid=m.expeditions.find(e=>e.kind==='aid');s.pos=A.at(aid.at);s.energy=65;assert(A.expedition(m,s,aid.id));assert.equal(s.energy,77);s.completed=true;assert.equal(A.rewardRun(run,s),5);assert.equal(A.rewardRun(run,s),0);assert.equal(run.credits,5);
});
test('upgrade spending, tier limits, campaign reset and new mission carryover',()=>{
 let r=A.newRun();assert(!A.upgrade(r,'driver'));r.credits=12;assert(A.upgrade(r,'driver'));assert(A.upgrade(r,'driver'));assert(!A.upgrade(r,'driver'));assert(A.upgrade(r,'armor'));assert(A.upgrade(r,'lamp'));assert.equal(r.credits,1);let s=A.create(A.missions[0],r);assert.deepEqual(s.upgrades,{driver:2,armor:1,lamp:1});A.damage(s,20,'Hazard tile');assert.equal(s.energy,84);assert.equal(A.newRun().credits,0);assert.deepEqual(A.newRun().upgrades,{driver:0,armor:0,lamp:0});
});
test('precision driver speeds field work without bypassing proximity',()=>{
 let m=A.missions[0],r=A.newRun();r.upgrades.driver=2;let s=A.create(m,r),t=m.tasks.find(t=>t.field?.kind==='route');s.done=t.requires.slice();let n=t.field.nodes[0];s.pos=A.at(n.at);assert(A.fieldAction(m,s,t,'start'));A.tick(m,s,n.seconds/1.6+.01);assert.equal(A.fieldState(t,s).index,1);
});
