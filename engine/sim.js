/* AI Pipeline Rescue - simulation engine (rule set v0.1.0).
   Runs unchanged on the server (authoritative) and in the browser (offline solo mode).
   The pipeline is a chain of stations; data flows through the segments between them.
   Faults are data. Everything the screen shows is computed from this model. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PipelineSim = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '0.1.0';
  var LIMITS = { wrongTool: 6, wrongRepair: 10, resumePressure: 40, maxActions: 500 };
  /* Difficulty changes what a mistake costs and how much the game points out. It never changes the content. */
  var DIFF = {
    junior: { label: 'Junior', about: 'Hints on. Wrong values are marked. Mistakes cost little.', wrongTool: 4, wrongRepair: 6, start: 100, resume: 50, hints: true, flags: true, coins: 1 },
    mid: { label: 'Mid', about: 'Hints available. Wrong values are marked. Mistakes cost more.', wrongTool: 6, wrongRepair: 10, start: 100, resume: 40, hints: true, flags: true, coins: 1 },
    senior: { label: 'Senior', about: 'No hints. Wrong values are not marked: read the capsules yourself. Less pressure to spare.', wrongTool: 10, wrongRepair: 15, start: 80, resume: 30, hints: false, flags: false, coins: 1.5 },
    incident: { label: 'Incident', about: 'No hints, no marks, and little pressure. Every wrong tool hurts.', wrongTool: 14, wrongRepair: 20, start: 60, resume: 20, hints: false, flags: false, coins: 2 }
  };
  function rulesOf(state) { return DIFF[state.difficulty] || DIFF.mid; }
  var COINS = { rightToolFirst: 10, properRepair: 20, review: 10, rerun: 5, evaluation: 5 };

  var TOOLS = [
    { id: 'trace', label: 'Trace the flow', about: 'See what enters and what leaves this stretch of pipe.' },
    { id: 'compare', label: 'Compare input and output', about: 'Put what the interface sent next to what arrived.' },
    { id: 'logs', label: 'Read the logs', about: 'Read what the stations wrote down while working.' },
    { id: 'inspect', label: 'Inspect a capsule', about: 'Open one capsule and read its value and its label.' },
    { id: 'source', label: 'Check the source', about: 'Look up the document the data claims to come from.' }
  ];

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function hashSeed(s) {
    var h = 2166136261 >>> 0;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rng(seed) {
    var a = hashSeed(seed);
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(list, rand) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------- mission validation: reject bad content at startup ---------- */
  function validateMission(m) {
    var e = [];
    function need(c, msg) { if (!c) e.push(msg); }
    need(m && typeof m === 'object', 'mission must be an object');
    if (!m || typeof m !== 'object') return e;
    need(typeof m.id === 'string' && /^[a-z0-9-]{1,40}$/.test(m.id), 'id must be lower-case letters, digits and hyphens');
    need(typeof m.title === 'string' && m.title, 'title is required');
    need(Array.isArray(m.stations) && m.stations.length >= 3, 'stations needs at least 3 entries');
    need(m.request && typeof m.request === 'object', 'request is required');
    need(m.rerunRequest && typeof m.rerunRequest === 'object', 'rerunRequest is required');
    need(Array.isArray(m.evalCases) && m.evalCases.length > 0, 'evalCases needs at least one case');
    need(m.fields && typeof m.fields === 'object', 'fields is required');
    need(m.compute && typeof m.compute.atStation === 'number' && (Array.isArray(m.compute.of) || Array.isArray(m.compute.table)), 'compute is required');
    need(typeof m.gateFlow === 'number' && m.gateFlow > 0 && m.gateFlow <= 100, 'gateFlow must be 1-100');
    need(m.card && ['about', 'mission', 'fix', 'team', 'solo', 'topics'].every(function (k) { return typeof m.card[k] === 'string' && m.card[k]; }), 'card needs about, mission, fix, team, solo, topics');
    need(Array.isArray(m.faults) && m.faults.length > 0, 'faults needs at least one fault');
    var nSeg = Array.isArray(m.stations) ? m.stations.length - 1 : 0;
    var ids = {};
    (m.faults || []).forEach(function (f, i) {
      var p = 'fault ' + (f && f.id || i) + ': ';
      need(f && typeof f.id === 'string', p + 'id is required');
      if (!f) return;
      need(!ids[f.id], p + 'duplicate id'); ids[f.id] = 1;
      need(f.type === 'leak' || f.type === 'leftover', p + 'type must be leak or leftover');
      need(Number.isInteger(f.segment) && f.segment >= 0 && f.segment < nSeg, p + 'segment out of range');
      need(f.effect && typeof f.effect.field === 'string', p + 'effect is required');
      need(f.tools && TOOLS.every(function (t) { return f.tools[t.id] && typeof f.tools[t.id].text === 'string' && typeof f.tools[t.id].useful === 'boolean'; }), p + 'every tool needs text and useful');
      need(f.tools && TOOLS.some(function (t) { return f.tools[t.id] && f.tools[t.id].useful; }), p + 'at least one tool must be useful');
      need(Array.isArray(f.repairs) && f.repairs.filter(function (r) { return r.kind === 'fix'; }).length === 1, p + 'exactly one repair of kind fix');
      (f.repairs || []).forEach(function (r) {
        need(r && typeof r.id === 'string' && typeof r.label === 'string' && typeof r.result === 'string', p + 'repair needs id, label, result');
        need(r && ['fix', 'patch', 'through', 'wrong'].indexOf(r.kind) >= 0, p + 'repair kind must be fix, patch, through or wrong');
      });
      need(f.review && typeof f.review.question === 'string' && Array.isArray(f.review.options) && Number.isInteger(f.review.correct) && f.review.correct >= 0 && f.review.correct < f.review.options.length && typeof f.review.answer === 'string', p + 'review is incomplete');
    });
    return e;
  }

  /* ---------- the pipeline model ---------- */
  function applyEffect(fields, eff) {
    if (eff.op === 'firstDigit') fields[eff.field] = Number(String(fields[eff.field]).charAt(0));
    else if (eff.op === 'set') fields[eff.field] = eff.value;
    else if (eff.op === 'times') fields[eff.field] = fields[eff.field] * eff.value;
    else if (eff.op === 'canned') fields[eff.field] = fields[eff.when] === eff.is ? eff.value : eff.otherwise;
  }
  function fmt(mission, key, value) {
    var f = mission.fields[key] || { label: key, fmt: 'int' };
    return f.label + ': ' + (f.fmt === 'eur' ? '\u20ac' + Number(value).toLocaleString('en-US') : String(value));
  }
  function money(mission, value) {
    if (mission.answerLabels && mission.answerLabels[value]) return mission.answerLabels[value];
    var f = mission.fields[mission.compute.out] || {};
    return f.fmt === 'eur' ? '\u20ac' + Number(value).toLocaleString('en-US') : String(value);
  }

  /* statusOf(faultId) -> 'open' | 'patched' | 'through' | 'fixed' */
  function run(mission, statusOf, request) {
    var fields = {};
    Object.keys(request).forEach(function (k) { if (k !== 'original') fields[k] = request[k]; });
    var original = !!request.original;
    var flow = 1, segs = [], nSeg = mission.stations.length - 1;
    for (var i = 0; i < nSeg; i++) {
      if (mission.compute.atStation === i) {
        var c = mission.compute;
        if (c.table) {
          var val = c.fallback;
          for (var t = 0; t < c.table.length; t++) {
            var w = c.table[t].when, hit = Object.keys(w).every(function (k) { return fields[k] === w[k]; });
            if (hit) { val = c.table[t].value; break; }
          }
          fields[c.out] = val;
        } else fields[c.out] = c.of.reduce(function (p, k) { return p * fields[k]; }, 1);
      }
      mission.faults.forEach(function (f) {
        if (f.patchEffect && f.patchEffect.atStation === i && statusOf(f.id) === 'patched') applyEffect(fields, f.patchEffect);
      });
      var entering = clone(fields), here = [];
      mission.faults.forEach(function (f) {
        if (f.segment !== i) return;
        var st = statusOf(f.id);
        here.push(f.id);
        if (f.type === 'leak') {
          if (st === 'open' || st === 'patched') applyEffect(fields, f.effect);
          if (st === 'open') flow *= 0.55;
        } else {
          if (st === 'through' || (st === 'patched' && !original)) applyEffect(fields, f.effect);
          if (st === 'open') flow *= 0.45;
        }
      });
      segs.push({ index: i, flow: Math.round(flow * 100), entering: entering, leaving: clone(fields), faults: here });
    }
    return { segments: segs, fields: fields, answer: fields[mission.compute.out] };
  }
  function expected(mission, request) {
    return run(mission, function () { return 'fixed'; }, request).answer;
  }

  /* ---------- game state ---------- */
  function createGame(mission, seed, difficulty) {
    difficulty = difficulty || 'mid';
    if (!Object.prototype.hasOwnProperty.call(DIFF, difficulty)) throw new Error('Unknown difficulty: ' + difficulty);
    var errs = validateMission(mission);
    if (errs.length) throw new Error('Invalid mission: ' + errs.join('; '));
    var rand = rng(mission.id + '|' + seed);
    var st = {
      v: 1, rules: VERSION, missionId: mission.id, seed: String(seed), seq: 0,
      difficulty: difficulty, status: 'playing', pressure: DIFF[difficulty].start, coins: 0, stars: 0,
      shortcut: false, wrong: 0, rerun: null, evaluation: null,
      faults: {}, keywords: [], applied: {}, log: [], pauseHint: null
    };
    mission.faults.forEach(function (f) {
      st.faults[f.id] = {
        status: 'open', tools: [], firstUseful: null, evidence: [], clues: [], reviewed: null,
        order: shuffled(f.repairs.map(function (r) { return r.id; }), rand)
      };
    });
    return st;
  }
  function statusFn(state) { return function (id) { return state.faults[id].status; }; }
  function addKeyword(state, k) { if (k && state.keywords.indexOf(k) < 0) state.keywords.push(k); }

  function checklist(mission, state) {
    var sim = run(mission, statusFn(state), mission.request);
    var leaks = mission.faults.filter(function (f) { return f.type === 'leak'; });
    var lefts = mission.faults.filter(function (f) { return f.type === 'leftover'; });
    function handled(list) { return list.filter(function (f) { return state.faults[f.id].status !== 'open'; }).length; }
    var gate = sim.segments[sim.segments.length - 1].flow;
    return [
      { id: 'leaks', label: 'Leaks sealed', value: handled(leaks) + ' / ' + leaks.length, pass: handled(leaks) === leaks.length },
      { id: 'leftovers', label: 'Leftovers handled', value: handled(lefts) + ' / ' + lefts.length, pass: handled(lefts) === lefts.length },
      { id: 'flow', label: 'Flow at the gate', value: gate + '%, needs ' + mission.gateFlow + '%', pass: gate >= mission.gateFlow },
      { id: 'rerun', label: 'Rerun', value: state.rerun ? (state.rerun.pass ? 'Passed' : 'Failed') : 'Not run yet', pass: !!(state.rerun && state.rerun.pass) },
      { id: 'evaluation', label: 'Evaluation', value: state.evaluation ? (state.evaluation.pass ? 'Passed' : 'Failed') : 'Not run yet', pass: !!(state.evaluation && state.evaluation.pass) }
    ];
  }

  /* When a rerun or the evaluation fails, every shortcut is exposed and its fault reopens. */
  function exposeShortcuts(mission, state) {
    var reopened = [];
    mission.faults.forEach(function (f) {
      var fs = state.faults[f.id];
      if (fs.status === 'patched' || fs.status === 'through') {
        fs.status = 'open';
        var text = f.exposed || 'The shortcut did not hold. The cause is still here.';
        if (fs.clues.indexOf(text) < 0) fs.clues.push(text);
        reopened.push(f.id);
      }
    });
    return reopened;
  }

  function validAction(a) {
    if (!a || typeof a !== 'object' || Array.isArray(a)) return 'Action must be an object.';
    if (typeof a.actionId !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9-]{5,63}$/.test(a.actionId)) return 'actionId must be 6-64 letters, digits or hyphens.';
    var types = ['tool', 'repair', 'review', 'rerun', 'evaluate', 'deploy', 'continue'];
    if (types.indexOf(a.type) < 0) return 'Unknown action type.';
    var allowed = { actionId: 1, type: 1, faultId: 1, toolId: 1, repairId: 1, option: 1 };
    for (var k in a) if (!allowed[k]) return 'Unknown field: ' + k + '.';
    if (a.type === 'tool' && (typeof a.faultId !== 'string' || typeof a.toolId !== 'string')) return 'tool needs faultId and toolId.';
    if (a.type === 'repair' && (typeof a.faultId !== 'string' || typeof a.repairId !== 'string')) return 'repair needs faultId and repairId.';
    if (a.type === 'review' && (typeof a.faultId !== 'string' || !Number.isInteger(a.option))) return 'review needs faultId and option.';
    return null;
  }

  /* Returns { state, result }. Never mutates the state passed in.
     An invalid action returns the same state object untouched. */
  function applyAction(mission, state, action) {
    var bad = validAction(action);
    if (bad) return { state: state, result: { ok: false, code: 'invalid', message: bad } };
    if (Object.prototype.hasOwnProperty.call(state.applied, action.actionId)) {
      var again = clone(state.applied[action.actionId]); again.duplicate = true;
      return { state: state, result: again };
    }
    if (state.seq >= LIMITS.maxActions) return { state: state, result: { ok: false, code: 'budget', message: 'This game has reached its action limit.' } };

    var s = clone(state), r, d = rulesOf(state);
    function gain(n) { s.coins += Math.round(n * d.coins); }
    var f = action.faultId ? mission.faults.filter(function (x) { return x.id === action.faultId; })[0] : null;
    var fs = f ? s.faults[f.id] : null;

    if (s.status === 'deployed') r = { ok: false, code: 'finished', message: 'The pipeline is already deployed.' };
    else if (s.status === 'paused' && action.type !== 'continue') r = { ok: false, code: 'paused', message: 'Pressure ran out. Read the note and continue.' };
    else if (action.faultId && !f) r = { ok: false, code: 'invalid', message: 'No such fault.' };
    else if (action.type === 'tool') {
      var td = TOOLS.filter(function (t) { return t.id === action.toolId; })[0];
      if (!td) r = { ok: false, code: 'invalid', message: 'No such tool.' };
      else if (fs.status === 'fixed') r = { ok: false, code: 'done', message: 'This fault is already fixed at its cause.' };
      else if (fs.tools.indexOf(td.id) >= 0) r = { ok: true, code: 'repeat', message: 'You already used this tool here. The evidence is listed below.' };
      else {
        var ev = f.tools[td.id];
        fs.tools.push(td.id);
        fs.evidence.push({ toolId: td.id, tool: td.label, useful: ev.useful, text: ev.text });
        if (fs.firstUseful === null) { fs.firstUseful = ev.useful; if (ev.useful) gain(COINS.rightToolFirst); }
        if (ev.useful) addKeyword(s, ev.keyword);
        else s.pressure -= d.wrongTool;
        r = { ok: true, code: ev.useful ? 'evidence' : 'no_evidence', useful: ev.useful, message: ev.text };
      }
    }
    else if (action.type === 'repair') {
      var rep = f.repairs.filter(function (x) { return x.id === action.repairId; })[0];
      if (!rep) r = { ok: false, code: 'invalid', message: 'No such repair.' };
      else if (fs.tools.length === 0) r = { ok: false, code: 'tool_first', message: 'Choose a tool and look at the evidence before repairing.' };
      else if (fs.status === 'fixed') r = { ok: false, code: 'done', message: 'This fault is already fixed at its cause.' };
      else {
        s.rerun = null; s.evaluation = null;
        if (rep.kind === 'fix') { fs.status = 'fixed'; gain(COINS.properRepair); addKeyword(s, rep.keyword); }
        else if (rep.kind === 'patch') { fs.status = 'patched'; s.shortcut = true; }
        else if (rep.kind === 'through') { fs.status = 'through'; s.shortcut = true; }
        else { s.wrong += 1; s.pressure -= d.wrongRepair; if (fs.clues.indexOf(rep.result) < 0) fs.clues.push(rep.result); }
        r = { ok: true, code: rep.kind === 'wrong' ? 'wrong_repair' : 'repaired', kind: rep.kind === 'wrong' ? 'wrong' : 'applied', message: rep.result };
      }
    }
    else if (action.type === 'review') {
      if (fs.status !== 'fixed') r = { ok: false, code: 'not_fixed', message: 'Fix the fault at its cause first.' };
      else if (fs.reviewed) r = { ok: false, code: 'done', message: 'This review is already answered.' };
      else if (action.option < 0 || action.option >= f.review.options.length) r = { ok: false, code: 'invalid', message: 'No such option.' };
      else {
        var right = action.option === f.review.correct;
        fs.reviewed = { option: action.option, correct: right };
        if (right) gain(COINS.review);
        addKeyword(s, f.review.keyword);
        r = { ok: true, code: 'reviewed', correct: right, message: f.review.answer };
      }
    }
    else if (action.type === 'rerun' || action.type === 'evaluate') {
      var cases = action.type === 'rerun'
        ? [{ label: mission.rerunText, request: mission.rerunRequest }]
        : mission.evalCases;
      var rows = cases.map(function (c) {
        var got = run(mission, statusFn(s), c.request).answer, want = expected(mission, c.request);
        return { label: c.label, got: money(mission, got), expected: money(mission, want), pass: got === want };
      });
      var pass = rows.every(function (x) { return x.pass; });
      var first = action.type === 'rerun' ? !s.rerun : !s.evaluation;
      var reopened = pass ? [] : exposeShortcuts(mission, s);
      var open = mission.faults.some(function (x) { return s.faults[x.id].status === 'open'; });
      if (action.type === 'rerun') { s.rerun = { pass: pass, rows: rows }; addKeyword(s, mission.rerunKeyword); }
      else { s.evaluation = { pass: pass, rows: rows }; addKeyword(s, mission.evalKeyword); }
      if (pass && open) { pass = false; if (action.type === 'rerun') s.rerun.pass = false; else s.evaluation.pass = false; }
      if (pass && first) gain(action.type === 'rerun' ? COINS.rerun : COINS.evaluation);
      r = { ok: true, code: pass ? 'passed' : 'failed', pass: pass, rows: rows, reopened: reopened,
        message: pass ? 'Every case came out right.' : (reopened.length ? 'A shortcut did not hold. The fault is open again.' : (rows.every(function (x) { return x.pass; }) ? 'These cases pass, but a fault is still open in the pipe.' : 'Something upstream is still wrong.')) };
    }
    else if (action.type === 'deploy') {
      var missing = checklist(mission, s).filter(function (c) { return !c.pass; });
      if (missing.length) r = { ok: false, code: 'gate_locked', missing: missing.map(function (c) { return c.label; }), message: 'The gate stays locked. Still open: ' + missing.map(function (c) { return c.label; }).join(', ') + '.' };
      else {
        s.status = 'deployed';
        var clean = mission.faults.every(function (x) { return s.faults[x.id].firstUseful === true; }) && s.wrong === 0;
        s.stars = 1 + (s.shortcut ? 0 : 1) + (!s.shortcut && clean ? 1 : 0);
        r = { ok: true, code: 'deployed', stars: s.stars, message: 'The gate is open. The pipeline is clear and deployed.' };
      }
    }
    else if (action.type === 'continue') {
      if (s.status !== 'paused') r = { ok: false, code: 'not_paused', message: 'Nothing to continue.' };
      else { s.status = 'playing'; s.pressure = d.resume; s.pauseHint = null; r = { ok: true, code: 'continued', message: 'Pressure is back. Carry on.' }; }
    }

    if (r.code === 'invalid') return { state: state, result: r };

    if (s.status === 'playing' && s.pressure <= 0) {
      s.pressure = 0; s.status = 'paused';
      var nextOpen = mission.faults.filter(function (x) { return s.faults[x.id].status === 'open'; })[0];
      s.pauseHint = nextOpen ? nextOpen.hint : 'Run the rerun and the evaluation, then open the gate.';
      r.paused = true;
    }
    s.seq += 1;
    s.applied[action.actionId] = clone(r);
    s.log.push({ seq: s.seq, action: clone(action), ok: r.ok, code: r.code });
    return { state: s, result: r };
  }

  function replay(mission, seed, actions, difficulty) {
    var st = createGame(mission, seed, difficulty);
    actions.forEach(function (a) { st = applyAction(mission, st, a).state; });
    return st;
  }

  /* ---------- what a player is allowed to see ---------- */
  function coach(mission, state, sim) {
    if (state.status === 'deployed') return 'Deployed. Open the post-mortem.';
    var open = mission.faults.filter(function (f) { return state.faults[f.id].status === 'open'; });
    if (open.length) {
      var f = open[0], fs = state.faults[f.id];
      var where = mission.stations[f.segment] + ' and ' + mission.stations[f.segment + 1];
      if (!fs.tools.length) return 'The current thins between ' + where + '. Select the ' + (f.type === 'leak' ? 'crack' : 'lump') + ' there, then choose a tool.';
      if (!fs.evidence.some(function (e) { return e.useful; })) return 'That tool showed nothing useful. Try another one on the same fault.';
      return 'You have evidence. Choose the repair that removes the cause, not the one that only hides it.';
    }
    var unrev = mission.faults.filter(function (f) { return state.faults[f.id].status === 'fixed' && !state.faults[f.id].reviewed; });
    if (unrev.length) return 'Answer the review question for the fault you fixed.';
    if (!state.rerun || !state.rerun.pass) return 'The flow is back. Rerun a different question to prove the fix.';
    if (!state.evaluation || !state.evaluation.pass) return 'Run the evaluation on cases the pipeline has not seen.';
    return 'Everything passes. Open the deploy gate.';
  }

  function view(mission, state) {
    var sim = run(mission, statusFn(state), mission.request), d = rulesOf(state);
    var want = run(mission, function () { return 'fixed'; }, mission.request);
    var segments = sim.segments.map(function (sg, i) {
      function shown(k) { return !mission.fields[k] || !(mission.fields[k].from > i); }
      var caps = Object.keys(sg.leaving).filter(shown).map(function (k) {
        return { key: k, text: fmt(mission, k, sg.leaving[k]), bad: d.flags && sg.leaving[k] !== want.segments[i].leaving[k] };
      });
      var lost = Object.keys(sg.entering).filter(function (k) { return shown(k) && sg.entering[k] !== sg.leaving[k]; }).map(function (k) {
        return { key: k, before: fmt(mission, k, sg.entering[k]), after: fmt(mission, k, sg.leaving[k]) };
      });
      return { index: i, from: mission.stations[i], to: mission.stations[i + 1], flow: sg.flow, capsules: caps, changed: lost, faults: sg.faults };
    });
    var faults = mission.faults.map(function (f) {
      var fs = state.faults[f.id];
      return {
        id: f.id, type: f.type, segment: f.segment, name: f.name, label: f.label, status: fs.status,
        tools: TOOLS.map(function (t) { return { id: t.id, label: t.label, about: t.about, used: fs.tools.indexOf(t.id) >= 0 }; }),
        evidence: fs.evidence, clues: fs.clues,
        repairs: fs.tools.length && fs.status !== 'fixed' ? fs.order.map(function (id) {
          var rp = f.repairs.filter(function (x) { return x.id === id; })[0];
          return { id: rp.id, label: rp.label };
        }) : [],
        review: fs.status === 'fixed' ? { question: f.review.question, options: f.review.options, answered: fs.reviewed, answer: fs.reviewed ? f.review.answer : null } : null
      };
    });
    return {
      rules: VERSION, missionId: mission.id, seed: state.seed, seq: state.seq, status: state.status,
      pressure: state.pressure, coins: state.coins, stars: state.stars, pauseHint: state.pauseHint,
      answer: { text: sim.answer === 'complete' && mission.explanations && mission.explanations[sim.fields.topic] ? mission.explanations[sim.fields.topic] : mission.answerTexts && mission.answerTexts[sim.answer]
        ? mission.answerTexts[sim.answer].replace('{topic}', (mission.names && mission.names[sim.fields.topic]) || sim.fields.topic)
        : money(mission, sim.answer), bad: d.flags ? sim.answer !== want.answer : null },
      segments: segments, faults: faults, checklist: checklist(mission, state),
      rerun: state.rerun, evaluation: state.evaluation,
      keywords: (mission.keywords || []).map(function (k) { return { id: k.id, label: k.label, section: k.section, about: k.about, collected: state.keywords.indexOf(k.id) >= 0 }; }),
      difficulty: { id: state.difficulty || 'mid', label: d.label, hints: d.hints },
      coach: d.hints || mission.guided ? coach(mission, state, sim) : null
    };
  }

  return { VERSION: VERSION, TOOLS: TOOLS, LIMITS: LIMITS, DIFFICULTIES: DIFF, validateMission: validateMission, createGame: createGame,
    applyAction: applyAction, replay: replay, view: view, run: run, expected: expected, checklist: checklist };
});
