'use strict';
/* Walks every connection of every level: each floor, each ladder and lift, start to gate. */
const test = require('node:test');
const assert = require('node:assert');
const Nav = require('../client/nav.js');
const Missions = require('../data/missions.js');

function walkTo(nav, pos, target, max) {
  for (let i = 0; i < (max || 4000); i++) {
    const dx = target.x - pos.x, dz = target.z - pos.z, d = Math.hypot(dx, dz);
    if (d < 0.2) return pos;
    const step = Math.min(0.18, d), np = Nav.move(nav, pos, dx / d * step, dz / d * step);
    if (Math.hypot(np.x - pos.x, np.z - pos.z) < 1e-6) return null; // stuck
    pos = { x: np.x, y: np.y, z: np.z };
  }
  return null;
}
function travel(nav, order) {
  let pos = { x: order[0].x, y: order[0].y, z: order[0].z };
  const visited = [];
  for (let i = 0; i < order.length - 1; i++) {
    const a = order[i], b = order[i + 1];
    if (a.x === b.x && a.z === b.z) {
      const v = Nav.nearVertical(nav, pos);
      assert.ok(v, 'a ladder or lift must be within reach at ' + JSON.stringify(a));
      assert.strictEqual(v.end, a.y < b.y ? 'bottom' : 'top');
      visited.push(v.edge.kind);
      pos = { x: a.x, y: b.y, z: a.z };
    } else {
      pos = walkTo(nav, pos, b);
      assert.ok(pos, 'could not walk from ' + JSON.stringify(a) + ' to ' + JSON.stringify(b));
      assert.strictEqual(pos.y, b.y);
    }
  }
  return { pos, visited };
}

Missions.list.forEach((m) => {
  test(m.id + ': the layout matches the stations and every fault has a place', () => {
    const nav = Nav.build(m.layout);
    assert.strictEqual(nav.stations.length, m.stations.length);
    assert.strictEqual(m.layout.stationAt[0], 0);
    assert.strictEqual(m.layout.stationAt[m.stations.length - 1], m.layout.points.length - 1);
    m.faults.forEach((f) => { const s = Nav.faultSpot(nav, f.segment); assert.ok(s, 'no walkway for fault ' + f.id); assert.strictEqual(s.edge.seg, f.segment); });
  });

  test(m.id + ': the player can travel from the entrance to the gate and back, across all floors', () => {
    const nav = Nav.build(m.layout);
    const there = travel(nav, nav.pts), end = nav.pts[nav.pts.length - 1];
    assert.ok(Math.hypot(there.pos.x - end.x, there.pos.z - end.z) < 0.25 && there.pos.y === end.y);
    const back = travel(nav, nav.pts.slice().reverse());
    assert.ok(Math.hypot(back.pos.x - nav.pts[0].x, back.pos.z - nav.pts[0].z) < 0.25 && back.pos.y === nav.pts[0].y);
    const floors = new Set(nav.pts.map((p) => p.y));
    assert.strictEqual(there.visited.length, nav.edges.filter((e) => e.kind !== 'walk').length);
    assert.ok(floors.size >= 2);
  });

  test(m.id + ': collision keeps the player inside the pipes and on their floor', () => {
    const nav = Nav.build(m.layout);
    nav.edges.filter((e) => e.kind === 'walk').forEach((e) => {
      const mid = { x: (e.a.x + e.b.x) / 2, y: e.a.y, z: (e.a.z + e.b.z) / 2 };
      const len = Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z), sx = -(e.b.z - e.a.z) / len, sz = (e.b.x - e.a.x) / len;
      let pos = mid;
      for (let i = 0; i < 300; i++) pos = Nav.move(nav, pos, sx * 0.2, sz * 0.2);
      const off = Math.abs((pos.x - mid.x) * sx + (pos.z - mid.z) * sz);
      assert.ok(off <= Nav.PAD_STATION + 1e-6, 'walked ' + off + ' out of pipe ' + e.i);
      assert.strictEqual(pos.y, e.a.y);
    });
    const start = nav.pts[0], next = nav.pts[1], l = Math.hypot(next.x - start.x, next.z - start.z);
    let pos = { x: start.x, y: start.y, z: start.z };
    for (let i = 0; i < 300; i++) pos = Nav.move(nav, pos, -(next.x - start.x) / l * 0.2, -(next.z - start.z) / l * 0.2);
    assert.ok(Math.hypot(pos.x - start.x, pos.z - start.z) <= Nav.PAD_STATION + 1e-6, 'walked out of the open end');
    assert.strictEqual(Nav.nearVertical(nav, { x: start.x, y: start.y, z: start.z }), null);
  });
});

test('level 2 has three floors, one ladder and one lift', () => {
  const nav = Nav.build(Missions.byId('rag-restore-source').layout);
  assert.strictEqual(new Set(nav.pts.map((p) => p.y)).size, 3);
  assert.deepStrictEqual(nav.edges.filter((e) => e.kind !== 'walk').map((e) => e.kind), ['ladder', 'lift']);
});
