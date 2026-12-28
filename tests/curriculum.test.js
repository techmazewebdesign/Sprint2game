'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../data/missions.js'),S=require('../engine/sim.js');
test('5 numbered levels and practice, no locked placeholders',()=>{assert.equal(M.list.length,6);assert.equal(M.locked.length,0);assert.deepEqual(M.list.slice(1).map(m=>m.number),['Level 1','Level 2','Level 3','Level 4','Level 5']);});
for(const base of M.list) for(let i=0;i<M.questionList(base).length;i++) test(base.id+' question '+(i+1)+' completes by root repair',()=>{
 const m=M.withQuestion(base,i);let s=S.createGame(m,'curriculum-check','junior'),n=0;
 const act=a=>{const out=S.applyAction(m,s,{...a,actionId:'curriculum-'+(++n)});assert.equal(out.result.ok,true,JSON.stringify(out.result));s=out.state;return out.result;};
 assert.equal(S.view(m,s).answer.bad,true);
 for(const f of m.faults){act({type:'tool',faultId:f.id,toolId:'trace'});act({type:'repair',faultId:f.id,repairId:f.repairs.find(x=>x.kind==='fix').id});act({type:'review',faultId:f.id,option:f.review.correct});}
 assert.equal(S.view(m,s).answer.bad,false);assert.equal(S.view(m,s).answer.text,m.explanations[m.request.topic]);
 assert.equal(act({type:'rerun'}).pass,true);assert.equal(act({type:'evaluate'}).pass,true);assert.equal(act({type:'deploy'}).code,'deployed');assert.equal(s.stars,3);
});
