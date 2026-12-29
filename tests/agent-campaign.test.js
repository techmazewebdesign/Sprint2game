const test=require('node:test'),assert=require('node:assert/strict'),A=require('../data/adventure');
test('three chapters preserve original mission IDs and append three autonomous-agent rescues',()=>{
 assert.deepEqual(A.missions.slice(0,10).map(m=>m.id),['coach','bistro','archive','machine','bridge','clinic','station','satellite','hadal','wind']);
 assert.deepEqual(A.missions.slice(10).map(m=>m.id),['react','graph','collective']);assert.deepEqual([...new Set(A.missions.map(m=>m.chapter))],[1,2,3]);
});
test('parallel independent worker checks both required before memory, verification and extraction',()=>{
 let m=A.missions.find(m=>m.id==='collective'),s=A.create(m),q=m.tasks.find(t=>t.id==='quality'),l=m.tasks.find(t=>t.id==='latency'),mem=m.tasks.find(t=>t.id==='memory');
 s.done=['coordinator'];assert(A.unlocked(q,s));assert(A.unlocked(l,s));assert(!A.unlocked(mem,s));s.done.push('quality');assert(!A.unlocked(mem,s));s.done.push('latency');assert(A.unlocked(mem,s));assert(!A.finish(m,s));
});
test('consequential actions require approval and validated results; incorrect tool decisions fail',()=>{
 const m=A.missions.find(m=>m.id==='graph'),s=A.create(m),a=m.tasks.find(t=>t.id==='approval'),v=m.tasks.find(t=>t.id==='verify');s.done=['state','contract','edge'];s.pos=A.at(a.at);assert(!A.unlocked(v,s));assert(!A.finishTask(m,s,a,1));assert(A.finishTask(m,s,a,a.puzzle.target));assert(A.unlocked(v,s));
});
