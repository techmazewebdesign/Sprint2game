const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../data/missions');
const S=require('../engine/sim');
test('all 90 question IDs are unique, have an authored answer, and are playable',()=>{
 const bank=M.bank(); assert.equal(bank.length,90); assert.equal(new Set(bank.map(q=>q.id)).size,90);
 for(const q of bank){assert.ok(q.answer && q.question);const m=M.withQuestion(M.byId(q.missionId),q.index);assert.equal(m.requestText,q.question);assert.equal(m.explanations[m.request.topic],q.answer);assert.deepEqual(S.validateMission(m),[]);assert.ok(m.rerunRequest.topic!==m.request.topic);assert.ok(m.evalCases.every(c=>c.request.topic!==m.request.topic));}
});
test('custom question is local, independent, and uses the reference answer without mutating the bank',()=>{
 const base=M.byId('rag-restore-source'), q=M.customMission(base,'What is my concept?','My reference answer.');
 assert.equal(q.requestText,'What is my concept?');assert.equal(q.explanations[q.request.topic],'My reference answer.');assert.equal(M.bank().length,90);assert.equal(base.explanations['personal-custom'],undefined);
 assert.deepEqual(S.validateMission(q),[]);assert.throws(()=>M.customMission(base,'','answer'));
});
