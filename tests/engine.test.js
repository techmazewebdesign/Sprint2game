'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../engine/sim.js');
const Missions = require('../data/missions.js');
const M = Missions.byId('rag-restore-source');
let n = 0;
const A = (o) => Object.assign({ actionId: 'test-' + (++n) }, o);
function play(state, list) { let last; list.forEach((a) => { const o = Sim.applyAction(M, state, A(a)); state = o.state; last = o.result; }); return { state, last }; }
const fixLeak = [{ type: 'tool', faultId: 'cut-chunk', toolId: 'trace' }, { type: 'repair', faultId: 'cut-chunk', repairId: 'boundary' }];
const fixLeft = [{ type: 'tool', faultId: 'old-draft', toolId: 'inspect' }, { type: 'repair', faultId: 'old-draft', repairId: 'delete' }];
const gateFlow = (s) => Sim.view(M, s).segments.slice(-1)[0].flow;

test('all missions pass validation; a broken mission is rejected', () => {
  Missions.list.forEach((m) => assert.deepStrictEqual(Sim.validateMission(m), []));
  const bad = JSON.parse(JSON.stringify(M)); bad.faults[0].repairs = bad.faults[0].repairs.filter((r) => r.kind !== 'fix');
  assert.ok(Sim.validateMission(bad).length > 0);
  assert.throws(() => Sim.createGame(bad, 's'));
});

test('level 2 output: half an answer before the fix, complete after, and complete on the rerun', () => {
  let s = Sim.createGame(M, 'seed');
  assert.strictEqual(Sim.view(M, s).answer.bad, true);
  assert.match(Sim.view(M, s).answer.text, /^Half an answer about chunk overlap/);
  s = play(s, fixLeak).state;
  assert.strictEqual(Sim.view(M, s).answer.bad, false);
  s = play(s, fixLeft).state;
  const r = play(s, [{ type: 'rerun' }]);
  assert.strictEqual(r.last.pass, true);
  assert.strictEqual(r.last.rows[0].got, 'complete answer');
});

test('flow weakens after each open fault and recovers after the repair', () => {
  let s = Sim.createGame(M, 'seed');
  const f0 = Sim.view(M, s).segments.map((x) => x.flow);
  assert.strictEqual(f0[1], 100); assert.ok(f0[2] < 100); assert.ok(f0[4] < f0[2]);
  s = play(s, fixLeak).state;
  const f1 = Sim.view(M, s).segments.map((x) => x.flow);
  assert.strictEqual(f1[3], 100); assert.ok(f1[4] < 100);
  s = play(s, fixLeft).state;
  assert.strictEqual(gateFlow(s), 100);
});

test('a tool must be chosen before repairing', () => {
  const s = Sim.createGame(M, 'seed');
  const o = Sim.applyAction(M, s, A({ type: 'repair', faultId: 'cut-chunk', repairId: 'boundary' }));
  assert.strictEqual(o.result.code, 'tool_first');
  assert.strictEqual(o.state.faults['cut-chunk'].status, 'open');
});

test('a wrong tool gives no useful evidence and costs pressure', () => {
  const s = Sim.createGame(M, 'seed');
  const o = Sim.applyAction(M, s, A({ type: 'tool', faultId: 'cut-chunk', toolId: 'source' }));
  assert.strictEqual(o.result.useful, false);
  assert.strictEqual(o.state.pressure, 100 - Sim.LIMITS.wrongTool);
});

test('a wrong repair leaves a clue and allows a retry', () => {
  let s = Sim.createGame(M, 'seed');
  const r = play(s, [{ type: 'tool', faultId: 'cut-chunk', toolId: 'logs' }, { type: 'repair', faultId: 'cut-chunk', repairId: 'topk' }]);
  assert.strictEqual(r.last.code, 'wrong_repair');
  assert.strictEqual(Sim.view(M, r.state).faults[0].clues.length, 1);
  const again = play(r.state, [{ type: 'repair', faultId: 'cut-chunk', repairId: 'boundary' }]);
  assert.strictEqual(again.state.faults['cut-chunk'].status, 'fixed');
});

test('a quick patch opens the flow but fails the rerun; the proper repair does not', () => {
  let s = play(Sim.createGame(M, 'seed'), fixLeft).state;
  s = play(s, [{ type: 'tool', faultId: 'cut-chunk', toolId: 'trace' }, { type: 'repair', faultId: 'cut-chunk', repairId: 'canned' }]).state;
  assert.strictEqual(Sim.view(M, s).answer.bad, false);
  assert.strictEqual(gateFlow(s), 100);
  const r = play(s, [{ type: 'rerun' }]);
  assert.strictEqual(r.last.pass, false);
  assert.strictEqual(r.last.rows[0].got, 'saved answer, wrong topic');
  assert.strictEqual(r.state.faults['cut-chunk'].status, 'open');
  const ok = play(r.state, [{ type: 'repair', faultId: 'cut-chunk', repairId: 'boundary' }, { type: 'rerun' }]);
  assert.strictEqual(ok.last.pass, true);
});

