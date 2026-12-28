/* The 3D pipe world. Real geometry built from the level's layout: glass pipes with blue and
   gold rings, curved elbows, hub junctions, walkways inside the pipes, ladders, a lift,
   moving water, leaks, leftovers, valves and the deploy gate.
   It draws what the rules engine reports and never decides anything about the game. */
(function (root) {
  'use strict';
  var THREE = root.THREE, Nav = root.PipelineNav;
  var R = 1.7, RV = 1.25, RB = 2.3, HUB = 2.5, GROUND = -3.2, SPEED = 4.4, CLIMB = 2.6;
  var COL = { glass: 0xcdefff, blue: 0x1d5a86, gold: 0xe0a93c, grate: 0x2b3140, water: 0x18d9d0, sun: 0xffd23f, suit: 0xff7a1a,
    stone: 0x3b3654, wall: 0x2b2447, bad: 0xff3b5c, good: 0x8cff3c, lump: 0x8a5a2b, ink: 0x0b0618 };

  function V(p) { return new THREE.Vector3(p.x, p.y, p.z); }
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  }

  function create(host, mission, cb, joyEl) {
    var nav = Nav.build(mission.layout), disposed = false, raf = 0, clock = new THREE.Clock();
    var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', 'The 3D pipe world');
    renderer.domElement.style.touchAction = 'none';

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0719);
    scene.fog = new THREE.Fog(0x0c0719, 34, 105);
    var camera = new THREE.PerspectiveCamera(55, 1, 0.1, 220);

    var M = {
      glass: new THREE.MeshPhysicalMaterial({ color: COL.glass, transparent: true, opacity: 0.13, roughness: 0.04, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
      blue: new THREE.MeshStandardMaterial({ color: COL.blue, metalness: 0.75, roughness: 0.35 }),
      gold: new THREE.MeshStandardMaterial({ color: COL.gold, metalness: 0.9, roughness: 0.28 }),
      stone: new THREE.MeshStandardMaterial({ color: COL.stone, roughness: 0.95 }),
      yellow: new THREE.MeshStandardMaterial({ color: COL.sun, metalness: 0.4, roughness: 0.45 }),
      suit: new THREE.MeshStandardMaterial({ color: COL.suit, roughness: 0.7 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x20263a, roughness: 0.8 }),
      red: new THREE.MeshStandardMaterial({ color: COL.bad, emissive: COL.bad, emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.4 }),
      lump: new THREE.MeshStandardMaterial({ color: COL.lump, roughness: 1, flatShading: true })
    };
    var grateTex = canvasTex(128, 256, function (c, w, h) {
      c.fillStyle = '#262c3a'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#12161f'; for (var y = 4; y < h; y += 12) for (var x = 4; x < w; x += 12) c.fillRect(x, y, 6, 6);
      c.strokeStyle = '#ffd23f'; c.lineWidth = 12; c.lineJoin = 'miter';
      [120, 160].forEach(function (y) { c.beginPath(); c.moveTo(34, y); c.lineTo(64, y + 30); c.lineTo(94, y); c.stroke(); });
      c.fillStyle = '#e0a93c'; c.fillRect(0, 0, 6, h); c.fillRect(w - 6, 0, 6, h);
    });
    grateTex.wrapS = grateTex.wrapT = THREE.RepeatWrapping;
    var waterImg = canvasTex(128, 128, function (c, w, h) {
      c.fillStyle = '#0fb6c4'; c.fillRect(0, 0, w, h);
      for (var i = 0; i < 46; i++) { c.strokeStyle = 'rgba(210,255,255,' + (0.25 + Math.random() * 0.5) + ')'; c.lineWidth = 2 + Math.random() * 3;
        var x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 10, y + 14, x - 4, y + 30); c.stroke(); }
    });

    var dropTex = canvasTex(32, 32, function (c) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(16, 16, 13, 0, Math.PI * 2); c.fill(); });
    var world = new THREE.Group(); scene.add(world);
    var segWater = [], spin = [], pulses = [], signs = [], occluders = [], ray = new THREE.Raycaster(), anim = { t: 0, scale: 1 };

    function tube(a, b, r, mat) {
      var d = b.clone().sub(a), len = d.length();
      var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 28, 1, true), mat);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      world.add(m); return m;
    }
    function ring(at, dir, r) {
      var g = new THREE.Group();
      var a = new THREE.Mesh(new THREE.TorusGeometry(r + 0.04, 0.2, 10, 40), M.blue); a.castShadow = true; g.add(a);
      var b1 = new THREE.Mesh(new THREE.TorusGeometry(r + 0.06, 0.07, 8, 40), M.gold); b1.position.z = 0.2; g.add(b1);
      var b2 = b1.clone(); b2.position.z = -0.2; g.add(b2);
      for (var k = 0; k < 8; k++) {
        var bolt = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), M.gold), an = k / 8 * Math.PI * 2;
        bolt.position.set(Math.cos(an) * (r + 0.24), Math.sin(an) * (r + 0.24), 0); g.add(bolt);
      }
      g.position.copy(at); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
      world.add(g); return g;
    }
    function pillar(p, w) {
      var h = p.y - GROUND - 0.6; if (h < 0.4) return;
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), M.stone.clone());
      m.position.set(p.x, GROUND + h / 2, p.z); m.castShadow = true; m.receiveShadow = true; world.add(m); occluders.push(m);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.35, w + 0.5), M.stone.clone()); cap.position.set(p.x, p.y - 0.75, p.z); world.add(cap); occluders.push(cap);
    }
    function flat(a, b, width, y, mat) {
      var d = b.clone().sub(a), len = d.length();
      var m = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, len), mat);
      m.position.copy(a).addScaledVector(d, 0.5); m.position.y = y; m.lookAt(b.x, y, b.z);
      world.add(m); return m;
    }
    function sign(text, w, h) {
      var t = canvasTex(256, 96, function (c, cw, ch) {
        c.fillStyle = '#c9952f'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#f0c45a'; c.fillRect(6, 6, cw - 12, ch - 12);
        c.fillStyle = '#1a1206'; c.font = '700 44px Bangers, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(text.toUpperCase(), cw / 2, ch / 2 + 3, cw - 24);
      });
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true })); s.scale.set(w, h, 1); return s;
    }
    function capsule(text, bad) {
      var t = canvasTex(256, 64, function (c, cw, ch) {
        c.fillStyle = '#0b0618'; roundRect(c, 0, 0, cw, ch, 30); c.fill();
        c.fillStyle = bad ? '#ffd9e0' : '#ffffff'; roundRect(c, 5, 5, cw - 10, ch - 10, 26); c.fill();
        c.fillStyle = bad ? '#5a0618' : '#150a2b'; c.font = '700 30px Rubik, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(text + (bad ? ' \u2715' : ''), cw / 2, ch / 2 + 2, cw - 30);
      });
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); s.scale.set(2.1, 0.52, 1); return s;
    }
    function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

    /* ---------- the room: ground, two walls, graffiti ---------- */
    var box = new THREE.Box3(); nav.pts.forEach(function (p) { box.expandByPoint(V(p)); });
    var centre = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: 0x2a2548, roughness: 0.85, metalness: 0.1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(centre.x, GROUND, centre.z); ground.receiveShadow = true; world.add(ground);
    function wallTex(lines) {
      return canvasTex(1024, 512, function (c, w, h) {
        c.fillStyle = '#3a3166'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#2a2350'; c.lineWidth = 4;
        for (var y = 0; y < h; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (var x = (y / 48 % 2) * 64; x < w; x += 128) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 48); c.stroke(); } }
        lines.forEach(function (l) {
          c.save(); c.translate(l.x, l.y); c.rotate(l.rot || 0);
          c.font = l.font; c.textAlign = 'left'; c.lineJoin = 'round';
          if (l.stroke) { c.strokeStyle = l.stroke; c.lineWidth = l.lw || 10; c.strokeText(l.text, 0, 0); }
          c.fillStyle = l.fill; c.fillText(l.text, 0, 0);
          if (l.drip) { c.fillRect(30, 6, 9, 46); c.fillRect(150, 6, 7, 70); c.fillRect(260, 6, 8, 34); }
          c.restore();
        });
        c.save(); c.translate(60, h - 70);
        for (var k = 0; k < 9; k++) { c.fillStyle = k % 2 ? '#0b0618' : '#ffd23f'; c.beginPath(); c.moveTo(k * 44, 0); c.lineTo(k * 44 + 44, 0); c.lineTo(k * 44 + 26, 34); c.lineTo(k * 44 - 18, 34); c.fill(); }
        c.restore();
      });
    }
    var tagA = mission.tag || 'PIPE', tags = mission.wallTags || [];
    function wallA() { return wallTex([
      { text: tagA, x: 70, y: 210, font: '190px "Rubik Wet Paint", Impact, sans-serif', fill: '#ff3fa4', stroke: '#b6ff3c', lw: 12, rot: -0.06, drip: true },
      { text: 'MAINTENANCE', x: 80, y: 310, font: '70px Bangers, Impact, sans-serif', fill: '#d8d3ea' },
      { text: tags[0] || '', x: 620, y: 150, font: '64px "Permanent Marker", cursive', fill: '#37e0ff', rot: 0.05 },
      { text: tags[1] || '', x: 660, y: 300, font: '64px "Permanent Marker", cursive', fill: '#b6ff3c', rot: -0.06 }]); }
    function wallB() { return wallTex([
      { text: 'AI PIPELINE', x: 70, y: 170, font: '120px Bangers, Impact, sans-serif', fill: '#d8d3ea' },
      { text: 'RESCUE', x: 70, y: 300, font: '150px "Rubik Wet Paint", Impact, sans-serif', fill: '#ff3fa4', stroke: '#0b0618', lw: 10, rot: -0.03, drip: true },
      { text: tags[2] || '', x: 640, y: 160, font: '64px "Permanent Marker", cursive', fill: '#ffd23f', rot: -0.05 },
      { text: tags[3] || '', x: 660, y: 320, font: '64px "Permanent Marker", cursive', fill: '#37e0ff', rot: 0.06 }]); }
    var wallH = size.y + 22, wallW = Math.max(size.x, size.z) + 44;
    var matA = new THREE.MeshStandardMaterial({ map: wallA(), roughness: 0.95 }), matB = new THREE.MeshStandardMaterial({ map: wallB(), roughness: 0.95 });
    var wA = new THREE.Mesh(new THREE.PlaneGeometry(wallW, wallH), matA); wA.position.set(centre.x, GROUND + wallH / 2, box.min.z - 9); wA.receiveShadow = true; world.add(wA); occluders.push(wA);
    var wB = new THREE.Mesh(new THREE.PlaneGeometry(wallW, wallH), matB); wB.rotation.y = Math.PI / 2; wB.position.set(box.min.x - 9, GROUND + wallH / 2, centre.z); wB.receiveShadow = true; world.add(wB); occluders.push(wB);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (disposed) return; matA.map = wallA(); matB.map = wallB(); matA.needsUpdate = matB.needsUpdate = true; });

    scene.add(new THREE.HemisphereLight(0xa99bff, 0x2a1f4a, 1.15));
    var sun = new THREE.DirectionalLight(0xffd9a0, 1.5);
    sun.position.set(centre.x + 22, box.max.y + 34, centre.z + 26); sun.target.position.copy(centre); scene.add(sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    var sc = sun.shadow.camera, ext = Math.max(size.x, size.z) / 2 + 14; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 140;
    scene.add(sun);
    var glow = new THREE.PointLight(0x18d9d0, 2.2, 80); glow.position.set(centre.x, GROUND + 2, centre.z); scene.add(glow);

    /* ---------- pipes from the layout ---------- */
    var UP = new THREE.Vector3(0, 1, 0), stationPoint = {};
    nav.stations.forEach(function (s) { stationPoint[s.point] = s; });
    function kindAt(i) { // what joins the pipes at polyline point i
      if (stationPoint[i]) return 'station';
      var before = nav.edges[i - 1], after = nav.edges[i];
      if (before && after && before.kind === 'walk' && after.kind === 'walk') return 'elbow';
      return 'hub';
    }
    function trim(i) { var k = kindAt(i); return k === 'station' ? HUB - 0.35 : k === 'elbow' ? RB : 1.7; }

    nav.edges.forEach(function (e) {
      var a = V(e.a), b = V(e.b);
      if (e.kind === 'walk') {
        var d = b.clone().sub(a).normalize(), lift = new THREE.Vector3(0, 1, 0);
        var A = a.clone().addScaledVector(d, trim(e.i)).add(lift), B = b.clone().addScaledVector(d, -trim(e.i + 1)).add(lift);
        tube(A, B, R, M.glass);
        ring(A, d, R); ring(B, d, R);
        var len = A.distanceTo(B), n = Math.floor(len / 5);
        for (var k = 1; k <= n; k++) { var rr = new THREE.Mesh(new THREE.TorusGeometry(R + 0.02, 0.06, 6, 36), M.gold); rr.position.copy(A).addScaledVector(d, len * k / (n + 1)); rr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); world.add(rr); }
        var gt = grateTex.clone(); gt.needsUpdate = true; gt.repeat.set(1, a.distanceTo(b) / 3);
        var walk = flat(a, b, 1.5, a.y - 0.04, new THREE.MeshStandardMaterial({ map: gt, metalness: 0.5, roughness: 0.6 })); walk.receiveShadow = true; walk.castShadow = true; occluders.push(walk);
        var wt = waterImg.clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(1, a.distanceTo(b) / 4);
        var wm = new THREE.MeshStandardMaterial({ map: wt, color: 0xffffff, emissive: COL.water, emissiveIntensity: 0.8, transparent: true, opacity: 0.85, roughness: 0.2 });
        flat(a, b, 2.3, a.y - 0.42, wm);
        segWater.push({ seg: e.seg, mat: wm, tex: wt, speed: 1 });
      } else {
        var lo = V(e.lo), hi = V(e.hi);
        tube(lo.clone().setY(lo.y + 1.6), hi.clone().setY(hi.y + 0.4), RV, M.glass);
        ring(lo.clone().setY(lo.y + 3.3), UP, RV); ring(hi.clone().setY(hi.y - 0.9), UP, RV);
        if (e.kind === 'ladder') {
          [-0.28, 0.28].forEach(function (o) { var rail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, hi.y - lo.y + 1.2, 8), M.yellow); rail.position.set(lo.x + o, (lo.y + hi.y) / 2 + 0.6, lo.z - 0.55); rail.castShadow = true; world.add(rail); });
          for (var y = lo.y + 0.35; y < hi.y + 1.1; y += 0.42) { var rung = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.05), M.yellow); rung.position.set(lo.x, y, lo.z - 0.55); world.add(rung); }
        } else {
          var plat = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 28), M.gold); plat.position.set(lo.x, lo.y + 0.02, lo.z); plat.castShadow = true; world.add(plat);
          var post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, hi.y - lo.y + 2.2, 8), M.blue); post.position.set(lo.x + 1.0, (lo.y + hi.y) / 2 + 1.1, lo.z); world.add(post);
          e.platform = plat;
        }
      }
    });

    nav.pts.forEach(function (p, i) {
      var at = V(p), k = kindAt(i);
      if (!nav.pts.some(function (q) { return q !== p && q.x === p.x && q.z === p.z && q.y < p.y; })) pillar(p, k === 'station' ? 1.0 : 0.75);
      var pad = new THREE.Mesh(new THREE.CylinderGeometry(k === 'station' ? 2.0 : 1.45, k === 'station' ? 2.0 : 1.45, 0.12, 32), new THREE.MeshStandardMaterial({ color: 0x2b3140, metalness: 0.6, roughness: 0.5 }));
      pad.position.set(p.x, p.y - 0.05, p.z); pad.receiveShadow = true; world.add(pad); occluders.push(pad);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(k === 'station' ? 2.0 : 1.45, 0.07, 8, 40), M.gold); rim.rotation.x = Math.PI / 2; rim.position.set(p.x, p.y + 0.02, p.z); world.add(rim);
      var pool = new THREE.Mesh(new THREE.CylinderGeometry(k === 'station' ? 2.25 : 1.6, k === 'station' ? 2.25 : 1.6, 0.04, 32), new THREE.MeshStandardMaterial({ color: COL.water, emissive: COL.water, emissiveIntensity: 0.55, transparent: true, opacity: 0.6 }));
      pool.position.set(p.x, p.y - 0.42, p.z); world.add(pool);
      if (k === 'elbow') {
        var d1 = V(nav.edges[i - 1].b).sub(V(nav.edges[i - 1].a)).normalize(), d2 = V(nav.edges[i].b).sub(V(nav.edges[i].a)).normalize();
        var c0 = at.clone().addScaledVector(d1, -RB).add(UP), c2 = at.clone().addScaledVector(d2, RB).add(UP), c1 = at.clone().add(UP);
        world.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(c0, c1, c2), 18, R, 28, false), M.glass));
      } else {
        var r = k === 'station' ? HUB : 2.0;
        var hub = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), M.glass); hub.position.set(p.x, p.y + 1.1, p.z); world.add(hub);
        var eq = new THREE.Mesh(new THREE.TorusGeometry(r + 0.03, 0.12, 8, 48), M.blue); eq.rotation.x = Math.PI / 2; eq.position.copy(hub.position); eq.position.y = p.y + 2.6; eq.scale.setScalar(0.72); world.add(eq);
      }
      if (k === 'station') {
        var s = stationPoint[i], label = sign(mission.stations[s.index], 2.6, 0.95); label.position.set(p.x, p.y + 3.25, p.z); world.add(label); signs.push(label);
        if (s.index % 2 === 0) { var lamp = new THREE.PointLight(0xffb45a, 3.2, 18); lamp.position.set(p.x, p.y + 2.3, p.z); scene.add(lamp); }
        var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); bulb.position.set(p.x, p.y + 2.55, p.z); world.add(bulb);
      }
    });

    /* pump beside the first station, gate at the last */
    var p0 = nav.stations[0].p, pump = new THREE.Group();
    var body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.6), M.yellow.clone()); body.position.y = 0.75; body.castShadow = true; pump.add(body); occluders.push(body);
    var fan = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.25, 6), M.blue); fan.rotation.z = Math.PI / 2; fan.position.set(1.25, 0.8, 0); pump.add(fan);
    var pl = sign((mission.tag || 'PIPE') + ' pump', 2.0, 0.7); pl.position.set(0, 2.0, 0); pump.add(pl);
    pump.position.set(p0.x + 3.6, p0.y - 0.5, p0.z + 1.2); world.add(pump); spin.push({ o: fan, axis: 'x', rate: 3 });

    var last = nav.stations[nav.stations.length - 1].p, gate = new THREE.Group(), bars = [];
    var gateMat = new THREE.MeshStandardMaterial({ color: COL.bad, emissive: COL.bad, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.4 });
    var gring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.28, 12, 48), gateMat); gring.position.y = 1.6; gate.add(gring);
    for (var gb = -2; gb <= 2; gb++) { var bar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.6, 8), gateMat); bar.position.set(gb * 0.72, 1.6, 0); gate.add(bar); bars.push(bar); }
    var lastEdge = nav.edges[nav.edges.length - 1], gd = V(lastEdge.b).sub(V(lastEdge.a)).normalize();
    gate.position.set(last.x + gd.x * 2.2, last.y, last.z + gd.z * 2.2); gate.lookAt(last.x, last.y, last.z); world.add(gate);

    /* ---------- faults as physical things ---------- */
    var faultObj = {};
    mission.faults.forEach(function (f) {
      var s = Nav.faultSpot(nav, f.segment); if (!s) return;
      var lat = new THREE.Vector3(-s.dz, 0, s.dx), at = new THREE.Vector3(s.x, s.y, s.z), o = { fault: f, at: at, lat: lat, status: 'open', fx: 0 };
      var mark = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 8, 36), new THREE.MeshBasicMaterial({ color: f.type === 'leak' ? COL.bad : COL.sun }));
      mark.rotation.x = Math.PI / 2; mark.position.copy(at).setY(at.y + 0.06); world.add(mark); o.mark = mark; pulses.push(mark);
      if (f.type === 'leak') {
        o.origin = at.clone().addScaledVector(lat, 1.15).setY(at.y + 2.25);
        var crack = new THREE.Group();
        [[0, 0, 0.5, 0.4], [0.2, 0.15, 0.45, -0.7], [-0.15, -0.1, 0.4, 1.2], [0.05, -0.25, 0.35, -0.2]].forEach(function (c) {
          var l = new THREE.Mesh(new THREE.BoxGeometry(c[2], 0.05, 0.05), new THREE.MeshBasicMaterial({ color: COL.bad })); l.position.set(c[0], c[1], 0); l.rotation.z = c[3]; crack.add(l); });
        crack.position.copy(o.origin); crack.lookAt(o.origin.clone().add(lat).setY(o.origin.y + 0.9)); world.add(crack); o.crack = crack;
        var N = 110, pos = new Float32Array(N * 3), vel = [];
        for (var k = 0; k < N; k++) vel.push({ life: Math.random() * 1.2, v: new THREE.Vector3() });
        var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        var spray = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9ff6ff, size: 0.2, map: dropTex, alphaTest: 0.2, transparent: true, opacity: 0.95, depthWrite: false }));
        spray.frustumCulled = false; world.add(spray); o.spray = spray; o.vel = vel;
        var valve = new THREE.Group(), wheel = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 24), M.red.clone()); valve.add(wheel);
        [0, Math.PI / 2].forEach(function (an) { var sp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), wheel.material); sp.rotation.z = an; valve.add(sp); });
        valve.position.copy(at).addScaledVector(lat, -1.95).setY(at.y + 1.3); valve.lookAt(valve.position.clone().addScaledVector(lat, -1)); world.add(valve); o.valve = valve; o.valveMat = wheel.material;
        var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), M.gold); stem.position.copy(valve.position).addScaledVector(lat, 0.2); stem.quaternion.setFromUnitVectors(UP, lat); world.add(stem);
      } else {
        var lump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), M.lump); lump.position.copy(at).addScaledVector(lat, 0.25).setY(at.y + 0.55); lump.scale.set(1, 0.85, 1.1); lump.castShadow = true; world.add(lump); o.lump = lump;
        var tag = capsule(f.label, true); tag.position.copy(at).setY(at.y + 1.75); world.add(tag); o.tag = tag;
      }
      /* close-up camera: look from whichever side of the pipe has more room */
      o.viewYaw = [1, -1].map(function (side) {
        var yaw = Math.atan2(lat.x * side, lat.z * side) + 0.45 * side, cx = at.x + Math.sin(yaw) * 5.4, cz = at.z + Math.cos(yaw) * 5.4, room = Infinity;
        nav.pts.forEach(function (q) { room = Math.min(room, Math.sqrt(Math.pow(q.x - cx, 2) + Math.pow(q.z - cz, 2))); });
        return { yaw: yaw, room: room };
      }).sort(function (x, y) { return y.room - x.room; })[0].yaw;
      faultObj[f.id] = o;
    });

    /* ---------- the engineer ---------- */
    var player = new THREE.Group();
    (function () {
      var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.62, 12), M.suit); torso.position.y = 0.92; player.add(torso);
      var stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.07, 12), new THREE.MeshStandardMaterial({ color: 0xe8e8e8, emissive: 0x555555 })); stripe.position.y = 0.8; player.add(stripe);
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshStandardMaterial({ color: 0xe9b58c, roughness: 0.8 })); head.position.y = 1.4; player.add(head);
      var hat = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.yellow); hat.position.y = 1.44; player.add(hat);
      var brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 14), M.yellow); brim.position.y = 1.45; player.add(brim);
      var pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.2), M.dark); pack.position.set(0, 0.98, -0.3); player.add(pack);
      player.userData.legs = [-0.13, 0.13].map(function (x) { var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 8), M.suit); leg.position.set(x, 0.32, 0); player.add(leg); return leg; });
      player.userData.arms = [-0.36, 0.36].map(function (x) { var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.5, 8), M.suit); arm.position.set(x, 0.95, 0); player.add(arm); return arm; });
      player.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    })();
    scene.add(player);
    var first = nav.pts[0], second = nav.pts[1];
    var P = { x: first.x, y: first.y, z: first.z, heading: Math.atan2(second.x - first.x, second.z - first.z), mode: 'walk', vert: null, ride: null, step: 0 };

    /* ---------- camera ---------- */
    var cam = { yaw: P.heading + Math.PI, pitch: 0.42, dist: 8, mode: 'follow', zoom: 1, focus: null, lastDrag: -10, pos: new THREE.Vector3(), look: new THREE.Vector3() };
    function angleTo(a, b) { var d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

    /* ---------- input ---------- */
    var keys = {}, joy = { x: 0, y: 0, id: null }, drag = null, near = null, lastPrompt = '', view = null, capsules = [], gateOpen = false, gateReady = false, stationShown = -1;
    function typing() { var t = document.activeElement && document.activeElement.tagName; return t === 'INPUT' || t === 'TEXTAREA'; }
    function onKey(e) {
      if (typing() || cam.focus) return;
      var k = e.key.length === 1 ? e.key.toLowerCase() : e.key, down = e.type === 'keydown';
      if (['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'q', 'r'].indexOf(k) >= 0) { keys[k] = down; e.preventDefault(); }
      if (down && !e.repeat && (k === 'e' || k === ' ')) { if (document.activeElement && document.activeElement.tagName === 'BUTTON' && k === ' ') return; e.preventDefault(); interact(); }
      if (down && !e.repeat && k === 'm') { cycleView(); cb.onView && cb.onView(cam.mode); }
    }
    function onBlur() { keys = {}; }
    root.addEventListener('keydown', onKey); root.addEventListener('keyup', onKey); root.addEventListener('blur', onBlur);
    var el = renderer.domElement;
    function pd(e) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch (x) {} }
    function pm(e) { if (!drag || drag.id !== e.pointerId) return; cam.yaw -= (e.clientX - drag.x) * 0.006; cam.pitch = Math.max(0.08, Math.min(1.25, cam.pitch + (e.clientY - drag.y) * 0.005)); drag.x = e.clientX; drag.y = e.clientY; cam.lastDrag = anim.t; }
    function pu(e) { if (drag && drag.id === e.pointerId) drag = null; }
    el.addEventListener('pointerdown', pd); el.addEventListener('pointermove', pm); el.addEventListener('pointerup', pu); el.addEventListener('pointercancel', pu);
    function jd(e) { joy.id = e.pointerId; try { joyEl.setPointerCapture(e.pointerId); } catch (x) {} jm(e); e.preventDefault(); }
    function jm(e) {
      if (joy.id !== e.pointerId) return;
      var r = joyEl.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), l = Math.sqrt(x * x + y * y);
      if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y;
      if (joyEl.firstElementChild) joyEl.firstElementChild.style.transform = 'translate(' + (x * 30) + 'px,' + (y * 30) + 'px)';
    }
    function ju(e) { if (joy.id !== e.pointerId) return; joy.id = null; joy.x = joy.y = 0; if (joyEl.firstElementChild) joyEl.firstElementChild.style.transform = ''; }
    if (joyEl) { joyEl.addEventListener('pointerdown', jd); joyEl.addEventListener('pointermove', jm); joyEl.addEventListener('pointerup', ju); joyEl.addEventListener('pointercancel', ju); }

    function interact() {
      if (cam.focus || P.mode !== 'walk' || !near) return;
      if (near.type === 'vertical') {
        var e = near.edge;
        if (e.kind === 'ladder') { P.mode = 'ladder'; P.vert = e; P.x = e.a.x; P.z = e.a.z + 0.05; P.heading = Math.PI; P.y = near.end === 'bottom' ? e.lo.y + 0.03 : e.hi.y - 0.03; }
        else { P.mode = 'lift'; P.vert = e; P.ride = { t: 0, from: near.end === 'bottom' ? e.lo.y : e.hi.y, to: near.end === 'bottom' ? e.hi.y : e.lo.y }; P.x = e.a.x; P.z = e.a.z; }
      } else if (near.type === 'fault') cb.onFault && cb.onFault(near.id);
      else if (near.type === 'gate') cb.onGate && cb.onGate();
    }
    function cycleView() {
      var order = ['follow', 'high', 'map']; cam.mode = order[(order.indexOf(cam.mode) + 1) % 3];
      if (cam.mode === 'map') { cam.yaw = Math.PI / 4; cam.pitch = 0.62; } else cam.pitch = cam.mode === 'high' ? 1.0 : 0.42;
      return cam.mode;
    }
    function zoom(f) { cam.zoom = Math.max(0.5, Math.min(2, cam.zoom * f)); }
    function onWheel(e) { e.preventDefault(); zoom(e.deltaY > 0 ? 1.12 : 0.89); }
    el.addEventListener('wheel', onWheel, { passive: false });

    function findNear() {
      if (P.mode !== 'walk') return null;
      var v = Nav.nearVertical(nav, P), best = null, bd = 3.4;
      Object.keys(faultObj).forEach(function (id) {
        var o = faultObj[id]; if (Math.abs(o.at.y - P.y) > 0.5) return;
        var d = Math.sqrt(Math.pow(o.at.x - P.x, 2) + Math.pow(o.at.z - P.z, 2));
        if (d < bd) { bd = d; best = { type: 'fault', id: id, label: (o.status === 'fixed' ? 'Review the ' : 'Inspect the ') + (o.fault.type === 'leak' ? 'leak' : 'leftover') }; }
      });
      var gdist = Math.sqrt(Math.pow(last.x - P.x, 2) + Math.pow(last.z - P.z, 2));
      if (Math.abs(last.y - P.y) < 0.5 && gdist < 2.6 && gdist < bd) best = { type: 'gate', label: 'Open the deploy gate panel' };
      if (v && (!best || bd > 1.6)) return { type: 'vertical', edge: v.edge, end: v.end, label: v.edge.kind === 'ladder' ? (v.end === 'bottom' ? 'Climb the ladder' : 'Climb down the ladder') : (v.end === 'bottom' ? 'Ride the lift up' : 'Ride the lift down') };
      return best;
    }

    /* ---------- one frame ---------- */
    function frame() {
      if (disposed) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(clock.getDelta(), 0.05) * anim.scale; anim.t += dt;
      var ix = (keys.d || keys.ArrowRight ? 1 : 0) - (keys.a || keys.ArrowLeft ? 1 : 0) + joy.x;
      var iy = (keys.w || keys.ArrowUp ? 1 : 0) - (keys.s || keys.ArrowDown ? 1 : 0) - joy.y;
      if (keys.q) { cam.yaw += 1.8 * dt; cam.lastDrag = anim.t; } if (keys.r) { cam.yaw -= 1.8 * dt; cam.lastDrag = anim.t; }
      var moving = false;
      if (cam.focus) { ix = iy = 0; }
      if (P.mode === 'walk') {
        var l = Math.sqrt(ix * ix + iy * iy);
        if (l > 0.12) {
          if (l > 1) { ix /= l; iy /= l; }
          var fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
          var mx = (fx * iy + rx * ix) * SPEED * dt, mz = (fz * iy + rz * ix) * SPEED * dt;
          var np = Nav.move(nav, P, mx, mz);
          moving = Math.abs(np.x - P.x) + Math.abs(np.z - P.z) > 1e-4;
          P.x = np.x; P.z = np.z; P.y = np.y; P.heading = Math.atan2(mx, mz);
        }
      } else if (P.mode === 'ladder') {
        var e = P.vert; P.y += iy * CLIMB * dt; moving = Math.abs(iy) > 0.12;
        if (P.y >= e.hi.y) { P.y = e.hi.y; P.mode = 'walk'; P.vert = null; P.x = e.a.x; P.z = e.a.z; }
        else if (P.y <= e.lo.y) { P.y = e.lo.y; P.mode = 'walk'; P.vert = null; P.x = e.a.x; P.z = e.a.z; }
      } else if (P.mode === 'lift') {
        var rd = P.ride; rd.t = Math.min(1, rd.t + dt / 2.4);
        var k = rd.t * rd.t * (3 - 2 * rd.t); P.y = rd.from + (rd.to - rd.from) * k;
        if (P.vert.platform) P.vert.platform.position.y = P.y + 0.02;
        if (rd.t >= 1) { P.mode = 'walk'; P.vert = null; P.ride = null; }
      }
      if (moving) P.step += dt * 9;
      var sw = moving ? Math.sin(P.step) * 0.55 : 0;
      player.userData.legs[0].rotation.x = sw; player.userData.legs[1].rotation.x = -sw;
      player.userData.arms[0].rotation.x = -sw * 0.8; player.userData.arms[1].rotation.x = sw * 0.8;
      player.position.set(P.x, P.y + (moving && P.mode === 'walk' ? Math.abs(Math.sin(P.step)) * 0.05 : 0), P.z);
      player.rotation.y += angleTo(player.rotation.y, P.heading) * Math.min(1, dt * 10);

      /* camera: overview, close-up on a repair, or follow with tunnel alignment */
      var target = new THREE.Vector3(), wantDist, wantPitch = cam.pitch, wantYaw = cam.yaw;
      var here = Nav.nearestWalk(nav, P), inTunnel = P.mode === 'walk' && here && here.d < 0.9 && here.t > 0.12 && here.t < 0.88;
      if (cam.focus) {
        var fo = faultObj[cam.focus]; target.copy(fo.at).setY(fo.at.y + 1.5); wantDist = 5.6; wantPitch = 0.3;
        wantYaw = fo.viewYaw;
        cam.yaw += angleTo(cam.yaw, wantYaw) * Math.min(1, dt * 3);
      } else if (cam.mode === 'map') {
        target.copy(centre); wantDist = (Math.max(size.x, size.z, size.y * 1.6) * 0.95 + 10) * cam.zoom; wantPitch = Math.max(cam.pitch, 0.6);
      } else if (cam.mode === 'high') { // looks down on the engineer from above the pipes
        target.set(P.x, P.y + 1.0, P.z); wantDist = 15 * cam.zoom; wantPitch = Math.max(cam.pitch, 0.9);
      } else {
        target.set(P.x, P.y + 1.35, P.z);
        wantDist = (P.mode !== 'walk' ? 8 : inTunnel ? 6 : 9) * cam.zoom;
        if (inTunnel) wantPitch = Math.min(cam.pitch, 0.55);
        if (inTunnel && anim.t - cam.lastDrag > 1.6) {
          var ed = here.edge, ay = Math.atan2(-(ed.b.x - ed.a.x), -(ed.b.z - ed.a.z)), alt = ay + Math.PI;
          var pick = Math.abs(angleTo(cam.yaw, ay)) < Math.abs(angleTo(cam.yaw, alt)) ? ay : alt;
          cam.yaw += angleTo(cam.yaw, pick) * Math.min(1, dt * 1.6);
        }
      }
      cam.dist += (wantDist - cam.dist) * Math.min(1, dt * 3);
      var pitch = wantPitch, cp = Math.cos(pitch);
      var want = new THREE.Vector3(target.x + Math.sin(cam.yaw) * cp * cam.dist, target.y + Math.sin(pitch) * cam.dist, target.z + Math.cos(cam.yaw) * cp * cam.dist);
      if (cam.pos.lengthSq() === 0) { cam.pos.copy(want); cam.look.copy(target); }
      cam.pos.lerp(want, Math.min(1, dt * 6)); cam.look.lerp(target, Math.min(1, dt * 8));
      camera.position.copy(cam.pos); camera.lookAt(cam.look);
      /* anything solid between the camera and what it looks at turns see-through */
      var toLook = cam.look.clone().sub(camera.position), reach = toLook.length();
      ray.set(camera.position, toLook.normalize()); ray.far = Math.max(0.1, reach - 0.9);
      var blocked = ray.intersectObjects(occluders, false).map(function (h) { return h.object; });
      occluders.forEach(function (o) {
        var wantO = blocked.indexOf(o) >= 0 ? 0.12 : 1, mt = o.material;
        if (mt.opacity === wantO) return;
        mt.opacity += (wantO - mt.opacity) * Math.min(1, dt * 12); if (Math.abs(mt.opacity - wantO) < 0.03) mt.opacity = wantO;
        var tr = mt.opacity < 1; if (mt.transparent !== tr) { mt.transparent = tr; mt.depthWrite = !tr; mt.needsUpdate = true; }
      });

      /* what can be used from here */
      near = findNear();
      var text = near ? near.label : '';
      if (text !== lastPrompt) { lastPrompt = text; cb.onPrompt && cb.onPrompt(text); }
      var st = -1; nav.stations.forEach(function (s) { if (Math.abs(s.p.y - P.y) < 0.5 && Math.pow(s.p.x - P.x, 2) + Math.pow(s.p.z - P.z, 2) < 3.2) st = s.index; });
      if (st !== stationShown) { stationShown = st; cb.onStation && cb.onStation(st); }

      /* moving parts */
      segWater.forEach(function (w) { w.tex.offset.y += dt * (0.08 + w.speed * 0.9); });
      spin.forEach(function (s) { s.o.rotation[s.axis] += dt * s.rate; });
      var pulse = 1 + Math.sin(anim.t * 4) * 0.12; pulses.forEach(function (m) { if (m.visible) m.scale.set(pulse, pulse, 1); });
      Object.keys(faultObj).forEach(function (id) {
        var o = faultObj[id];
        if (o.fx > 0) o.fx = Math.max(0, o.fx - dt);
        if (o.spray) {
          var on = o.status === 'open', arr = o.spray.geometry.attributes.position.array;
          o.spray.visible = on || o.fx > 0;
          for (var k = 0; k < o.vel.length; k++) {
            var pt = o.vel[k]; pt.life -= dt;
            if (pt.life <= 0) {
              if (!on) { arr[k * 3 + 1] = -999; continue; }
              pt.life = 0.7 + Math.random() * 0.7; arr[k * 3] = o.origin.x; arr[k * 3 + 1] = o.origin.y; arr[k * 3 + 2] = o.origin.z;
              pt.v.copy(o.lat).multiplyScalar(2.2 + Math.random() * 1.6); pt.v.y = 2.4 + Math.random() * 2.2; pt.v.x += (Math.random() - 0.5) * 1.4; pt.v.z += (Math.random() - 0.5) * 1.4;
            } else { pt.v.y -= 7.5 * dt; arr[k * 3] += pt.v.x * dt; arr[k * 3 + 1] += pt.v.y * dt; arr[k * 3 + 2] += pt.v.z * dt; }
          }
          o.spray.geometry.attributes.position.needsUpdate = true;
          o.valve.rotation.z += dt * (o.fx > 0 ? 9 : on ? 0 : 0);
        }
        if (o.lump) { var want2 = o.status === 'fixed' || o.status === 'through' ? 0.001 : 1, s2 = o.lump.scale.x + (want2 - o.lump.scale.x) * Math.min(1, dt * 5); o.lump.scale.set(s2, s2 * 0.85, s2 * 1.1); o.lump.rotation.y += dt * (o.fx > 0 ? 6 : 0); o.lump.visible = s2 > 0.02; o.tag.visible = o.lump.visible; }
      });
      bars.forEach(function (b) { var to = gateOpen ? -2.6 : 1.6; b.position.y += (to - b.position.y) * Math.min(1, dt * 2.5); });
      capsules.forEach(function (c) { c.t += dt * (0.02 + c.speed * 0.07); if (c.t > c.hi) c.t = c.lo; c.s.position.set(c.a.x + (c.b.x - c.a.x) * c.t, c.a.y + c.h + Math.sin(anim.t * 2 + c.ph) * 0.06, c.a.z + (c.b.z - c.a.z) * c.t); });
      signs.forEach(function (sg) { sg.visible = sg.position.distanceTo(camera.position) > 5.5; });
      renderer.render(scene, camera);
    }

    function resize() {
      var w = host.clientWidth || 640, h = host.clientHeight || 420;
      renderer.setSize(w, h, false); el.style.width = '100%'; el.style.height = '100%';
      camera.aspect = w / h; camera.fov = w < h ? 68 : 55; camera.updateProjectionMatrix();
    }
    var ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(host); else root.addEventListener('resize', resize);
    resize();

    /* ---------- what the rules engine reports ---------- */
    function update(v) {
      view = v;
      segWater.forEach(function (w) { var f = v.segments[w.seg] ? v.segments[w.seg].flow / 100 : 1; w.speed = f; w.mat.emissiveIntensity = 0.15 + 0.85 * f; w.mat.opacity = 0.4 + 0.5 * f; });
      v.faults.forEach(function (f) {
        var o = faultObj[f.id]; if (!o) return;
        if (o.status !== f.status && f.status !== 'open') o.fx = 1.6; // repair animation
        o.status = f.status;
        var fixed = f.status === 'fixed';
        o.mark.material.color.setHex(fixed ? COL.good : f.status === 'open' ? (f.type === 'leak' ? COL.bad : COL.sun) : COL.sun).convertSRGBToLinear();
        if (o.crack) { o.crack.visible = !fixed; o.valveMat.color.setHex(fixed ? COL.good : COL.bad).convertSRGBToLinear(); o.valveMat.emissive.setHex(fixed ? COL.good : COL.bad).convertSRGBToLinear(); }
      });
      capsules.forEach(function (c) { world.remove(c.s); c.s.material.map.dispose(); c.s.material.dispose(); }); capsules = [];
      v.segments.forEach(function (sg) {
        var walk = nav.edges.filter(function (e) { return e.kind === 'walk' && e.seg === sg.index; }); if (!walk.length) return;
        sg.capsules.forEach(function (c, k) {
          var e = walk[k % walk.length], s = capsule(c.text, c.bad), lo = 0.22 + (k % 2) * 0.08, hi = 0.8;
          world.add(s); capsules.push({ s: s, a: e.a, b: e.b, t: lo + (hi - lo) * ((k + 1) / (sg.capsules.length + 1)), lo: lo, hi: hi, h: 1.95 + (k % 2) * 0.42, speed: sg.flow / 100, ph: k * 1.7 });
        });
      });
      gateReady = v.checklist.every(function (c) { return c.pass; }); gateOpen = v.status === 'deployed';
      gateMat.color.setHex(gateReady || gateOpen ? COL.good : COL.bad).convertSRGBToLinear(); gateMat.emissive.setHex(gateReady || gateOpen ? COL.good : COL.bad).convertSRGBToLinear();
    }

    function dispose() {
      disposed = true; cancelAnimationFrame(raf);
      root.removeEventListener('keydown', onKey); root.removeEventListener('keyup', onKey); root.removeEventListener('blur', onBlur);
      if (ro) ro.disconnect(); else root.removeEventListener('resize', resize);
      scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
      renderer.dispose(); if (el.parentNode) el.parentNode.removeChild(el);
    }

    (function toLinear() {
      var seen = [];
      scene.traverse(function (o) {
        if (o.isLight) { o.color.convertSRGBToLinear(); if (o.groundColor) o.groundColor.convertSRGBToLinear(); }
        var m = o.material; if (!m || seen.indexOf(m) >= 0) return; seen.push(m);
        if (m.color) m.color.convertSRGBToLinear(); if (m.emissive) m.emissive.convertSRGBToLinear();
      });
      scene.background.convertSRGBToLinear(); scene.fog.color.convertSRGBToLinear();
    })();
    frame();
    return { update: update, interact: interact, cycleView: cycleView, zoom: zoom, dispose: dispose,
      focus: function (id) { cam.focus = id && faultObj[id] ? id : null; if (cam.focus) keys = {}; },
      /* for checks: where the player is, and a way to press keys without a keyboard */
      state: function () { return { x: P.x, y: P.y, z: P.z, mode: P.mode, near: near ? near.type : null, view: cam.mode, zoom: cam.zoom, hidden: occluders.filter(function (o) { return o.material.opacity < 1; }).length }; },
      press: function (k, down) { keys[k] = down; }, place: function (x, y, z) { P.x = x; P.y = y; P.z = z; P.mode = 'walk'; P.vert = null; }, timeScale: function (k) { anim.scale = k; }, lookAlong: function (yaw) { cam.yaw = yaw; cam.lastDrag = anim.t + 1e6; },
      nav: nav };
  }

  root.World3D = { create: create };
})(window);
