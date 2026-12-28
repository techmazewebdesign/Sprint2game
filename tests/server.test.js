'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { createServer } = require('../server/server.js');

function listen(dir, extra) { return new Promise((res) => { const s = createServer(Object.assign({ dataDir: dir }, extra)); s.listen(0, '127.0.0.1', () => res(s)); }); }
async function req(s, method, p, body) {
  const r = await fetch('http://127.0.0.1:' + s.address().port + p, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}

test('server: health, create, act once, reject invalid, survive a restart', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-'));
  let s = await listen(dir);
  try {
    assert.deepStrictEqual((await req(s, 'GET', '/api/health')).json.ok, true);
    assert.strictEqual((await req(s, 'GET', '/')).status, 200);
    assert.strictEqual((await req(s, 'GET', '/../package.json')).status, 404);
    const made = await req(s, 'POST', '/api/games', { missionId: 'rag-restore-source', seed: 'abc' });
    assert.strictEqual(made.status, 201);
    const id = made.json.gameId;
    assert.strictEqual(made.json.view.answer.bad, true);
    assert.strictEqual((await req(s, 'POST', '/api/games', { missionId: 'rag-restore-source', admin: true })).status, 400);
    assert.strictEqual((await req(s, 'POST', '/api/games', '{not json')).status, 400);
    const act = { actionId: 'srv-000001', type: 'tool', faultId: 'cut-chunk', toolId: 'source' };
    const a1 = await req(s, 'POST', '/api/games/' + id + '/actions', act);
    const a2 = await req(s, 'POST', '/api/games/' + id + '/actions', act);
    assert.strictEqual(a1.json.view.pressure, 94);
    assert.strictEqual(a2.json.result.duplicate, true);
    assert.strictEqual(a2.json.view.pressure, 94);
    assert.strictEqual(a2.json.view.seq, 1);
    const bad = await req(s, 'POST', '/api/games/' + id + '/actions', { actionId: 'srv-000002', type: 'cheat' });
    assert.strictEqual(bad.status, 400);
    assert.strictEqual((await req(s, 'GET', '/api/games/' + id)).json.view.seq, 1);
    assert.strictEqual((await req(s, 'GET', '/api/games/' + id + '/log')).json.log.length, 1);
    await new Promise((r) => s.close(r));
    s = await listen(dir);
    const back = await req(s, 'GET', '/api/games/' + id);
    assert.strictEqual(back.json.view.pressure, 94);
    assert.strictEqual(back.json.view.seq, 1);
    const events = fs.readFileSync(path.join(dir, 'events.jsonl'), 'utf8').trim().split('\n');
    assert.strictEqual(events.length, 2);
  } finally { await new Promise((r) => s.close(r)); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('server: too many requests are slowed down', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-'));
  const s = await listen(dir);
  try {
    const all = await Promise.all(Array.from({ length: 45 }, () => req(s, 'GET', '/api/health')));
    assert.ok(all.some((r) => r.status === 429));
  } finally { await new Promise((r) => s.close(r)); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('server: starting a game never fails because old games are saved; the oldest make room', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-'));
  const s = await listen(dir, { maxGames: 3 });
  try {
    const ids = [];
    for (let i = 0; i < 5; i++) { const r = await req(s, 'POST', '/api/games', { missionId: 'practice-pipe' }); assert.strictEqual(r.status, 201); ids.push(r.json.gameId); }
    assert.strictEqual((await req(s, 'GET', '/api/games/' + ids[0])).status, 404);
    assert.strictEqual((await req(s, 'GET', '/api/games/' + ids[4])).status, 200);
  } finally { await new Promise((r) => s.close(r)); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('server: odd action ids get a clear answer, not a parse error or a false repeat', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-'));
  const s = await listen(dir);
  try {
    const id = (await req(s, 'POST', '/api/games', { missionId: 'rag-restore-source' })).json.gameId, A = '/api/games/' + id + '/actions';
    const proto = await req(s, 'POST', A, '{"actionId":"__proto__","type":"rerun"}');
    assert.strictEqual(proto.status, 400); assert.match(proto.json.message, /actionId/);
    const ctor = await req(s, 'POST', A, { actionId: 'constructor', type: 'rerun' });
    assert.strictEqual(ctor.status, 200); assert.notStrictEqual(ctor.json.result.duplicate, true); assert.strictEqual(ctor.json.view.seq, 1);
  } finally { await new Promise((r) => s.close(r)); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('server: difficulty is accepted when valid and refused when not', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-'));
  const s = await listen(dir);
  try {
    const ok = await req(s, 'POST', '/api/games', { missionId: 'rag-restore-source', difficulty: 'incident' });
    assert.strictEqual(ok.status, 201); assert.strictEqual(ok.json.view.pressure, 60); assert.strictEqual(ok.json.view.difficulty.id, 'incident');
    assert.strictEqual((await req(s, 'POST', '/api/games', { missionId: 'rag-restore-source', difficulty: 'easy' })).status, 400);
    assert.strictEqual((await req(s, 'POST', '/api/games', { missionId: 'rag-restore-source', difficulty: 'toString' })).status, 400);
    assert.strictEqual((await req(s, 'POST', '/api/games', { missionId: 'rag-restore-source' })).json.view.difficulty.id, 'mid');
  } finally { await new Promise((r) => s.close(r)); fs.rmSync(dir, { recursive: true, force: true }); }
});
