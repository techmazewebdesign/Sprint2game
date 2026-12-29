/* Local authoritative server. No dependencies. Node 18+.
   The browser sends intentions; this process decides what happened.
   HTTP API v1 (JSON):
     GET  /api/health                 -> { ok, api, rules }
     GET  /api/missions               -> { missions: [{ id, title, scenario, card, ... }] }
     POST /api/games  { missionId, seed? }          -> { gameId, view }
     GET  /api/games/:id              -> { gameId, view }
     POST /api/games/:id/actions { actionId, type, ... } -> { view, result }
     GET  /api/games/:id/log          -> { log }
   Every request body is validated. Actions are idempotent by actionId. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Sim = require('../engine/sim.js');
const Missions = require('../data/missions.js');

const API = 'v1';
const ROOT = path.join(__dirname, '..');
const STATIC = {
  '/coop.css': ['client/coop.css', 'text/css; charset=utf-8'],
  '/coop.js': ['client/coop.js', 'text/javascript; charset=utf-8'],
  '/': ['client/index.html', 'text/html; charset=utf-8'],
  '/index.html': ['client/index.html', 'text/html; charset=utf-8'],
  '/style.css': ['client/style.css', 'text/css; charset=utf-8'],
  '/game.js': ['client/game.js', 'text/javascript; charset=utf-8'],
  '/nav.js': ['client/nav.js', 'text/javascript; charset=utf-8'],
  '/world3d.js': ['client/world3d.js', 'text/javascript; charset=utf-8'],
  '/vendor/three.min.js': ['client/vendor/three.min.js', 'text/javascript; charset=utf-8'],
  '/engine/sim.js': ['engine/sim.js', 'text/javascript; charset=utf-8'],
  '/data/engineer.js': ['data/engineer.js', 'text/javascript; charset=utf-8'],
  '/adventure.css': ['client/adventure.css', 'text/css; charset=utf-8'],
  '/adventure3d.js': ['client/adventure3d.js', 'text/javascript; charset=utf-8'],
  '/adventure.js': ['client/adventure.js', 'text/javascript; charset=utf-8'],
  '/data/adventure.js': ['data/adventure.js', 'text/javascript; charset=utf-8'],
  '/data/rescue-music.js': ['data/rescue-music.js', 'text/javascript; charset=utf-8'],
  '/data/missions.js': ['data/missions.js', 'text/javascript; charset=utf-8']
};
const MAX_BODY = 4096, RATE = 30, RATE_WINDOW_MS = 1000, MAX_GAMES = 200, REQUEST_TIMEOUT_MS = 5000;

function createServer(opts) {
  opts = opts || {};
  const dataDir = opts.dataDir || path.join(ROOT, 'var');
  fs.mkdirSync(dataDir, { recursive: true });
  const gamesFile = path.join(dataDir, 'games.json');
  const eventsFile = path.join(dataDir, 'events.jsonl');

  // Content is checked once at startup; a bad mission stops the server with a clear error.
  Missions.list.forEach(function (m) {
    const errs = Sim.validateMission(m);
    if (errs.length) throw new Error('Mission "' + (m && m.id) + '" is invalid: ' + errs.join('; '));
  });

  let games = {};
  try { games = JSON.parse(fs.readFileSync(gamesFile, 'utf8')); } catch (e) { games = {}; }
  function save() {
    const tmp = gamesFile + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(games));
    fs.renameSync(tmp, gamesFile);
  }
  function record(gameId, entry) {
    fs.appendFileSync(eventsFile, JSON.stringify(Object.assign({ at: new Date().toISOString(), gameId: gameId }, entry)) + '\n');
  }

  const hits = new Map();
  function limited(ip) {
    const now = Date.now(), h = hits.get(ip) || { t: now, n: 0 };
    if (now - h.t > RATE_WINDOW_MS) { h.t = now; h.n = 0; }
    h.n += 1; hits.set(ip, h);
    return h.n > RATE;
  }

  function send(res, code, body) {
    const text = JSON.stringify(body);
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(text);
  }
  function readBody(req, cb) {
    let size = 0, chunks = [], done = false;
    req.on('data', function (c) {
      size += c.length;
      if (size > MAX_BODY && !done) { done = true; cb(new Error('too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', function () {
      if (done) return; done = true;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return cb(null, {});
      let parsed;
      try { parsed = JSON.parse(raw); } catch (e) { return cb(new Error('bad_json')); }
      cb(null, parsed); // outside the try: a fault in the handler must not be reported as bad JSON
    });
    req.on('error', function () { if (!done) { done = true; cb(new Error('read_error')); } });
  }
  function gameView(id) {
    const g = games[id];
    return { gameId: id, view: Sim.view(Missions.byId(g.missionId), g.state) };
  }

  const maxGames = opts.maxGames || MAX_GAMES;
  /* Room for a new game: drop finished games first, then the oldest. Never refuse to start. */
  function makeRoom() {
    const ids = Object.keys(games);
    if (ids.length < maxGames) return;
    const done = ids.filter(function (id) { return games[id].state.status === 'deployed'; });
    const drop = done.concat(ids.filter(function (id) { return done.indexOf(id) < 0; })).slice(0, ids.length - maxGames + 1);
    drop.forEach(function (id) { delete games[id]; record(id, { event: 'pruned' }); });
  }

  const server = http.createServer(function (req, res) {
    try { route(req, res); }
    catch (e) { console.error('Request failed:', e && e.message); if (!res.headersSent) send(res, 500, { ok: false, code: 'server_error', message: 'The server hit an error. Nothing was changed.' }); }
  });
  function route(req, res) {
    req.setTimeout(REQUEST_TIMEOUT_MS);
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;

    if (!p.startsWith('/api/')) {
      const hit = STATIC[p];
      if (req.method !== 'GET' || !hit) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
      return fs.readFile(path.join(ROOT, hit[0]), function (err, buf) {
        if (err) { res.writeHead(500); return res.end('Read error'); }
        res.writeHead(200, { 'Content-Type': hit[1], 'Cache-Control': 'no-store' });
        res.end(buf);
      });
    }

    if (limited(req.socket.remoteAddress || 'local')) return send(res, 429, { ok: false, code: 'rate_limited', message: 'Too many requests. Slow down.' });

    if (req.method === 'GET' && p === '/api/health') return send(res, 200, { ok: true, api: API, rules: Sim.VERSION });
    if (req.method === 'GET' && p === '/api/missions') {
      return send(res, 200, { missions: Missions.list.map(function (m) { return { id: m.id, title: m.title, scenario: m.scenario, card: m.card }; }) });
    }
    if (req.method === 'POST' && p === '/api/games') {
      return readBody(req, function (err, body) {
        if (err) return send(res, 400, { ok: false, code: 'invalid', message: 'Body must be small, valid JSON.' });
        const keys = Object.keys(body || {});
        if (!body || typeof body.missionId !== 'string' || keys.some(function (k) { return k !== 'missionId' && k !== 'seed' && k !== 'difficulty'; }) ||
            (body.difficulty !== undefined && (typeof body.difficulty !== 'string' || !Object.prototype.hasOwnProperty.call(Sim.DIFFICULTIES, body.difficulty))) ||
            (body.seed !== undefined && (typeof body.seed !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(body.seed)))) {
          return send(res, 400, { ok: false, code: 'invalid', message: 'Send { missionId, seed?, difficulty? } only. Difficulty is junior, mid, senior or incident.' });
        }
        const mission = Missions.byId(body.missionId);
        if (!mission) return send(res, 404, { ok: false, code: 'no_mission', message: 'No such mission.' });
        makeRoom();
        const id = crypto.randomUUID();
        const seed = body.seed || crypto.randomBytes(4).toString('hex');
        games[id] = { missionId: mission.id, state: Sim.createGame(mission, seed, body.difficulty) };
        save(); record(id, { event: 'created', missionId: mission.id, seed: seed, difficulty: body.difficulty || 'mid', rules: Sim.VERSION });
        send(res, 201, gameView(id));
      });
    }
    const m = /^\/api\/games\/([0-9a-f-]{36})(\/actions|\/log)?$/.exec(p);
    if (m) {
      const id = m[1], g = games[id];
      if (!g) return send(res, 404, { ok: false, code: 'no_game', message: 'No such game.' });
      if (req.method === 'GET' && !m[2]) return send(res, 200, gameView(id));
      if (req.method === 'GET' && m[2] === '/log') return send(res, 200, { gameId: id, seed: g.state.seed, missionId: g.missionId, log: g.state.log });
      if (req.method === 'POST' && m[2] === '/actions') {
        return readBody(req, function (err, body) {
          if (err) return send(res, 400, { ok: false, code: 'invalid', message: 'Body must be small, valid JSON.' });
          let out;
          try { out = Sim.applyAction(Missions.byId(g.missionId), g.state, body); }
          catch (e) { console.error('Action failed:', e && e.message); return send(res, 500, { ok: false, code: 'server_error', message: 'The server hit an error. Nothing was changed.' }); }
          if (out.result.code === 'invalid') return send(res, 400, { ok: false, code: 'invalid', message: out.result.message });
          if (out.state !== g.state) {
            g.state = out.state; save();
            record(id, { event: 'action', seq: out.state.seq, action: body, ok: out.result.ok, code: out.result.code });
          }
          send(res, 200, { gameId: id, view: Sim.view(Missions.byId(g.missionId), g.state), result: out.result });
        });
      }
    }
    send(res, 404, { ok: false, code: 'not_found', message: 'No such route.' });
  }
  return server;
}

module.exports = { createServer: createServer };

if (require.main === module) {
  const port = Number(process.env.PORT) || 4173;
  const server = createServer();
  server.listen(port, '127.0.0.1', function () {
    console.log('AI Pipeline Rescue is running at http://localhost:' + port + '  (Ctrl+C to stop)');
  });
  process.on('SIGINT', function () { server.close(function () { process.exit(0); }); });
}
