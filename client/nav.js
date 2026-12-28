/* Walkable network inside the pipes. Pure maths, no drawing: the same code is used by the
   3D world and by the tests that walk every connection.
   A layout is a polyline of points [x, y, z] (y is up). Flat edges are walkways, vertical
   edges are ladders or lifts. stationAt[i] is the point index of station i. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PipelineNav = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LAT = 0.62, PAD_STATION = 1.7, PAD_JOINT = 1.25, REACH = 1.35, FLOOR_EPS = 0.35;

  function build(layout) {
    var pts = layout.points.map(function (p) { return { x: p[0], y: p[1], z: p[2] }; });
    var st = layout.stationAt, edges = [], pads = [];
    function segOf(i) { var s = 0; for (var k = 0; k < st.length; k++) if (st[k] <= i) s = k; return Math.min(s, st.length - 2); }
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], vertical = a.x === b.x && a.z === b.z;
      if (!vertical && a.y !== b.y) throw new Error('Layout edge ' + i + ' must be flat or vertical.');
      edges.push({ i: i, a: a, b: b, seg: segOf(i),
        kind: vertical ? ((layout.lifts || []).indexOf(i) >= 0 ? 'lift' : 'ladder') : 'walk',
        lo: a.y <= b.y ? a : b, hi: a.y <= b.y ? b : a });
    }
    pts.forEach(function (p, i) { pads.push({ p: p, r: st.indexOf(i) >= 0 ? PAD_STATION : PAD_JOINT }); });
    return { pts: pts, edges: edges, pads: pads, stations: st.map(function (pi, s) { return { index: s, p: pts[pi], point: pi }; }) };
  }

  /* Collision: the player may only stand on a walkway or a pad of the floor they are on. */
  function move(nav, pos, dx, dz) {
    var wx = pos.x + dx, wz = pos.z + dz, best = null, bestD = Infinity;
    function offer(x, z, y, edge) {
      var d = (x - wx) * (x - wx) + (z - wz) * (z - wz);
      if (d < bestD) { bestD = d; best = { x: x, y: y, z: z, edge: edge }; }
    }
    nav.edges.forEach(function (e) {
      if (e.kind !== 'walk' || Math.abs(e.a.y - pos.y) > FLOOR_EPS) return;
      var ex = e.b.x - e.a.x, ez = e.b.z - e.a.z, len2 = ex * ex + ez * ez;
      var t = Math.max(0, Math.min(1, ((wx - e.a.x) * ex + (wz - e.a.z) * ez) / len2));
      var qx = e.a.x + ex * t, qz = e.a.z + ez * t, ox = wx - qx, oz = wz - qz, o = Math.sqrt(ox * ox + oz * oz);
      if (o > LAT) { ox *= LAT / o; oz *= LAT / o; }
      offer(qx + ox, qz + oz, e.a.y, e);
    });
    nav.pads.forEach(function (pd) {
      if (Math.abs(pd.p.y - pos.y) > FLOOR_EPS) return;
      var ox = wx - pd.p.x, oz = wz - pd.p.z, o = Math.sqrt(ox * ox + oz * oz);
      if (o > pd.r) { ox *= pd.r / o; oz *= pd.r / o; }
      offer(pd.p.x + ox, pd.p.z + oz, pd.p.y, null);
    });
    return best || { x: pos.x, y: pos.y, z: pos.z, edge: null };
  }

  /* The ladder or lift within reach, and which end the player is at. */
  function nearVertical(nav, pos) {
    for (var k = 0; k < nav.edges.length; k++) {
      var e = nav.edges[k];
      if (e.kind === 'walk') continue;
      var d = Math.sqrt((pos.x - e.a.x) * (pos.x - e.a.x) + (pos.z - e.a.z) * (pos.z - e.a.z));
      if (d > REACH) continue;
      if (Math.abs(pos.y - e.lo.y) <= FLOOR_EPS) return { edge: e, end: 'bottom' };
      if (Math.abs(pos.y - e.hi.y) <= FLOOR_EPS) return { edge: e, end: 'top' };
    }
    return null;
  }

  function nearestWalk(nav, pos) {
    var best = null, bestD = Infinity;
    nav.edges.forEach(function (e) {
      if (e.kind !== 'walk' || Math.abs(e.a.y - pos.y) > FLOOR_EPS) return;
      var ex = e.b.x - e.a.x, ez = e.b.z - e.a.z, len2 = ex * ex + ez * ez;
      var t = Math.max(0, Math.min(1, ((pos.x - e.a.x) * ex + (pos.z - e.a.z) * ez) / len2));
      var d = Math.pow(pos.x - e.a.x - ex * t, 2) + Math.pow(pos.z - e.a.z - ez * t, 2);
      if (d < bestD) { bestD = d; best = { edge: e, t: t, d: Math.sqrt(d) }; }
    });
    return best;
  }

  /* Where a fault of pipeline segment `seg` physically sits: the middle of that segment's longest walkway. */
  function faultSpot(nav, seg) {
    var pick = null, len = -1;
    nav.edges.forEach(function (e) {
      if (e.kind !== 'walk' || e.seg !== seg) return;
      var l = Math.abs(e.b.x - e.a.x) + Math.abs(e.b.z - e.a.z);
      if (l > len) { len = l; pick = e; }
    });
    if (!pick) return null;
    var dx = pick.b.x - pick.a.x, dz = pick.b.z - pick.a.z, l2 = Math.sqrt(dx * dx + dz * dz);
    return { x: (pick.a.x + pick.b.x) / 2, y: pick.a.y, z: (pick.a.z + pick.b.z) / 2, dx: dx / l2, dz: dz / l2, edge: pick };
  }

  return { build: build, move: move, nearVertical: nearVertical, nearestWalk: nearestWalk, faultSpot: faultSpot,
    LAT: LAT, PAD_STATION: PAD_STATION, PAD_JOINT: PAD_JOINT };
});
