/* AI Pipeline Rescue - browser client. Draws what the engine reports and sends intentions.
   With the local server running, the server decides. Without it, the same engine runs here (offline solo mode). */
(function () {
  'use strict';
  if(!new URLSearchParams(location.search).get('mode')||new URLSearchParams(location.search).get('mode')==='mission')return;
  var Sim = window.PipelineSim, Missions = window.PipelineMissions, Lab = window.EngineerLab;
  var app = document.getElementById('app');
  var S = { screen: 'adventure', online: false, missionId: null, gameId: null, local: null, view: null, selected: null, last: null, busy: false, questionIndex: 0, custom: null, conceptOpen:false, conceptDone:false, conceptChoices:[], conceptOrder:[], conceptMessage:'', academyLevel: 'all', search: '', exam: null, progress: loadProgress() };

  function loadProgress() {
    var p = { stars: {}, keywords: [], coins: 0, questions: {}, exams: {}, labs: {}, hints: true, difficulty: 'junior' };
    try { var raw = localStorage.getItem('pipeline-rescue'); if (raw) { var j = JSON.parse(raw); if (j && typeof j === 'object') { p.stars = j.stars || {}; p.keywords = j.keywords || []; p.coins = j.coins || 0; p.questions = j.questions || {}; p.exams = j.exams || {}; p.labs = j.labs || {}; p.hints = j.hints !== false; if (Sim.DIFFICULTIES[j.difficulty]) p.difficulty = j.difficulty; } } } catch (e) {}
    return p;
  }
  function saveProgress() { try { localStorage.setItem('pipeline-rescue', JSON.stringify(S.progress)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return 'a' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  function mission() { var m = Missions.byId(S.missionId); return m ? (S.custom ? Missions.customMission(m, S.custom.question, S.custom.answer) : Missions.withQuestion(m, S.questionIndex || 0)) : null; }
  function wantDiff() { var m = mission(); return m && m.guided ? 'junior' : S.progress.difficulty; }
  function hintsOn(m, v) { return !!v.coach && (m.guided || S.progress.hints); }

  /* ---------- talking to the server, or to the local engine ---------- */
  function call(method, path, body) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 5000) : null;
    return fetch(path, { method: method, cache: 'no-store', signal: ctl ? ctl.signal : undefined,
      headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json(); }).finally(function () { if (timer) clearTimeout(timer); });
  }
  function detect() {
    return call('GET', 'api/health').then(function (j) { S.online = !!(j && j.ok && j.api === 'v1'); }).catch(function () { S.online = false; });
  }
  function startLocal(id) {
    var m = mission();
    S.local = Sim.createGame(m, Math.random().toString(36).slice(2, 8), wantDiff());
    S.view = Sim.view(m, S.local);
  }
  function startGame(id) {
    S.conceptOpen=false; S.conceptDone=false; S.conceptOrder=[]; S.conceptMessage=''; S.conceptChoices=[];
    S.missionId = id; S.selected = null; S.last = null; S.gameId = null; S.local = null;
    if (!S.online || S.questionIndex || S.custom) { S.online = false; startLocal(id); return Promise.resolve(); }
    return call('POST', 'api/games', { missionId: id, difficulty: wantDiff() }).then(function (j) {
      if (!j || !j.view) throw new Error('no view');
      S.gameId = j.gameId; S.view = j.view;
    }).catch(function () { S.online = false; startLocal(id); });
  }
  function act(a) {
    a.actionId = uid();
    if (!S.online) {
      var out = Sim.applyAction(mission(), S.local, a);
      S.local = out.state; S.view = Sim.view(mission(), S.local);
      return Promise.resolve(out.result);
    }
    var path = 'api/games/' + S.gameId + '/actions';
    function once() { return call('POST', path, a).then(function (j) { if (j && j.view) S.view = j.view; return (j && j.result) || j; }); }
    // One retry with the same actionId: the server applies an action once, however often it arrives.
    return once().catch(function () { return once(); }).catch(function () {
      return { ok: false, code: 'unreachable', message: 'The local server did not answer. Check that it is still running, then try again.' };
    });
  }

  /* ---------- the pipe ---------- */
  function pipeSvg(m, v, interactive) {
    var n = m.stations.length, X = 145, pad = 60, W = pad * 2 + (n - 1) * X, H = 420, half = 28;
    var top = 140, bot = 268, o = [];
    function sx(i) { return pad + i * X; }
    o.push('<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:max(100%,' + Math.round(W * 0.92) + 'px);max-width:' + Math.round(W * 1.3) + 'px" role="group" aria-label="The pipeline from the interface to the deploy gate">');
    var INK = 'var(--line)';
    for (var by = 0; by < H; by += 34) o.push('<path d="M0 ' + by + 'H' + W + '" stroke="var(--sc-brick)" stroke-width="3"/>');
    for (var bx = 0; bx < W; bx += 86) o.push('<path d="M' + bx + ' 0v34M' + (bx + 43) + ' 34v34M' + bx + ' 68v34" stroke="var(--sc-brick)" stroke-width="3"/>');
    o.push('<g aria-hidden="true"><text x="' + (pad - 26) + '" y="96" font-family="var(--paint)" font-size="92" fill="var(--pink)" stroke="var(--acid)" stroke-width="4" paint-order="stroke" transform="rotate(-4 ' + pad + ' 96)">' + esc(m.tag || '') + '</text>');
    (m.wallTags || []).forEach(function (t, k) {
      o.push('<text x="' + (W - 60 - k * 150) + '" y="' + (40 + (k % 2) * 30) + '" text-anchor="end" font-family="var(--marker)" font-size="24" fill="' + (k % 2 ? 'var(--acid)' : 'var(--cyan)') + '" opacity=".75" transform="rotate(' + (k % 2 ? 3 : -3) + ' ' + (W - 60 - k * 150) + ' 40)">' + esc(t) + '</text>');
    });
    o.push('</g><g transform="translate(0 62)">');
    o.push('<rect x="' + (sx(0) - 14) + '" y="' + (top - 18) + '" width="' + (sx(n - 1) - sx(0) + 28) + '" height="' + (bot - top + 36) + '" rx="22" fill="var(--sc-shell)" stroke="' + INK + '" stroke-width="5"/>');
    o.push('<rect x="' + sx(0) + '" y="' + top + '" width="' + (sx(n - 1) - sx(0)) + '" height="' + (bot - top) + '" fill="var(--sc-water)" stroke="' + INK + '" stroke-width="4"/>');
    o.push('<rect x="' + sx(0) + '" y="' + (bot - 36) + '" width="' + (sx(n - 1) - sx(0)) + '" height="36" fill="var(--sc-flow)" opacity=".28"/>');
    v.segments.forEach(function (sg, i) {
      var x1 = sx(i) + half, x2 = sx(i + 1) - half, mid = (x1 + x2) / 2;
      var faults = v.faults.filter(function (f) { return f.segment === i; });
      var op = (0.2 + 0.8 * sg.flow / 100).toFixed(2), dur = (0.7 + (100 - sg.flow) / 100 * 2.6).toFixed(2);
      [240, 250, 260].forEach(function (y) {
        o.push('<path class="flow" d="M' + x1 + ' ' + y + 'H' + x2 + '" stroke="var(--sc-glass)" stroke-width="3.5" stroke-linecap="round" opacity="' + op + '" style="animation-duration:' + dur + 's"/>');
      });
      var gx = faults.length ? mid - 26 : mid, gc = sg.flow >= 80 ? 'var(--sc-good)' : sg.flow >= 40 ? 'var(--sc-warn)' : 'var(--sc-bad)';
      o.push('<circle cx="' + gx + '" cy="100" r="17" fill="' + INK + '" stroke="' + gc + '" stroke-width="4"/><text x="' + gx + '" y="104.5" text-anchor="middle" font-size="12" font-weight="700" fill="var(--sc-text)">' + sg.flow + '</text>');
      sg.capsules.forEach(function (c, j) {
        var y = 149 + j * 27, w = Math.min(x2 - x1 - 2, 88);
        o.push('<rect x="' + (mid - w / 2) + '" y="' + y + '" width="' + w + '" height="22" rx="11" fill="' + (c.bad ? 'var(--sc-cap-bad)' : 'var(--sc-cap)') + '" stroke="' + INK + '" stroke-width="2.5"/>');
        o.push('<text x="' + mid + '" y="' + (y + 15) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + (c.bad ? 'var(--sc-cap-bad-ink)' : 'var(--sc-cap-ink)') + '">' + esc(c.text) + (c.bad ? ' \u2715' : '') + '</text>');
      });
      faults.forEach(function (f) {
        var fx = mid + 22;
        if (f.type === 'leak') {
          if (f.status === 'fixed') {
            o.push('<path d="M' + (fx - 16) + ' ' + top + 'h32" stroke="var(--sc-good)" stroke-width="7" stroke-linecap="round"/>');
          } else {
            o.push('<polygon points="' + (fx - 16) + ',' + (top - 6) + ' ' + (fx - 8) + ',' + (top + 7) + ' ' + fx + ',' + (top - 1) + ' ' + (fx + 8) + ',' + (top + 9) + ' ' + (fx + 16) + ',' + (top - 6) + '" fill="var(--sc-bg)" stroke="' + INK + '" stroke-width="2"/>');
            o.push('<path d="M' + (fx - 16) + ' ' + (top - 2) + 'l8 9l8 -8l8 10l8 -11" fill="none" stroke="' + (f.status === 'patched' ? 'var(--sc-warn)' : 'var(--sc-bad)') + '" stroke-width="4"/>');
            if (f.status === 'open') {
              o.push('<path class="flow" d="M' + fx + ' ' + (top - 4) + 'c-4 -26 -14 -44 -28 -56M' + fx + ' ' + (top - 4) + 'c2 -28 4 -46 8 -66M' + fx + ' ' + (top - 4) + 'c8 -24 20 -38 34 -46" fill="none" stroke="var(--sc-flow)" stroke-width="5" stroke-linecap="round"/>');
              if (sg.changed[0]) o.push('<text x="' + (fx + 6) + '" y="50" text-anchor="middle" font-family="var(--marker)" font-size="15" fill="var(--sc-bad)" stroke="' + INK + '" stroke-width="3" paint-order="stroke">lost from ' + esc(sg.changed[0].before) + '</text>');
            } else {
              o.push('<rect x="' + (fx - 20) + '" y="' + (top - 12) + '" width="40" height="8" rx="2" fill="var(--sc-warn)" opacity=".85"/>');
            }
          }
        } else if (f.status === 'open' || f.status === 'patched') {
          var lx = x2 - 16;
          o.push('<polygon points="' + (lx - 12) + ',' + bot + ' ' + (lx - 15) + ',' + (bot - 18) + ' ' + (lx - 6) + ',' + (bot - 36) + ' ' + (lx + 6) + ',' + (bot - 42) + ' ' + (lx + 14) + ',' + (bot - 24) + ' ' + (lx + 12) + ',' + bot + '" fill="var(--sc-lump)" stroke="' + (f.status === 'patched' ? 'var(--sc-warn)' : INK) + '" stroke-width="3"' + (f.status === 'patched' ? ' stroke-dasharray="4 3"' : '') + '/>');
          o.push('<rect x="' + (mid - 50) + '" y="280" width="100" height="22" rx="11" fill="' + INK + '" stroke="var(--sc-warn)" stroke-width="2.5"/><text x="' + mid + '" y="295" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--sc-lump-ink)">' + esc(f.label) + '</text>');
        } else if (f.status === 'fixed') {
          o.push('<path d="M' + (mid - 8) + ' 290l6 6l11 -13" fill="none" stroke="var(--sc-good)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>');
        }
        if (interactive) {
          var word = f.type === 'leak' ? 'Leak' : 'Leftover', state = f.status === 'fixed' ? 'fixed' : f.status === 'open' ? 'open' : 'shortcut applied';
          o.push('<rect class="hit' + (S.selected === f.id ? ' on' : '') + '" data-act="select" data-id="' + esc(f.id) + '" role="button" tabindex="0" aria-label="' + word + ' between ' + esc(sg.from) + ' and ' + esc(sg.to) + ', ' + state + '" x="' + (x1 - 2) + '" y="34" width="' + (x2 - x1 + 4) + '" height="274" rx="10"/>');
        }
      });
    });
    o.push('<path d="M' + sx(0) + ' ' + top + 'H' + sx(n - 1) + 'M' + sx(0) + ' ' + bot + 'H' + sx(n - 1) + '" stroke="var(--sc-glass)" stroke-width="3" fill="none" opacity=".7"/>');
    var open = v.checklist.every(function (c) { return c.pass; }) || v.status === 'deployed';
    m.stations.forEach(function (name, i) {
      var x = sx(i), last = i === n - 1;
      o.push('<rect x="' + (x - half) + '" y="122" width="' + (half * 2) + '" height="164" rx="9" fill="' + (i === 0 ? 'var(--sc-cap)' : 'var(--sc-station)') + '" stroke="' + INK + '" stroke-width="4"/>');
      o.push('<rect x="' + (x - half) + '" y="122" width="' + (half * 2) + '" height="14" rx="6" fill="' + (last ? (open ? 'var(--sc-good)' : 'var(--sc-bad)') : 'var(--sc-warn)') + '" stroke="' + INK + '" stroke-width="4"/>');
      if (i === 0) o.push('<rect x="' + (x - 17) + '" y="190" width="34" height="24" rx="3" fill="none" stroke="var(--sc-cap-ink)" stroke-width="2.5"/><path d="M' + (x - 9) + ' 222h18" stroke="var(--sc-cap-ink)" stroke-width="2.5"/>');
      else if (last) o.push('<rect x="' + (x - 11) + '" y="204" width="22" height="16" rx="3" fill="' + (open ? 'var(--sc-good)' : 'var(--sc-bad)') + '"/><path d="M' + (x - 6) + ' 204v-5a6 6 0 0 1 12 0' + (open ? '' : 'v5') + '" fill="none" stroke="' + (open ? 'var(--sc-good)' : 'var(--sc-bad)') + '" stroke-width="3.5"/>');
      else o.push('<text x="' + x + '" y="211" text-anchor="middle" font-size="20" font-weight="700" fill="var(--sc-dim)">' + i + '</text>');
      o.push('<text x="' + x + '" y="326" text-anchor="middle" font-family="var(--display)" font-size="17" letter-spacing="1" fill="var(--sc-text)" stroke="' + INK + '" stroke-width="3" paint-order="stroke">' + esc(name) + '</text>');
    });
    var sel = v.faults.filter(function (f) { return f.id === S.selected; })[0];
    var ex = sel ? sx(sel.segment) + half + 14 : sx(0) + half + 14;
    o.push('<g transform="translate(' + ex + ' 264) scale(.78)" aria-hidden="true"><g stroke="' + INK + '" stroke-width="2.5"><rect x="-8" y="-28" width="16" height="21" rx="5" fill="var(--sc-suit)"/><rect x="-7" y="-9" width="6" height="10" rx="2" fill="var(--sc-suit)"/><rect x="1" y="-9" width="6" height="10" rx="2" fill="var(--sc-suit)"/><circle cy="-37" r="10" fill="var(--sun)"/><rect x="-7" y="-39" width="14" height="5" rx="2.5" fill="var(--cyan)"/></g></g>');
    o.push('</g>');
    o.push('</svg>');
    return o.join('');
  }

  /* ---------- screens ---------- */
  function header() {
    return '<header class="top"><div class="brand">Rescue Protocol · Training</div><span class="mode' + (S.online ? '' : ' off') + '">' +
      (S.online ? 'Connected to the local server' : 'Offline solo mode: this browser runs the rules') + '</span></header>';
  }
  function starText(n) { return n ? '\u2605'.repeat(n) + '\u2606'.repeat(3 - n) : '\u2606\u2606\u2606'; }

  function academyBank() { return Missions.bank(); }
  function shuffle(xs) { var a=xs.slice(); for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),v=a[i];a[i]=a[j];a[j]=v;}return a; }
  function filteredBank() { return academyBank().filter(function(q){return (S.academyLevel==='all'||q.missionId===S.academyLevel)&&(!S.search||(q.question+' '+q.answer).toLowerCase().indexOf(S.search.toLowerCase())>=0);}); }
  function played(q) {return !!S.progress.questions[q.id];}
  function labDone(q){return !!S.progress.labs[q.id];}
  function scope(){return S.labPool || academyBank();}
  function startQuestion(q){if(!q||S.busy)return;S.workshop=false;S.labQuestion=q;S.labTask=Lab.task(q);S.labOptions=shuffle([0,1,2]);S.labCorrect=false;S.labReveal=false;S.labMessage='';S.labTool=null;S.missionId=q.missionId;S.questionIndex=q.index;S.custom=null;S.view=null;S.selected=null;S.gate=false;S.screen='lab';render();window.scrollTo(0,0);}
  function beginLabs(items,replay){if(!items.length)return;var remaining=items.filter(function(q){return !labDone(q);});S.labReplay=!!replay||!remaining.length;S.labPool=S.labReplay?items.slice():remaining;S.labSeen=[];startQuestion(S.labPool[0]);}
  function nextLab(){var pool=scope(),q=S.labQuestion;if(!q)return beginLabs(pool);if(!S.labSeen)S.labSeen=[];if(S.labSeen.indexOf(q.id)<0)S.labSeen.push(q.id);var next=pool.find(function(x){return (S.labReplay||!labDone(x))&&S.labSeen.indexOf(x.id)<0;});if(next)return startQuestion(next);S.screen='lab-summary';render();window.scrollTo(0,0);}
  function progressText(){var bank=academyBank();return bank.filter(labDone).length+' / '+bank.length+' engineer cases solved · '+bank.filter(function(q){return S.progress.exams[q.id]===true;}).length+' / '+bank.length+' exam answers correct';}
  function openTool(id){var t=Lab.tools[id];if(!t)return;S.labTool=id;S.toolA=t.value;S.toolB=t.value2;S.toolResult='';render();}
  function toolPanel(){var id=S.labTool,t=Lab.tools[id];if(!t)return '';return '<section class="workbench stack"><div class="row"><h3>'+esc(t.icon)+' '+esc(t.name)+'</h3><button class="btn" data-act="tool-close">Close tool</button></div><form data-form="lab-tool" class="stack"><label for="tool-a">'+esc(t.label)+'</label><textarea id="tool-a" name="tool-a" rows="3" maxlength="2000">'+esc(S.toolA)+'</textarea><label for="tool-b">'+esc(t.label2)+'</label><textarea id="tool-b" name="tool-b" rows="2" maxlength="1000">'+esc(S.toolB)+'</textarea><button type="submit" class="btn primary">'+esc(t.action)+'</button></form><pre class="tool-output" role="status">'+esc(S.toolResult||'Output appears here after you run the tool.')+'</pre><p class="lede">Runs locally using sample data. No paid API, real booking, or external database is connected.</p></section>';}
  function toolbox(){return '<div class="toolbelt" aria-label="Engineer tools">'+Object.keys(Lab.tools).map(function(id){var t=Lab.tools[id];return '<button class="btn'+(S.labTool===id?' primary':'')+'" data-act="lab-tool" data-id="'+id+'"><span>'+esc(t.icon)+'</span>'+esc(t.name)+'</button>';}).join('')+'</div>';}
  function labScreen(){var q=S.labQuestion,t=S.labTask,m=Missions.byId(q.missionId),w=Missions.worldProfile(m),pool=scope(),n=pool.filter(labDone).length,idx=academyBank().findIndex(function(x){return x.id===q.id;})+1;
    return header()+'<section class="lab-hero stack" style="--zone:'+esc(w.accent)+'"><div class="row lab-nav"><button class="btn" data-act="academy">Question library</button><button class="btn" data-act="next-lab">Skip / next →</button></div><p class="eyebrow">'+esc(w.name)+' · CASE '+idx+' / '+academyBank().length+'</p><progress max="'+pool.length+'" value="'+n+'" aria-label="Cases solved"></progress><p>'+esc(progressText())+'</p><h1>'+esc(q.question)+'</h1><div class="case-brief"><span class="case-icon">'+esc(Lab.tools[t.tool].icon)+'</span><div><h3>Engineer ticket</h3><p>'+esc(t.case)+'</p></div></div><h2>What would you do?</h2><div class="stack">'+S.labOptions.map(function(i){return '<button class="btn wide lab-choice'+(S.labCorrect&&i===t.correct?' correct-option':'')+'" data-act="lab-answer" data-id="'+i+'"'+(S.labCorrect?' disabled':'')+'>'+esc(t.choices[i])+'</button>';}).join('')+'</div>'+
    (S.labMessage?'<div class="say '+(S.labCorrect?'good':'warn')+'" role="status">'+esc(S.labMessage)+'</div>':'')+(S.labCorrect||S.labReveal?'<div class="say good"><b>Reference answer</b><p>'+esc(q.answer)+'</p></div>':'')+
    '<div class="row">'+(S.labCorrect?'<button class="btn primary" data-act="next-lab">Next case →</button>':'<button class="btn" data-act="reveal-lab">Show reference answer</button>')+'<button class="btn" data-act="workshop">Explore 3D workshop (optional)</button></div></section><section class="panel stack"><h2>Engineer tools</h2><p>Use the suggested tool when helpful, or try any tool. You do not need to use a tool to solve the case.</p><button class="btn primary" data-act="lab-tool" data-id="'+t.tool+'">Open '+esc(Lab.tools[t.tool].name)+'</button>'+toolPanel()+toolbox()+'</section>';
  }
  function labSummary(){var pool=scope(),count=pool.filter(labDone).length;return header()+'<section class="panel stack"><h1>'+ (count===pool.length?'All cases solved!':'Practice round complete')+'</h1><h2>'+count+' / '+pool.length+' engineer cases solved</h2><p>Skipped or missed cases stay available. Your solved cases are saved on this browser.</p><div class="row"><button class="btn primary" data-act="all-labs">Continue remaining cases</button><button class="btn" data-act="replay-labs">Replay all 90</button><button class="btn" data-act="academy">Question library</button><button class="btn" data-act="home">Home</button></div></section>';}
  function toolRoom(){return header()+'<section class="panel stack"><h1>Engineer workbench</h1><p>Try any of the local tools without starting a question or a repair.</p><button class="btn" data-act="home">Home</button>'+toolPanel()+toolbox()+'</section>';}
  function academy() {
    var bank=filteredBank(), all=academyBank();
    var h=header()+'<section class="panel stack"><p class="eyebrow">Engineer Academy</p><h1>Question library</h1><p class="lede">'+esc(progressText())+'</p><progress max="'+all.length+'" value="'+all.filter(labDone).length+'" aria-label="Engineer cases solved"></progress><p>Play any case directly, try an optional engineering tool, or reveal its reference answer. Practice at your own pace.</p>'+
      '<div class="row"><button class="btn primary" data-act="filtered-labs">Play all matching cases</button><button class="btn" data-act="exam-start">Exam mode</button><button class="btn" data-act="random-question">Random unsolved case</button><button class="btn" data-act="home">Back to levels</button><button class="btn" data-act="custom-entry">Custom question / 3D workshop</button></div>'+
      '<form class="academy-filter stack" data-form="filter"><label for="academy-level">Topic</label><select id="academy-level" name="level"><option value="all">All topics</option>'+Missions.list.map(function(m){return '<option value="'+esc(m.id)+'"'+(S.academyLevel===m.id?' selected':'')+'>'+esc(m.scenario)+'</option>';}).join('')+'</select><label for="academy-search">Search questions and answers</label><input id="academy-search" name="search" value="'+esc(S.search)+'" maxlength="160" placeholder="e.g. context recall"><button type="submit" class="btn">Apply filter</button></form><p aria-live="polite">'+bank.length+' matching questions</p></section>';
    if(!bank.length)return h+'<p class="panel">No questions match. Change or clear your filter.</p>';
    return h+'<section class="academy-cards">'+bank.map(function(q){return '<article class="panel stack academy-card"><p class="eyebrow">'+esc(q.level)+'</p><h3>'+esc(q.question)+'</h3><div class="row"><button class="btn primary" data-act="question" data-id="'+esc(q.id)+'">Play case</button>'+(labDone(q)?'<span class="tag good">Case solved</span>':'')+(S.progress.exams[q.id]===true?'<span class="tag good">Exam correct</span>':'')+'</div><details><summary>Show answer</summary><p class="say good">'+esc(q.answer)+'</p></details></article>';}).join('')+'</section>';
  }
  function examOptions(q) {
    var others=shuffle(academyBank().filter(function(o){return o.missionId===q.missionId&&o.id!==q.id&&o.answer!==q.answer;}));
    var distinct=[];others.forEach(function(o){if(distinct.indexOf(o.answer)<0)distinct.push(o.answer);});
    return shuffle([q.answer].concat(distinct.slice(0,3)));
  }
  function exam() {
    var x=S.exam, total=x.items.length, q=x.items[x.index];
    var h=header()+'<section class="panel stack"><p class="eyebrow">Engineer Academy · Exam mode</p>';
    if(!q){return h+'<h1>Exam complete</h1><h2>'+x.correct+' / '+total+' correct ('+Math.round(x.correct/total*100)+'%)</h2><p>Review missed questions or play them in the pipeline.</p><div class="row"><button class="btn primary" data-act="academy">Question library</button>'+(x.missed.length?'<button class="btn" data-act="exam-retry">Retry missed ('+x.missed.length+')</button>':'')+'<button class="btn" data-act="home">Back to levels</button></div></section>'+x.missed.map(function(q){return '<article class="panel stack"><h3>'+esc(q.question)+'</h3><p class="say good">'+esc(q.answer)+'</p><button class="btn" data-act="question" data-id="'+esc(q.id)+'">Practice case</button></article>';}).join('');}
    return h+'<p>Question '+(x.index+1)+' / '+total+' · '+x.correct+' correct</p><progress max="'+total+'" value="'+x.index+'" aria-label="Exam progress"></progress><p class="eyebrow">'+esc(q.level)+'</p><h1 class="exam-title">'+esc(q.question)+'</h1><div class="stack">'+x.options.map(function(a,i){return '<button class="btn wide'+(x.choice!==null&&a===q.answer?' correct-option':'')+'" data-act="exam-answer" data-id="'+i+'"'+(x.choice!==null?' disabled':'')+'>'+esc(a)+'</button>';}).join('')+'</div>'+(x.choice!==null?'<div role="status" class="say '+(x.options[x.choice]===q.answer?'good':'bad')+'"><b>'+(x.options[x.choice]===q.answer?'Correct!':'Not quite.')+'</b> '+esc(q.answer)+'</div><button class="btn primary" data-act="exam-next">'+(x.index+1===total?'See results':'Next question')+'</button>':'')+'<button class="btn" data-act="academy">End exam and return to library</button></section>';
  }
  function startExam(items) {if(!items.length)return;S.exam={items:shuffle(items),index:0,correct:0,missed:[],choice:null,options:[]};S.exam.options=examOptions(S.exam.items[0]);S.screen='exam';render();}

  function worldMap(m) {
    var w=Missions.worldProfile(m);
    return '<div class="world-preview '+esc(w.kind)+'" style="--zone:'+esc(w.accent)+'"><canvas class="world-map" data-map="'+esc(m.id)+'" width="520" height="210" aria-label="'+esc(w.layoutName)+'"></canvas><div class="world-caption"><strong>'+esc(w.name)+'</strong><span>'+esc(w.layoutName)+'</span></div></div>';
  }
  function drawMaps() {
    app.querySelectorAll('canvas[data-map]').forEach(function(c){
      var m=Missions.byId(c.dataset.map);if(!m)return;var w=Missions.worldProfile(m),ctx=c.getContext('2d'),pts=m.layout.points,proj=pts.map(function(p){return [p[0]-.62*p[2],.29*p[0]+.43*p[2]-.95*p[1]];});
      var minX=Math.min.apply(null,proj.map(function(p){return p[0];})),maxX=Math.max.apply(null,proj.map(function(p){return p[0];})),minY=Math.min.apply(null,proj.map(function(p){return p[1];})),maxY=Math.max.apply(null,proj.map(function(p){return p[1];}));
      var scale=Math.min((c.width-80)/Math.max(1,maxX-minX),(c.height-62)/Math.max(1,maxY-minY)),cx=(c.width-(maxX-minX)*scale)/2,cy=(c.height-(maxY-minY)*scale)/2;
      function pos(i){return [cx+(proj[i][0]-minX)*scale,cy+(proj[i][1]-minY)*scale];}
      var grad=ctx.createLinearGradient(0,0,c.width,c.height);grad.addColorStop(0,w.background);grad.addColorStop(1,w.wall);ctx.fillStyle=grad;ctx.fillRect(0,0,c.width,c.height);
      ctx.strokeStyle=w.line;ctx.lineWidth=1;for(var j=0;j<c.width;j+=24){ctx.beginPath();ctx.moveTo(j,0);ctx.lineTo(j-100,c.height);ctx.stroke();}for(var j=0;j<c.height;j+=24){ctx.beginPath();ctx.moveTo(0,j);ctx.lineTo(c.width,j);ctx.stroke();}
      // Elevation legs and real route projected from the navigation geometry.
      pts.forEach(function(p,i){if(p[1]>0){var q=pos(i);ctx.strokeStyle=w.metal;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(q[0],q[1]);ctx.lineTo(q[0],q[1]+p[1]*.95*scale);ctx.stroke();}});
      for(var i=1;i<pts.length;i++){var a=pos(i-1),b=pos(i);ctx.lineCap='round';ctx.strokeStyle=w.metal;ctx.lineWidth=13;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.strokeStyle=w.accent;ctx.lineWidth=4;ctx.setLineDash(pts[i][1]!==pts[i-1][1]?[5,4]:[]);ctx.stroke();ctx.setLineDash([]);}
      m.layout.stationAt.forEach(function(pi,i){var pp=pos(pi);ctx.fillStyle=w.background;ctx.strokeStyle=w.accent;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(pp[0],pp[1],8,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.font='bold 10px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i+1),pp[0],pp[1]);});
    });
  }
  function conceptButton(m){var e=Missions.exhibit(m);return '<button class="btn concept-btn '+(S.conceptDone?'used':'primary')+'" data-act="concept">'+(S.conceptDone?'✓ Concept checkpoint complete':'Concept checkpoint: '+esc(e.stationName))+'</button>';}
  function ensureConcept(m){if(!S.conceptChoices.length){var c=Missions.checkpoint(m);S.conceptChoices=shuffle(c.choices.map(function(_,i){return i;}));}}
  function conceptPanel(m){
    ensureConcept(m);
    var w=Missions.worldProfile(m),e=Missions.exhibit(m),c=Missions.checkpoint(m);
    var h='<div class="stack concept-panel" style="--zone:'+esc(w.accent)+'"><p class="eyebrow">'+esc(w.name)+' · '+esc(e.stationName)+'</p><h2>'+esc(c.title)+'</h2><p class="concept-question">'+esc(m.requestText)+'</p>';
    if(S.conceptDone)return h+'<div role="status" class="say good"><b>Checkpoint cleared.</b> '+esc(c.correctExplanation||'')+' '+esc(e.answer)+'</div><div class="concept-steps">'+e.steps.map(function(t,i){return '<div><small>'+['INPUT','PROCESS','RESULT'][i]+'</small>'+esc(t)+'</div>';}).join('')+'</div><button class="btn primary" data-act="closesheet">Return to the mission</button></div>';
    h+='<p>'+esc(c.prompt)+'</p>';
    if(c.type==='order'){
      h+='<div class="concept-steps order-slots">'+[0,1,2].map(function(i){return '<div><small>'+['1 · INPUT','2 · PROCESS','3 · RESULT'][i]+'</small>'+(S.conceptOrder[i]===undefined?'Select module':esc(c.choices[S.conceptOrder[i]]))+'</div>';}).join('')+'</div>';
    }else if(c.type==='meter'){
      var total=m.request.topic.indexOf('recall')>=0?4:5;
      h+='<div class="metric-cells" aria-label="Three matching evidence items out of '+total+'">'+Array.from({length:total},function(_,i){return '<span class="'+(i<3?'hit-cell':'miss-cell')+'">'+(i<3?'✓':'×')+'</span>';}).join('')+'</div>';
    }else if(c.type==='route'){h+='<div class="route-node"><span>Request</span><i></i><span>Switch junction</span><i></i><span>Choose station</span></div>';}
    h+='<div class="stack concept-options '+esc(c.type)+'">'+S.conceptChoices.filter(function(i){return c.type!=='order'||S.conceptOrder.indexOf(i)<0;}).map(function(i){return '<button class="btn wide" data-act="concept-choice" data-id="'+i+'">'+esc(c.choices[i])+'</button>';}).join('')+'</div>';
    if(S.conceptMessage)h+='<p class="say warn" role="status">'+esc(S.conceptMessage)+'</p>';
    if(c.type==='order'&&S.conceptOrder.length)h+='<button class="btn" data-act="concept-reset">Reset modules</button>';
    return h+'</div>';
  }
  function chooseConcept(id){
    var m=mission(),c=Missions.checkpoint(m),n=Number(id);if(!Number.isInteger(n)||n<0||n>=c.choices.length||S.conceptDone)return;
    if(c.type==='order'){
      if(S.conceptOrder.indexOf(n)>=0)return;S.conceptOrder.push(n);
      if(S.conceptOrder.length===c.expected.length){S.conceptDone=S.conceptOrder.every(function(i,k){return i===c.expected[k];});if(!S.conceptDone){S.conceptOrder=[];S.conceptMessage='Not in data-flow order yet. Start with the input, then the operation, then the result.';}}
    }else{S.conceptDone=n===c.expected[0];if(!S.conceptDone)S.conceptMessage='Not the right match. Read the question and inspect another option.';}
    if(S.conceptDone)S.conceptMessage='';return render();
  }

  function home() {
    var h=header()+'<section class="lab-home stack"><p class="eyebrow">Engineer Academy</p><h1>Become the AI engineer</h1><p class="lede">Solve 90 different engineering tickets. Read the question, decide what to do, and get feedback. Use real local engineering tools or explore a 3D environment whenever you want.</p><progress max="90" value="'+academyBank().filter(labDone).length+'"></progress><p>'+esc(progressText())+'</p><div class="row"><button class="btn" data-act="home">Return to rescue missions</button><button class="btn primary" data-act="all-labs">Start / continue all 90 cases</button><button class="btn" data-act="academy">Choose a question</button><button class="btn" data-act="tools-room">Engineer workbench</button><button class="btn" data-act="notebook">Field notebook</button></div></section><p class="lede">Choose a topic below. The question library includes a separate optional 3D repair challenge for every level.</p>';
    h += '<section class="stack"><h2>Levels</h2><div class="missions">';
    Missions.list.forEach(function (m) {
      h += '<div class="panel mcard" style="--zone:'+esc(Missions.worldProfile(m).accent)+'">'+worldMap(m)+'<span class="eyebrow">' + esc(m.scenario) + '</span><h3>' + esc(m.title) + '</h3>' +
        '<p>' + esc(Missions.worldProfile(m).subtitle) + '</p><span class="stars" aria-label="' + (S.progress.stars[m.id] || 0) + ' of 3 team stars">' + starText(S.progress.stars[m.id] || 0) + '</span>' +
        '<button class="btn" data-act="topic" data-id="' + esc(m.id) + '">Choose cases</button></div>';
    });
    Missions.locked.forEach(function (m) {
      h += '<div class="panel mcard locked"><span class="eyebrow">' + esc(m.scenario) + '</span><h3>' + esc(m.title) + '</h3><p>' + esc(m.note) + '</p></div>';
    });
    return h + '</div></section>';
  }

  function card() {
    var m = mission(), c = m.card;
    return header() + '<section class="panel stack"><p class="eyebrow">Level card \u00b7 ' + esc(m.scenario) + '</p><h1>' + esc(m.title) + '</h1>' +
      worldMap(m)+'<dl class="card"><dt>About</dt><dd>' + esc(c.about) + '</dd><dt>Mission</dt><dd>' + esc(c.mission) + '</dd><dt>What to fix</dt><dd>' + esc(c.fix) + '</dd>' +
      '<dt>As a team</dt><dd>' + esc(c.team) + '</dd><dt>Solo</dt><dd>' + esc(c.solo) + '</dd><dt>Topics</dt><dd>' + esc(c.topics) + '</dd></dl>' +
      (m.guided ? '' : '<div class="stack"><h3>Difficulty</h3><div class="row" role="group" aria-label="Difficulty">' +
        Object.keys(Sim.DIFFICULTIES).map(function (k) { return '<button class="btn' + (S.progress.difficulty === k ? ' primary' : '') + '" data-act="diff" data-id="' + k + '" aria-pressed="' + (S.progress.difficulty === k) + '">' + Sim.DIFFICULTIES[k].label + '</button>'; }).join('') +
        '</div><p class="lede">' + esc(Sim.DIFFICULTIES[S.progress.difficulty].about) + ' The level and its topics stay the same.</p></div>') +
      '<div class="row"><button class="btn primary" data-act="start">Go to the pipe entrance</button><button class="btn" data-act="home">Back</button></div></section>';
  }

  function iface() {
    var m = mission();
    var base=Missions.byId(S.missionId);
    return header() + '<section class="panel stack"><p class="eyebrow">The entrance \u00b7 ' + esc(m.scenario) + '</p><h1>The question enters here</h1>' +
      '<p class="lede">' + esc(Missions.worldProfile(m).subtitle) + '</p>'+worldMap(m)+'<form class="iface" data-form="send"><label for="req">Question</label>' +
      '<select id="req" name="question">' + Missions.questionList(base).map(function(q,i){return '<option value="'+i+'"'+(!S.custom&&i===S.questionIndex?' selected':'')+'>'+esc(q.text)+'</option>';}).join('') + '<option value="custom"'+(S.custom?' selected':'')+'>Write your own question…</option></select><div class="stack" id="custom-fields"'+(S.custom?'':' hidden')+'><label for="own-question">Your question</label><input id="own-question" maxlength="240" value="'+esc(S.custom?S.custom.question:'')+'" placeholder="Type a question"><label for="own-answer">Your reference answer</label><textarea id="own-answer" maxlength="1000" rows="4" placeholder="Type the answer from your notes">'+esc(S.custom?S.custom.answer:'')+'</textarea><p class="lede">Offline custom mode uses the answer you supply; it never invents or verifies new facts.</p></div><p class="lede">Choose any authored training question or write your own. The question changes the concept exhibit and checkpoint; the level teaches its own repair scenario.</p><div class="row"><button class="btn primary" type="submit">Send the question and follow it in</button><button type="button" class="btn" data-act="academy">All questions</button><button type="button" class="btn" data-act="card">Back</button></div></form></section>';
  }

  function faultPanel(f) {
    var h = '<div class="stack"><div class="row"><span class="tag ' + f.type + '">' + (f.type === 'leak' ? 'Leak' : 'Leftover') + '</span><h2>' + esc(f.name) + '</h2>' +
      (f.status === 'fixed' ? '<span class="tag good">Fixed at the cause</span>' : f.status !== 'open' ? '<span class="tag warn">Shortcut applied</span>' : '') + '</div>';
    if (f.review) {
      h += '<h3 id="anchor-review">Review question</h3><p>' + esc(f.review.question) + '</p>';
      if (!f.review.answered) {
        h += '<div class="tools">'; f.review.options.forEach(function (op, i) { h += '<button class="btn wide" data-act="review" data-id="' + i + '">' + esc(op) + '</button>'; }); h += '</div>';
      } else {
        h += '<p class="say ' + (f.review.answered.correct ? 'good' : 'warn') + '"><b>' + (f.review.answered.correct ? 'That is it. ' : 'Not quite. ') + '</b>' + esc(f.review.answer) + '</p>';
      }
    }
    if (f.status !== 'fixed') {
      h += '<h3>1. Choose a tool</h3><div class="tools">';
      f.tools.forEach(function (t) {
        h += '<button class="btn wide' + (t.used ? ' used' : '') + '" data-act="tool" data-id="' + t.id + '">' + esc(t.label) + (t.used ? ' (used)' : '') + '<small>' + esc(t.about) + '</small></button>';
      });
      h += '</div>';
    }
    h += '<h3 id="anchor-evidence">' + (f.status === 'fixed' ? 'Evidence you gathered' : '2. Evidence') + '</h3>';
    if (!f.evidence.length) h += '<p class="ev none">Nothing yet. A repair is only offered after you have looked.</p>';
    else { h += '<ul class="plain">'; f.evidence.forEach(function (e, k) { h += '<li' + (k === f.evidence.length - 1 ? ' id="anchor-last"' : '') + ' class="ev' + (e.useful ? '' : ' none') + '"><b>' + esc(e.tool) + (e.useful ? '' : ' \u00b7 nothing useful, pressure lost') + '</b>' + esc(e.text) + '</li>'; }); h += '</ul>'; }
    if (f.clues.length) { h += '<h3>Clues from earlier attempts</h3><ul class="plain">'; f.clues.forEach(function (c) { h += '<li class="say warn">' + esc(c) + '</li>'; }); h += '</ul>'; }
    if (f.repairs.length) {
      h += '<h3>3. Choose a repair</h3><div class="tools">';
      f.repairs.forEach(function (r) { h += '<button class="btn wide" data-act="repair" data-id="' + esc(r.id) + '">' + esc(r.label) + '</button>'; });
      h += '</div>';
    }
    return h + '<div class="row"><button class="btn" data-act="select" data-id="">Back to the whole pipe</button></div></div>';
  }

  function coachFor(f, v) {
    if (f.status === 'fixed') return f.review && !f.review.answered ? 'Answer the review question below.' : 'This one is fixed at its cause. Go back to the whole pipe.';
    if (f.status !== 'open') return 'A shortcut is in place here. The rerun at the deploy gate will show whether it holds.';
    if (!f.evidence.length) return 'Choose a tool. Think about what kind of fault this is before you pick.';
    if (!f.evidence.some(function (e) { return e.useful; })) return 'That tool showed nothing useful here. Try a different one.';
    return 'You have evidence. Choose the repair that removes the cause, not the one that only hides it.';
  }

  function overviewPanel(m, v) {
    return '<div class="stack"><h2>The job</h2><p>' + esc(m.ticket) + '</p>' +
      '<p class="say ' + (v.answer.bad === null ? '' : v.answer.bad ? 'bad' : 'good') + '">What comes out now: <b>' + esc(v.answer.text) + '</b>' + (v.answer.bad === null ? ' Decide for yourself whether that is right.' : v.answer.bad ? ' That is not right yet.' : ' That is what should come out.') + '</p>' +
      '<p class="lede">Select a crack or a lump in the pipe to work on it. The gauges show how much of the current gets through each stretch.</p></div>';
  }

  function gatePanel(m, v) {
    var h = '<div class="stack"><h2>Deploy gate</h2><p><b>Question: </b>'+esc(m.requestText)+'</p><p class="say '+(v.answer.bad?'bad':'good')+'"><b>Pipeline answer: </b>'+esc(v.answer.text)+'</p>';
    v.checklist.forEach(function (c) { h += '<div class="check' + (c.pass ? ' pass' : '') + '"><span>' + esc(c.label) + '</span><span>' + esc(c.value) + '</span></div>'; });
    h += '<div class="check'+(S.conceptDone?' pass':'')+'"><span>Question checkpoint</span><span>'+(S.conceptDone?'Passed':S.workshop?'Optional':'Required')+'</span></div>'+conceptButton(m);
    h += '<div class="row"><button class="btn" data-act="rerun">Rerun: ' + esc(m.rerunText.charAt(0).toLowerCase() + m.rerunText.slice(1)) + '</button><button class="btn" data-act="evaluate">Run the evaluation</button>' +
      '<button class="btn primary" data-act="deploy"'+(S.conceptDone||S.workshop?'':' disabled')+'>Open the gate and deploy</button></div>';
    [['Rerun', v.rerun], ['Evaluation', v.evaluation]].forEach(function (p) {
      if (!p[1]) return;
      h += '<table class="rows"><caption class="eyebrow" style="text-align:left">' + p[0] + '</caption><tr><th>Case</th><th>Got</th><th>Expected</th><th></th></tr>';
      p[1].rows.forEach(function (r) { h += '<tr><td>' + esc(r.label) + '</td><td>' + esc(r.got) + '</td><td>' + esc(r.expected) + '</td><td>' + (r.pass ? 'pass' : 'fail') + '</td></tr>'; });
      h += '</table>';
    });
    return h + '</div>';
  }

  function pipe() {
    var m = mission(), v = S.view;
    var f = v.faults.filter(function (x) { return x.id === S.selected; })[0];
    var h = header() + '<section class="hud"><div><p class="eyebrow">' + esc(m.scenario) + '</p><h2>' + esc(m.title) + '</h2></div>' +
      '<div class="row"><span class="stat">Pressure ' + v.pressure + '</span><div class="bar" role="img" aria-label="Pressure ' + v.pressure + ' of 100"><i style="width:' + v.pressure + '%"></i></div>' +
      '<span class="stat">Coins ' + v.coins + '</span><span class="stat">' + esc(v.difficulty.label) + '</span>' + (v.difficulty.hints ? '<button class="btn" data-act="hints">Hints: ' + (S.progress.hints ? 'on' : 'off') + '</button>' : '') + '<button class="btn" data-act="card">Level card</button><button class="btn" data-act="replay">Change question (restart)</button>' + (S.flat ? '<button class="btn" data-act="flat">3D view</button>' : '') + '<button class="btn" data-act="return-lab">Leave workshop</button></div></section>';
    h += worldMap(m)+'<div class="scene">' + pipeSvg(m, v, true) + '</div><div class="row">'+conceptButton(m)+'</div>';
    h += '<div aria-live="polite" class="stack">';
    if (S.last) h += '<p class="say ' + S.last.tone + '">' + esc(S.last.text) + '</p>';
    if (v.status === 'paused') h += '<div class="note stack"><b>Pressure ran out. Nothing is lost.</b><p>' + esc(v.pauseHint || '') + '</p><div class="row"><button class="btn primary" data-act="continue">Continue</button></div></div>';
    else if (hintsOn(m, v)) h += '<p class="note"><b>Next: </b>' + esc(f ? coachFor(f, v) : v.coach) + '</p>';
    h += '</div><div class="grid2"><section class="panel">' + (S.conceptOpen?conceptPanel(m):f ? faultPanel(f) : overviewPanel(m, v)) + '</section><section class="panel">' + gatePanel(m, v) + '</section></div>';
    return h;
  }

  function done() {
    var m = mission(), v = S.view;
    var h = header() + '<section class="panel stack"><p class="eyebrow">Post-mortem \u00b7 ' + esc(m.scenario) + '</p><h1>Deployed. The pipeline is clear.</h1>' +
      '<p class="stars" aria-label="' + v.stars + ' of 3 team stars">' + starText(v.stars) + '</p>' +
      '<p><b>Question: </b>'+esc(m.requestText)+'</p><p class="say good"><b>Verified answer: </b>'+esc(v.answer.text)+'</p><p class="lede">Stars are one result for the whole team: one for deploying, two when no shortcut was used, three when every first tool was the right one and no repair was wrong. Coins earned: ' + v.coins + '.</p></section>';
    h += '<section class="grid2">';
    v.faults.forEach(function (f) {
      var data = m.faults.filter(function (x) { return x.id === f.id; })[0];
      var fix = data.repairs.filter(function (r) { return r.kind === 'fix'; })[0];
      h += '<div class="panel stack"><div class="row"><span class="tag ' + f.type + '">' + (f.type === 'leak' ? 'Leak' : 'Leftover') + '</span><h3>' + esc(f.label) + '</h3></div>' +
        '<p><b>Where: </b>between ' + esc(m.stations[f.segment]) + ' and ' + esc(m.stations[f.segment + 1]) + '.</p><p><b>The fix: </b>' + esc(fix.label) + '.</p>' +
        '<p><b>Review: </b>' + esc(data.review.question) + '</p><p class="say good">' + esc(data.review.answer) + '</p></div>';
    });
    h += '</section>';
    var got = v.keywords.filter(function (k) { return k.collected; });
    if (v.keywords.length) h += '<section class="panel stack"><h2>Keywords you met</h2><p>' + got.length + ' of ' + v.keywords.length + ' in this level: ' + esc(got.map(function (k) { return k.label; }).join(', ') || 'none yet') + '.</p></section>';
    return h + '<div class="row">'+(S.workshop?'<button class="btn primary" data-act="return-lab">Return to engineering case</button>':'')+'<button class="btn primary" data-act="home">Back to the levels</button>' + (Missions.list[Missions.list.indexOf(Missions.byId(m.id))+1] ? '<button class="btn primary" data-act="open" data-id="'+Missions.list[Missions.list.indexOf(Missions.byId(m.id))+1].id+'">Next level</button>':'') + '<button class="btn primary" data-act="next-question">Next question</button><button class="btn" data-act="replay">Change question / replay</button><button class="btn" data-act="academy">Question library</button><button class="btn" data-act="notebook">Field notebook</button></div>';
  }

  function notebook() {
    var h = header() + '<section class="stack"><p class="eyebrow">Field notebook</p><h1>Engineering keywords you have met</h1>' +
      '<p class="lede">A keyword is collected when you use it in play. This notebook is yours alone and is never compared with anyone else\'s. All five engineering workshops are available.</p><div class="kw">';
    Missions.list.forEach(function (m) {
      (m.keywords || []).forEach(function (k) {
        var have = S.progress.keywords.indexOf(k.id) >= 0;
        h += '<div class="panel stack' + (have ? '' : ' todo') + '"><span class="eyebrow">' + esc(k.section) + '</span><h3>' + esc(k.label) + '</h3><p>' + (have ? esc(k.about) : 'Not met yet. Play ' + esc(m.number || m.title) + ' to collect it.') + '</p></div>';
      });
    });
    return h + '</div><div class="row"><button class="btn" data-act="home">Back</button></div></section>';
  }

  /* ---------- the 3D world screen ---------- */
  var W3 = null;
  function can3d() {
    if (S.flat || !window.THREE || !window.World3D || !window.PipelineNav || !mission() || !mission().layout) return false;
    if (S.webgl === undefined) { try { var c = document.createElement('canvas'); S.webgl = !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { S.webgl = false; } }
    return S.webgl;
  }
  function setPrompt(text) {
    var b = document.getElementById('actbtn'); if (!b) return;
    S.prompt = text || '';
    b.textContent = S.prompt; b.hidden = !S.prompt || !!S.selected || !!S.gate || !!S.conceptOpen;
  }
  function render3d() {
    var m = mission(), v = S.view;
    if (!W3 || W3.missionId !== m.id || W3.questionKey!==m.requestText || !document.getElementById('view3d')) {
      if (W3) { W3.dispose(); W3 = null; }
      app.innerHTML = header() + '<section class="hud" id="hud"></section>' +
        '<div class="stage zone-'+esc(Missions.worldProfile(m).kind)+'" id="stage" style="--zone:'+esc(Missions.worldProfile(m).accent)+'"><div id="view3d"></div><div class="where" id="where" hidden></div>' +
        '<div class="zoom"><button class="btn" data-act="zoomin" aria-label="Zoom in">+</button><button class="btn" data-act="zoomout" aria-label="Zoom out">\u2212</button></div><div class="joy" id="joy" aria-hidden="true"><i></i></div><button class="btn primary act" id="actbtn" data-act="interact" hidden></button>' +
        '<div class="toast stack" id="toast" aria-live="polite" hidden></div><div class="sheet" id="sheet" hidden></div></div><div id="below" class="stack"></div>';
      document.body.classList.add('playing');
      try { document.getElementById('stage').scrollIntoView({ block: 'start' }); } catch (e2) {}
      try {
        W3 = window.World3D.create(document.getElementById('view3d'), m, {
          onPrompt: setPrompt,
          onView: function (name) { S.viewName = name; render(); },
          onFault: function (id) { S.conceptOpen=false; S.selected = id; S.gate = false; S.last = null; render(); },
          onGate: function () { S.conceptOpen=false; S.gate = true; S.selected = null; S.last = null; render(); },
          onConcept: function(){handle('concept');},
          onStation: function (i) { var w = document.getElementById('where'); if (!w) return; w.hidden = i < 0; if (i >= 0) w.textContent = (i === 0 ? 'Entrance: ' : i === m.stations.length - 1 ? '' : 'Station ' + i + ': ') + m.stations[i]; }
        }, document.getElementById('joy'));
        W3.missionId = m.id; W3.questionKey=m.requestText; S.viewName = 'follow';
      } catch (e) { S.flat = true; W3 = null; return render(); }
    }
    W3.update(v,S.conceptDone); W3.focus(S.selected);
    document.getElementById('hud').innerHTML = '<div><p class="eyebrow">' + esc(m.scenario) + '</p><h2>' + esc(m.title) + '</h2></div>' +
      '<div class="row"><span class="stat">Pressure ' + v.pressure + '</span><div class="bar" role="img" aria-label="Pressure ' + v.pressure + ' of 100"><i style="width:' + v.pressure + '%"></i></div>' +
      '<span class="stat">Coins ' + v.coins + '</span><span class="stat">' + esc(v.difficulty.label) + '</span><button class="btn" data-act="mapview">View: ' + ({ follow: 'Follow', high: 'High', map: 'Map' }[S.viewName || 'follow']) + '</button>' + (v.difficulty.hints ? '<button class="btn" data-act="hints">Hints: ' + (S.progress.hints ? 'on' : 'off') + '</button>' : '') +
      '<button class="btn" data-act="card">Level card</button><button class="btn" data-act="replay">Change question (restart)</button><button class="btn" data-act="return-lab">Leave workshop</button></div>';
    var f = v.faults.filter(function (x) { return x.id === S.selected; })[0], sheet = document.getElementById('sheet');
    /* Everything the player must see or press sits inside the stage, in view: the close button stays
       pinned at the top of the popup, and the result and the next step are shown with it. */
    var say = S.last ? '<p class="say ' + S.last.tone + '">' + esc(S.last.text) + '</p>' : '';
    var next = v.status === 'paused'
      ? '<div class="note stack"><b>Pressure ran out. Nothing is lost.</b><p>' + esc(v.pauseHint || '') + '</p><div class="row"><button class="btn primary" data-act="continue">Continue</button></div></div>'
      : hintsOn(m, v) ? '<p class="note"><b>Next: </b>' + esc(f ? coachFor(f, v) : v.coach) + '</p>' : '';
    var open = !!f || !!S.gate || S.conceptOpen, finished = f && f.status === 'fixed' && f.review && f.review.answered;
    sheet.hidden = !open;
    sheet.innerHTML = !open ? '' :
      '<div class="sheethead"><b>' + (S.conceptOpen?'Concept checkpoint': f ? (f.type === 'leak' ? 'Fault' : 'Blockage') : 'Deploy gate') + '</b>' +
      '<button class="btn' + (finished ? ' primary' : '') + '" data-act="closesheet">' + (finished ? 'Done. Back to the pipes' : 'Close') + '</button></div>' +
      '<div class="stack">' + say + next + (S.conceptOpen ? conceptPanel(m) : f ? faultPanel(f) : gatePanel(m, v)) + '</div>';
    /* keep the next thing to do in view: the evidence and repairs after a tool, the review after a fix */
    var anchor = !f ? null : f.status === 'fixed' ? (f.review && !f.review.answered ? sheet.querySelector('#anchor-review') : null)
      : f.evidence.length && S.last ? sheet.querySelector('#anchor-last') : null;
    if (anchor) sheet.scrollTop = Math.max(0, anchor.offsetTop - 64);
    else if (open && (S.sheetFor !== (S.conceptOpen?'concept':S.selected || 'gate') || (f && f.status === 'fixed'))) sheet.scrollTop = 0;
    S.sheetFor = open ? (S.conceptOpen?'concept':S.selected || 'gate') : null;
    var toast = document.getElementById('toast');
    toast.hidden = open || (!say && !next); toast.innerHTML = open ? '' : say + next;
    var b = '<section class="mission-brief" style="--zone:'+esc(Missions.worldProfile(m).accent)+'"><p class="eyebrow">'+esc(Missions.worldProfile(m).name)+'</p><h3>'+esc(Missions.exhibit(m).stationName)+' · '+esc(Missions.checkpoint(m).title)+'</h3><p class="say"><b>Current question: </b>'+esc(m.requestText)+'<br><b>Pipeline answer: </b>'+esc(v.answer.text)+'</p></section><div class="row quick-actions" aria-label="Accessible station controls">'+conceptButton(m) + v.faults.map(function(f){return '<button class="btn" data-act="select" data-id="'+esc(f.id)+'">'+esc(f.label)+(f.status==='fixed'?' ✓':'')+'</button>';}).join('') + '<button class="btn primary" data-act="gate">Deploy gate</button></div><p class="lede">Move with W A S D or the arrow keys, or the stick on a touch screen. Drag to turn the camera, Q and R also turn it. Press E or the yellow button to use a ladder, the lift, a fault or the gate. M or the View button switches between follow, high and map views. Scroll, or use + and \u2212, to zoom. Anything standing between the camera and you turns see-through.</p>' +
      '<div class="row"><button class="btn" data-act="flat">Use the flat view instead</button></div>';
    document.getElementById('below').innerHTML = b;
    setPrompt(S.prompt);
  }

  function render() {
    if (S.screen === 'adventure') {
      if (W3) { W3.dispose(); W3 = null; }
      document.body.classList.remove('playing');
      return window.AdventureUI.mount(app,function(screen){S.screen=screen;render();window.scrollTo(0,0);});
    }
    window.AdventureUI.unmount();
    if (S.screen === 'pipe' && can3d()) return render3d();
    if (W3) { W3.dispose(); W3 = null; }
    document.body.classList.remove('playing');
    var fn = { home: home, training:home, card: card, iface: iface, pipe: pipe, done: done, notebook: notebook, academy: academy, exam: exam, lab:labScreen, "lab-summary":labSummary, "tool-room":toolRoom }[S.screen] || home;
    app.innerHTML = fn(); drawMaps();
  }

  /* ---------- acting ---------- */
  function harvest() {
    (S.view.keywords || []).forEach(function (k) { if (k.collected && S.progress.keywords.indexOf(k.id) < 0) S.progress.keywords.push(k.id); });
    saveProgress();
  }
  function send(a, tone) {
    if (S.busy) { S.queued = a; return; } // keep the latest click instead of dropping it
    S.busy = true;
    var job;
    try { job = act(a); } catch (e) { job = Promise.resolve({ ok: false, code: 'client_error', message: 'That did not go through. Try again.' }); }
    job.then(function (r) {
      S.busy = false;
      var t = tone || (r.ok ? 'good' : 'warn');
      if (r.code === 'no_evidence' || r.code === 'wrong_repair' || r.code === 'failed' || r.code === 'gate_locked') t = 'warn';
      if (r.code === 'reviewed') t = r.correct ? 'good' : 'warn';
      S.last = { text: r.message || '', tone: t };
      harvest();
      if (S.view.status === 'deployed') {
        S.progress.stars[S.missionId] = Math.max(S.progress.stars[S.missionId] || 0, S.view.stars);
        S.progress.coins += S.view.coins; if(!S.custom){var q=academyBank().find(function(q){return q.missionId===S.missionId&&q.index===S.questionIndex;});if(q)S.progress.questions[q.id]=true;} saveProgress();
        if (W3) { // let the gate open in the world before the post-mortem
          S.selected = null; S.gate = false; render();
          return setTimeout(function () { if (S.screen === 'pipe' && S.view && S.view.status === 'deployed') { S.screen = 'done'; render(); } }, 2600);
        }
        S.screen = 'done';
      }
      render();
      if (S.queued) { var q = S.queued; S.queued = null; if (S.screen === 'pipe') send(q); }
    });
  }

  function handle(actName, id) {
    if(actName==='all-labs')return beginLabs(academyBank());
    if(actName==='replay-labs')return beginLabs(academyBank(),true);
    if(actName==='filtered-labs')return beginLabs(filteredBank());
    if(actName==='topic'){S.academyLevel=id;S.search='';S.screen='academy';render();window.scrollTo(0,0);return;}
    if(actName==='next-lab')return nextLab();
    if(actName==='lab-answer'&&S.screen==='lab'&&!S.labCorrect){var n=Number(id);if(!Number.isInteger(n)||n<0||n>2)return;S.labCorrect=n===S.labTask.correct;S.labMessage=S.labCorrect?'Correct — ticket resolved.':'Not quite. Try another action or open the suggested tool.';if(S.labCorrect){S.progress.labs[S.labQuestion.id]=true;saveProgress();}return render();}
    if(actName==='reveal-lab'){S.labReveal=true;return render();}
    if(actName==='tools-room'){S.labTool=null;S.screen='tool-room';render();window.scrollTo(0,0);return;}
    if(actName==='lab-tool')return openTool(id);
    if(actName==='tool-close'){S.labTool=null;return render();}
    if(actName==='workshop'&&S.screen==='lab'&&!S.busy){S.workshop=true;S.busy=true;startGame(S.missionId).then(function(){S.busy=false;S.screen='pipe';render();});return;}
    if(actName==='return-lab'){S.workshop=false;S.view=null;S.selected=null;S.gate=false;S.conceptOpen=false;S.screen=S.labQuestion?'lab':'home';render();window.scrollTo(0,0);return;}
    if(actName==='custom-entry'){S.workshop=false;S.labQuestion=null;S.missionId=S.academyLevel!=='all'?S.academyLevel:'practice-pipe';S.questionIndex=0;S.custom=null;S.view=null;S.screen='iface';return render();}
    if(actName==='concept'&&S.screen==='pipe'){S.conceptOpen=true;S.selected=null;S.gate=false;S.last=null;return render();}
    if(actName==='concept-choice'&&S.conceptOpen)return chooseConcept(id);
    if(actName==='concept-reset'&&S.conceptOpen){S.conceptOrder=[];S.conceptMessage='';return render();}
    if(actName==='deploy'&&!S.conceptDone&&!S.workshop){S.conceptOpen=true;S.gate=false;S.selected=null;return render();}

    if (actName === 'academy') { if(S.busy)return; S.screen='academy';render();window.scrollTo(0,0);return; }
    if (actName === 'question') {S.labPool=filteredBank();S.labReplay=false;S.labSeen=[];return startQuestion(academyBank().find(function(q){return q.id===id;}));}
    if (actName === 'random-question') {var pool=filteredBank();S.labPool=pool;S.labReplay=false;S.labSeen=[];return startQuestion(shuffle(pool.filter(function(q){return !labDone(q);}))[0]||shuffle(pool)[0]);}
    if (actName === 'next-question') {S.labPool=academyBank();S.labReplay=false;S.labSeen=[];var bank=academyBank(),i=bank.findIndex(function(q){return q.missionId===S.missionId&&q.index===S.questionIndex;});return startQuestion(bank[(i+1)%bank.length]);}
    if (actName === 'exam-start') return startExam(filteredBank());
    if (actName === 'exam-retry') return startExam(S.exam.missed);
    if (actName === 'exam-answer' && S.screen==='exam' && S.exam.choice===null) {var x=S.exam,n=Number(id),q=x.items[x.index];if(!q||!Number.isInteger(n)||n<0||n>=x.options.length)return;x.choice=n;var correct=x.options[n]===q.answer;if(correct)x.correct++;else x.missed.push(q);S.progress.exams[q.id]=correct;saveProgress();return render();}
    if (actName === 'exam-next' && S.screen==='exam' && S.exam.choice!==null) {var x=S.exam;x.index++;x.choice=null;if(x.items[x.index])x.options=examOptions(x.items[x.index]);return render();}
    if (actName === 'home') { if (S.busy) return; S.screen = 'adventure'; return render(); }
    if (actName === 'notebook') { S.screen = 'notebook'; return render(); }
    if (actName === 'open' && Missions.byId(id)) { S.questionIndex = 0; S.custom=null; S.view = null; S.selected = null; S.gate = false; S.missionId = id; S.screen = 'card'; return render(); }
    if (actName === 'card') { S.screen = 'card'; return render(); }
    if (actName === 'start') {
      if (S.view && S.view.missionId === S.missionId && S.view.status !== 'deployed' && S.view.difficulty.id === wantDiff()) { S.screen = 'pipe'; return render(); }
      S.screen = 'iface'; return render();
    }
    if (actName === 'replay') { S.conceptOpen=false; S.view = null; S.screen = 'iface'; return render(); }
    if (actName === 'hints') { S.progress.hints = !S.progress.hints; saveProgress(); return render(); }
    if (actName === 'select') { S.conceptOpen=false; S.selected = id || null; S.gate = false; S.last = null; return render(); }
    if (actName === 'gate') { S.conceptOpen=false; S.gate = true; S.selected = null; S.last = null; return render(); }
    if (actName === 'closegate' || actName === 'closesheet') { S.conceptOpen=false; S.gate = false; S.selected = null; return render(); }
    if (actName === 'interact') { if (W3) W3.interact(); return; }
    if (actName === 'mapview') { if (W3) { S.viewName = W3.cycleView(); render(); } return; }
    if (actName === 'zoomin' || actName === 'zoomout') { if (W3) W3.zoom(actName === 'zoomin' ? 0.8 : 1.25); return; }
    if (actName === 'diff') { if (Sim.DIFFICULTIES[id]) { S.progress.difficulty = id; saveProgress(); } return render(); }
    if (actName === 'flat') { S.conceptOpen=false; S.flat = !S.flat; S.selected = null; S.gate = false; return render(); }
    if (actName === 'tool') return send({ type: 'tool', faultId: S.selected, toolId: id });
    if (actName === 'repair') return send({ type: 'repair', faultId: S.selected, repairId: id });
    if (actName === 'review') return send({ type: 'review', faultId: S.selected, option: Number(id) });
    if (actName === 'rerun' || actName === 'evaluate' || actName === 'deploy' || actName === 'continue') return send({ type: actName });
  }

  app.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (el && !el.disabled && app.contains(el)) { e.preventDefault(); handle(el.getAttribute('data-act'), el.getAttribute('data-id')); }
  });
  app.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('hit')) {
      e.preventDefault(); handle('select', e.target.getAttribute('data-id'));
    }
  });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && S.screen === 'pipe' && (S.selected || S.gate || S.conceptOpen)) { e.preventDefault(); handle('closesheet'); }
  });
  app.addEventListener('change',function(e){if(e.target.id==='req'){var f=document.getElementById('custom-fields'),active=e.target.value==='custom';f.hidden=!active;document.getElementById('own-question').required=active;document.getElementById('own-answer').required=active;}});
  app.addEventListener('submit', function (e) {
    e.preventDefault();
    if(e.target.getAttribute('data-form')==='lab-tool'&&(S.screen==='lab'||S.screen==='tool-room')){S.toolA=document.getElementById('tool-a').value;S.toolB=document.getElementById('tool-b').value;S.toolResult=Lab.run(S.labTool,S.toolA,S.toolB);var old=document.querySelector('.tool-output');if(old)old.textContent=S.toolResult;return;}
    if(S.screen==='academy'&&e.target.getAttribute('data-form')==='filter'){S.academyLevel=document.getElementById('academy-level').value;S.search=document.getElementById('academy-search').value.trim();return render();}
    if (S.busy || S.screen !== 'iface' || e.target.getAttribute('data-form') !== 'send') return;
    var selectedValue=document.getElementById('req').value;
    if(selectedValue==='custom'){var q=document.getElementById('own-question').value.trim(),a=document.getElementById('own-answer').value.trim();if(!q||!a){document.getElementById(!q?'own-question':'own-answer').focus();return;}S.custom={question:q,answer:a};S.questionIndex=0;}
    else {S.custom=null;S.questionIndex=Number(selectedValue)||0;}
    S.busy = true;
    startGame(S.missionId).then(function () { S.busy = false; S.selected = null; S.gate = false; S.prompt = ''; S.screen = 'pipe'; render(); });
  });

  window.PipelineRescue = { world: function () { return W3; }, state: function () { return S; } }; // for checks
  render();
  detect().then(function () { var mode=app.querySelector('.mode'); if(mode && S.screen==='home'){mode.textContent=S.online?'Connected to the local server':'Offline solo mode: this browser runs the rules';mode.classList.toggle('off',!S.online);} });
})();