test('letting the leftover through gives a wrong answer downstream; removing it does not', () => {
  let s = play(Sim.createGame(M, 'seed'), fixLeak).state;
  const through = play(s, [{ type: 'tool', faultId: 'old-draft', toolId: 'trace' }, { type: 'repair', faultId: 'old-draft', repairId: 'through' }]);
  const v = Sim.view(M, through.state);
  assert.match(v.answer.text, /old draft/); assert.strictEqual(v.answer.bad, true);
  const removed = play(s, fixLeft);
  assert.strictEqual(Sim.view(M, removed.state).answer.bad, false);
});

test('the deploy gate stays locked until every checklist item passes', () => {
  let s = Sim.createGame(M, 'seed');
  assert.strictEqual(play(s, [{ type: 'deploy' }]).last.code, 'gate_locked');
  s = play(s, fixLeft.concat(fixLeak)).state;
  assert.strictEqual(play(s, [{ type: 'deploy' }]).last.code, 'gate_locked');
  s = play(s, [{ type: 'rerun' }]).state;
  assert.strictEqual(play(s, [{ type: 'deploy' }]).last.code, 'gate_locked');
  const d = play(s, [{ type: 'evaluate' }, { type: 'deploy' }]);
  assert.strictEqual(d.last.code, 'deployed');
  assert.strictEqual(d.state.status, 'deployed');
});

test('stars are one team result: 3 for a clean run, fewer after a shortcut', () => {
  const clean = play(Sim.createGame(M, 'seed'), fixLeft.concat(fixLeak, [{ type: 'rerun' }, { type: 'evaluate' }, { type: 'deploy' }]));
  assert.strictEqual(clean.state.stars, 3);
  const v = Sim.view(M, clean.state);
  assert.strictEqual(typeof v.stars, 'number');
  assert.ok(!('ranking' in v) && !('players' in v));
  let s = play(Sim.createGame(M, 'seed'), fixLeft.concat([{ type: 'tool', faultId: 'cut-chunk', toolId: 'trace' }, { type: 'repair', faultId: 'cut-chunk', repairId: 'canned' }, { type: 'rerun' }, { type: 'repair', faultId: 'cut-chunk', repairId: 'boundary' }, { type: 'rerun' }, { type: 'evaluate' }, { type: 'deploy' }]));
  assert.strictEqual(s.state.stars, 1);
});

test('the same seed gives the same game; replay from the log gives the same state', () => {
  const acts = fixLeak.concat([{ type: 'rerun' }]).map((a, i) => Object.assign({ actionId: 'fixed-' + i }, a));
  let a = Sim.createGame(M, 'abc'), b = Sim.createGame(M, 'abc');
  acts.forEach((x) => { a = Sim.applyAction(M, a, x).state; b = Sim.applyAction(M, b, x).state; });
  assert.deepStrictEqual(a, b);
  assert.deepStrictEqual(Sim.view(M, a), Sim.view(M, b));
  const re = Sim.replay(M, 'abc', a.log.map((l) => l.action));
  assert.deepStrictEqual(re, a);
});

test('an action sent twice is applied once', () => {
  let s = Sim.createGame(M, 'seed');
  const act = { actionId: 'dup-000001', type: 'tool', faultId: 'cut-chunk', toolId: 'source' };
  const one = Sim.applyAction(M, s, act), two = Sim.applyAction(M, one.state, act);
  assert.strictEqual(two.result.duplicate, true);
  assert.strictEqual(two.state, one.state);
  assert.strictEqual(two.state.pressure, 100 - Sim.LIMITS.wrongTool);
});

test('an invalid action is rejected and changes nothing', () => {
  const s = Sim.createGame(M, 'seed');
  [null, {}, { actionId: 'x', type: 'tool' }, { actionId: 'valid-1234', type: 'hack' }, { actionId: 'valid-1234', type: 'deploy', extra: 1 }, { actionId: 'valid-1234', type: 'tool', faultId: 'nope', toolId: 'trace' }].forEach((a) => {
    const o = Sim.applyAction(M, s, a);
    assert.strictEqual(o.result.code, 'invalid');
    assert.strictEqual(o.state, s);
  });
});

