const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../data/missions.js'),Nav=require('../client/nav.js');
test('each world has a unique environment, route and position for its concept exhibits',()=>{
 const profiles=M.list.map(m=>M.worldProfile(m));
 assert.equal(new Set(profiles.map(w=>w.kind)).size,6);
 assert.equal(new Set(M.list.map(m=>JSON.stringify(m.layout.points))).size,6);
 for(const q of M.bank()){
  const m=M.withQuestion(M.byId(q.missionId),q.index),e=M.exhibit(m),c=M.checkpoint(m);
  assert.equal(e.title,q.question);assert.equal(e.answer,q.answer);assert.equal(e.stationName,m.stations[e.station]);
  assert.ok(Nav.build(m.layout).stations[e.station]);assert.equal(e.steps.length,3);assert.ok(c.choices.length>=3);assert.ok(c.expected.every(i=>i>=0&&i<c.choices.length));
  assert.equal(c.answer,q.answer);
  if(c.type==='order')assert.deepEqual(c.expected,[0,1,2]);
  if(c.type==='route')assert.equal(c.choices[0],e.stationName);
 }
});
test('all main concepts receive different exhibits and question challenges are preserved in custom mode',()=>{
 let shapes=new Set();for(const q of M.bank()){let m=M.withQuestion(M.byId(q.missionId),q.index);shapes.add(M.exhibit(m).shape);}
 assert.ok(shapes.size>=12);
 const types=new Set(M.bank().map(q=>M.checkpoint(M.withQuestion(M.byId(q.missionId),q.index)).type));
 assert.ok(types.size>=6);
 for(const base of M.list){let m=M.customMission(base,'My own question','My own answer');assert.equal(M.exhibit(m).title,'My own question');assert.equal(M.checkpoint(m).answer,'My own answer');assert.equal(M.checkpoint(m).choices[0],'My own answer');}
});