test('pressure running out pauses the level and continuing restores it; nothing is lost', () => {
  let s = Sim.createGame(M, 'seed'); s.pressure = 5;
  const o = Sim.applyAction(M, s, A({ type: 'tool', faultId: 'cut-chunk', toolId: 'source' }));
  assert.strictEqual(o.state.status, 'paused'); assert.ok(o.state.pauseHint);
  assert.strictEqual(Sim.applyAction(M, o.state, A({ type: 'rerun' })).result.code, 'paused');
  const c = Sim.applyAction(M, o.state, A({ type: 'continue' }));
  assert.strictEqual(c.state.status, 'playing'); assert.strictEqual(c.state.pressure, Sim.LIMITS.resumePressure);
});

test('keywords met in play are collected in the notebook view', () => {
  const s = play(Sim.createGame(M, 'seed'), fixLeak.concat([{ type: 'review', faultId: 'cut-chunk', option: 1 }])).state;
  const got = Sim.view(M, s).keywords.filter((k) => k.collected).map((k) => k.id);
  assert.ok(got.includes('fixed-size-chunking') && got.includes('recursive-chunking') && got.includes('chunk-overlap'));
  assert.ok(!got.includes('grounding'));
});

test('the view never reveals which repair is the right one', () => {
  const s = play(Sim.createGame(M, 'seed'), [{ type: 'tool', faultId: 'cut-chunk', toolId: 'trace' }]).state;
  const text = JSON.stringify(Sim.view(M, s).faults[0].repairs);
  assert.ok(!/kind|fix|patch|wrong/.test(text.replace(/"label":"[^"]*"/g, '')));
});

test('the practice pipe can be completed', () => {
  const P = Missions.byId('practice-pipe');
  let s = Sim.createGame(P, 'p');
  [{ type: 'tool', faultId: 'p-left', toolId: 'inspect' }, { type: 'repair', faultId: 'p-left', repairId: 'remove' }, { type: 'tool', faultId: 'p-leak', toolId: 'trace' }, { type: 'repair', faultId: 'p-leak', repairId: 'whole' }, { type: 'rerun' }, { type: 'evaluate' }, { type: 'deploy' }]
    .forEach((a) => { s = Sim.applyAction(P, s, A(a)).state; });
  assert.strictEqual(s.status, 'deployed');
});

test('action ids that match built-in object keys are refused or handled as new, never as repeats', () => {
  const s = Sim.createGame(M, 'seed');
  ['__proto__', '__defineGetter__'].forEach((id) => {
    const o = Sim.applyAction(M, s, { actionId: id, type: 'rerun' });
    assert.strictEqual(o.result.code, 'invalid'); assert.strictEqual(o.state, s);
  });
  ['constructor', 'toString', 'hasOwnProperty'].forEach((id) => {
    const o = Sim.applyAction(M, s, { actionId: id, type: 'rerun' });
    assert.notStrictEqual(o.result.duplicate, true);
    assert.strictEqual(o.state.seq, 1);
    assert.strictEqual(Sim.applyAction(M, o.state, { actionId: id, type: 'rerun' }).result.duplicate, true);
  });
});

test('difficulty changes costs and help, never the content', () => {
  const tool = { type: 'tool', faultId: 'cut-chunk', toolId: 'source' };
  const junior = Sim.createGame(M, 's', 'junior'), incident = Sim.createGame(M, 's', 'incident');
  assert.strictEqual(junior.pressure, 100); assert.strictEqual(incident.pressure, 60);
  assert.strictEqual(Sim.applyAction(M, junior, A(tool)).state.pressure, 96);
  assert.strictEqual(Sim.applyAction(M, incident, A(tool)).state.pressure, 46);
  const vj = Sim.view(M, junior), vs = Sim.view(M, Sim.createGame(M, 's', 'senior'));
  assert.ok(vj.coach); assert.strictEqual(vs.coach, null); assert.strictEqual(vs.difficulty.hints, false);
  assert.ok(vj.segments.some((g) => g.capsules.some((c) => c.bad)));
  assert.ok(!vs.segments.some((g) => g.capsules.some((c) => c.bad)));
  assert.strictEqual(vs.answer.bad, null);
  assert.deepStrictEqual(vs.faults.map((f) => f.id), vj.faults.map((f) => f.id));
  const run = (d) => play(Sim.createGame(M, 's', d), fixLeft.concat(fixLeak, [{ type: 'rerun' }, { type: 'evaluate' }, { type: 'deploy' }])).state;
  assert.strictEqual(run('incident').status, 'deployed'); assert.strictEqual(run('incident').stars, 3);
  assert.ok(run('incident').coins > run('junior').coins);
  assert.throws(() => Sim.createGame(M, 's', 'godmode'));
  assert.throws(() => Sim.createGame(M, 's', 'constructor'));
});
