// Arcade rounds (arcade.js): the board near the riders, points and the combo, the round's extra
// seconds, special orders, street and live events, steals and relays, objectives and awards; each
// rule off really off; and a shift without arcade rules exactly the realistic one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, town, miniWorld, LUNCH } from './helpers.mjs';
import { buildCity } from '../src/city.js';
import { parseOsm, boxAround } from '../src/osm.js';
import { loadCity } from '../src/bundle.js';
import { makeWorld } from '../src/orders.js';
import { newShift, step, apply, fingerprint, riderOf } from '../src/shift.js';
import { createTimeline, localRoom } from '../src/timeline.js';
import { arcadeRules, ARCADE_DEFAULTS, objectiveValue, objectiveDone, awards, standings, closedStreets } from '../src/arcade.js';
import { scripted, timed, GOLDEN } from './golden.test.mjs';

const ALL = { mode: 'arcade', combo: true, timeBonus: true, quickKitchens: true, specials: true, streetEvents: true, perfectStop: true, skill: true, relaxed: false, steal: true, relay: true, live: true, teams: false };
let romeW = null;
async function rome() {
  if (romeW) return romeW;
  const G = await town();
  // The extract is small (320 m across): the round's distances to fit it.
  G.arcade = { ...ARCADE_DEFAULTS, near: 160, minNear: 0, dropMin: 40, dropMax: 220 };
  const raw = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/roma-pantheon.osm.json'), 'utf8'));
  const city = loadCity(buildCity(parseOsm(raw), { id: 'rm', name: 'Roma', lat: 41.899, lon: 12.4765, half: 160, box: boxAround(41.899, 12.4765, 160), country: 'IT', water: ['nasone'] }));
  romeW = makeWorld(G, city);
  return romeW;
}
const round = (W, rules = ALL, more = {}) => {
  const day = { ...LUNCH(W.G), id: 'round', start: 19 * 3600, end: 19 * 3600 + 180 * W.G.time.scale };
  return newShift(W, { seed: 'arc', day, riders: [{ seat: 1, name: 'Anna' }, { seat: 2, name: 'Bruno' }], bots: 0, rules, ...more });
};
const run = (W, st, n) => { for (let i = 0; i < n; i++) step(W, st); };
const deliverOne = (W, st, seat, o, dt = 0) => {
  apply(W, st, { op: 'accept', faction: seat, order: o.id, at: st.t });
  while (st.t < o.ready) step(W, st);
  apply(W, st, { op: 'pickup', faction: seat, order: o.id, at: st.t });
  if (dt) run(W, st, dt);
  return apply(W, st, { op: 'deliver', faction: seat, order: o.id, q: 95, at: st.t });
};

test('rules: only an arcade round has them; the realistic preset, or anything else, is the old shift', async () => {
  assert.equal(arcadeRules(null), null);
  assert.equal(arcadeRules({ mode: 'realistic', combo: true }), null);
  assert.deepEqual(Object.keys(arcadeRules({ mode: 'arcade', combo: 1, steal: true })).sort(), ['combo', 'live', 'mode', 'party', 'perfectStop', 'quickKitchens', 'relaxed', 'relay', 'skill', 'specials', 'steal', 'streetEvents', 'teams', 'timeBonus'].sort());
  assert.equal(arcadeRules({ mode: 'arcade', combo: 1 }).combo, false, 'only true is on');
  const W = await miniWorld();
  assert.equal(fingerprint(scripted(W, { rules: { mode: 'realistic', combo: true, specials: true } })), GOLDEN.scripted);
  // A realistic shift that hears the arcade's events ignores them.
  const tl = timed(W, { rules: { mode: 'realistic' } });
  assert.equal(tl.fingerprint(), GOLDEN.timed);
});

test('the board: orders pop up near each rider, one of them hot, the same for the same seed', async () => {
  const W = await rome();
  const a = round(W); const b = round(W);
  run(W, a, 3); run(W, b, 3);
  assert.equal(fingerprint(a), fingerprint(b));
  const open = a.orders.filter((o) => o.status === 'open');
  assert.ok(open.length >= 3, `orders at once (${open.length})`);
  assert.ok(open.some((o) => o.hot), 'a hot pick');
  const hub = W.city.hub;
  for (const o of open) { const p = W.city.pois[o.from]; assert.ok(Math.hypot(p.x - hub.x, p.y - hub.y) <= W.G.arcade.near * 2.5 + 1); assert.ok(o.pts > 0 && o.due > o.ready); }
  // Bruno says where he is: orders come near him too.
  const far = W.city.addrs.reduce((m, d) => (Math.hypot(d.x - hub.x, d.y - hub.y) > Math.hypot(m.x - hub.x, m.y - hub.y) ? d : m));
  apply(W, a, { op: 'here', faction: 2, x: far.x, y: far.y, at: a.t });
  run(W, a, 6);
  assert.ok(a.orders.some((o) => o.status === 'open' && Math.hypot(W.city.pois[o.from].x - far.x, W.city.pois[o.from].y - far.y) <= W.G.arcade.near), 'near Bruno');
  // Orders nobody takes leave quickly.
  run(W, a, 30);
  assert.ok(a.orders.some((o) => o.status === 'gone'));
});

test('kitchens: almost ready (a fresh bonus for waiting) with quickKitchens; the kinds\' own times without', async () => {
  const W = await rome();
  const q = round(W); run(W, q, 20);
  const slow = round(W, { ...ALL, quickKitchens: false }); run(W, slow, 20);
  const wait = (st) => Math.max(...st.orders.map((o) => (o.ready - o.created) / W.G.time.scale));
  assert.ok(wait(q) <= ARCADE_DEFAULTS.almostMax + 1, `seconds at most (${wait(q)})`);
  assert.ok(wait(slow) > 20, `minutes of game time (${wait(slow)} s)`);
  const o = q.orders.find((x) => x.almost && x.status === 'open');
  if (o) {
    apply(W, q, { op: 'accept', faction: 1, order: o.id, at: q.t });
    while (q.t < o.ready) step(W, q);
    apply(W, q, { op: 'pickup', faction: 1, order: o.id, at: q.t });
    assert.equal(o.fresh, true, 'picked up as it came out: fresh');
  }
});

test('points and the combo: chained deliveries multiply; idling or a late drop breaks it; off, never', async () => {
  const W = await rome();
  const st = round(W);
  run(W, st, 2);
  const scores = [];
  for (let i = 0; i < 4; i++) {
    const o = st.orders.find((x) => x.status === 'open' && !x.special);
    deliverOne(W, st, 1, o, 1);
    scores.push(riderOf(st, 1).a.score);
  }
  const a = riderOf(st, 1).a;
  assert.equal(a.combo, 4); assert.equal(a.best, 4);
  const m = st.msgs.filter((x) => x.key === 'arc.scored' && x.seat === 1).map((x) => x.args.mult);
  assert.deepEqual(m, [1, 2, 3, 4], 'the multiplier grows');
  // Idling past the window: the combo lapses.
  run(W, st, Math.ceil((ARCADE_DEFAULTS.comboWindow + 4) * W.G.time.scale / W.G.time.step));
  assert.equal(a.combo, 0);
  assert.ok(st.msgs.some((x) => x.key === 'arc.combo_lost'));
  // Off: the same deliveries, the multiplier always 1.
  const off = round(W, { ...ALL, combo: false }); run(W, off, 2);
  for (let i = 0; i < 3; i++) deliverOne(W, off, 1, off.orders.find((x) => x.status === 'open' && !x.special), 1);
  assert.equal(riderOf(off, 1).a.combo, 0);
  assert.ok(off.msgs.filter((x) => x.key === 'arc.scored').every((x) => x.args.mult === 1));
  // Late: half the points, the combo gone.
  const late = round(W); run(W, late, 2);
  deliverOne(W, late, 1, late.orders.find((x) => x.status === 'open' && !x.special), 1);
  const o = late.orders.find((x) => x.status === 'open' && !x.special);
  apply(W, late, { op: 'accept', faction: 1, order: o.id, at: late.t });
  while (late.t < o.ready) step(W, late);
  apply(W, late, { op: 'pickup', faction: 1, order: o.id, at: late.t });
  while (late.t <= o.due) step(W, late);
  apply(W, late, { op: 'deliver', faction: 1, order: o.id, q: 95, at: late.t });
  assert.equal(riderOf(late, 1).a.combo, 0);
  assert.equal(late.msgs.filter((x) => x.key === 'arc.scored').pop().args.late, 1);
});

test('the round\'s time bonus: on-time drops add seconds, up to the longest round; off, none', async () => {
  const W = await rome();
  const on = round(W); run(W, on, 2);
  const end0 = on.end;
  deliverOne(W, on, 1, on.orders.find((x) => x.status === 'open' && !x.special), 1);
  assert.equal(on.end - end0, ARCADE_DEFAULTS.timeBonus * W.G.time.scale);
  on.end = on.arcade.maxEnd - 1;
  deliverOne(W, on, 1, on.orders.find((x) => x.status === 'open' && !x.special), 1);
  assert.equal(on.end, on.arcade.maxEnd, 'capped');
  const off = round(W, { ...ALL, timeBonus: false }); run(W, off, 2);
  const e0 = off.end;
  deliverOne(W, off, 1, off.orders.find((x) => x.status === 'open' && !x.special), 1);
  assert.equal(off.end, e0);
});

test('a perfect stop scores with its rule; on foot counts for its objective', async () => {
  const W = await rome();
  for (const perfectStop of [true, false]) {
    const st = round(W, { ...ALL, perfectStop }); run(W, st, 2);
    const o = st.orders.find((x) => x.status === 'open' && !x.special && !x.noShow);
    apply(W, st, { op: 'accept', faction: 1, order: o.id, at: st.t });
    while (st.t < o.ready) step(W, st);
    apply(W, st, { op: 'pickup', faction: 1, order: o.id, at: st.t });
    apply(W, st, { op: 'deliver', faction: 1, order: o.id, q: 95, at: st.t, perfect: true, hand: true });
    assert.equal(riderOf(st, 1).a.perfect, perfectStop ? 1 : 0);
    assert.equal(objectiveValue(st, 1, { kind: 'hand', n: 1 }), 1);
  }
});

test('special orders appear with their rule, never without', async () => {
  const W = await rome();
  const seen = (rules) => { let n = 0; for (const seed of ['s1', 's2', 's3']) { const st = round(W, rules, { seed }); for (let i = 0; i < 90; i++) { step(W, st); for (const o of st.orders) if (o.status === 'open' && o.created + 30 < st.t) o.status = 'gone'; } n += st.orders.filter((o) => o.special && o.special !== 'golden').length; } return n; };
  assert.ok(seen(ALL) > 0, 'specials with the rule');
  assert.equal(seen({ ...ALL, specials: false }), 0);
});

test('street events close streets for a while (and a festival pays); live events in a room; off, none', async () => {
  const W = await rome();
  const st = round(W);
  assert.equal(st.arcade.street.length, ARCADE_DEFAULTS.street);
  assert.equal(st.arcade.live.length, ARCADE_DEFAULTS.live);
  const ev = st.arcade.street.find((x) => x.kind !== 'festival') || st.arcade.street[0];
  while (st.t < ev.from) step(W, st);
  step(W, st);
  if (ev.kind !== 'festival') assert.ok(closedStreets(st).has(ev.e));
  assert.ok(st.msgs.some((m) => m.key === 'arc.street'));
  run(W, st, 200);
  assert.ok(st.msgs.some((m) => m.key === 'arc.live'));
  const off = round(W, { ...ALL, streetEvents: false, live: false });
  assert.equal(off.arcade.street.length, 0); assert.equal(off.arcade.live.length, 0);
  run(W, off, 200);
  assert.ok(!off.msgs.some((m) => m.key === 'arc.live' || m.key === 'arc.street'));
  assert.equal(closedStreets(off).size, 0);
});

test('steal the order: through a rival, after its protection, with a cooldown; one per steal; never on a team-mate; off, never', async () => {
  const W = await rome();
  const N = ARCADE_DEFAULTS; const S = W.G.time.scale;
  const st = round(W); run(W, st, 2);
  const o = st.orders.find((x) => x.status === 'open');
  apply(W, st, { op: 'accept', faction: 2, order: o.id, at: st.t });
  while (st.t < o.ready) step(W, st);
  apply(W, st, { op: 'pickup', faction: 2, order: o.id, at: st.t });
  assert.equal(apply(W, st, { op: 'steal', faction: 1, order: o.id, gen: 0, at: st.t }).why, 'protected', 'just picked up: protected');
  while (st.t < o.picked + N.protect * S) step(W, st);
  assert.equal(apply(W, st, { op: 'steal', faction: 1, order: o.id, gen: 1, at: st.t }).why, 'gone', 'a stale steal');
  assert.ok(apply(W, st, { op: 'steal', faction: 1, order: o.id, gen: 0, at: st.t }).ok);
  assert.equal(o.rider, 1); assert.deepEqual(riderOf(st, 1).active, [o.id]); assert.deepEqual(riderOf(st, 2).active, []);
  // Bruno takes it back after its protection: but Anna... is the one with the cooldown now.
  while (st.t < o.stolenAt + N.protect * S) step(W, st);
  assert.ok(apply(W, st, { op: 'steal', faction: 2, order: o.id, gen: 1, at: st.t }).ok, 'back to Bruno');
  while (st.t < o.stolenAt + N.protect * S) step(W, st);
  assert.equal(apply(W, st, { op: 'steal', faction: 1, order: o.id, gen: 2, at: st.t }).why, 'cooldown');
  // Off.
  const off = round(W, { ...ALL, steal: false }); run(W, off, 2);
  const p = off.orders.find((x) => x.status === 'open');
  apply(W, off, { op: 'accept', faction: 2, order: p.id, at: off.t }); while (off.t < p.ready) step(W, off);
  apply(W, off, { op: 'pickup', faction: 2, order: p.id, at: off.t }); run(W, off, 30);
  assert.equal(apply(W, off, { op: 'steal', faction: 1, order: p.id, gen: 0, at: off.t }).why, 'off');
  // Teams: not from a team-mate.
  const tm = round(W, { ...ALL, teams: true }, { riders: [] }); run(W, tm, 1);
  apply(W, tm, { op: 'rider', faction: 1, name: 'Anna', team: 0, at: tm.t }); apply(W, tm, { op: 'rider', faction: 2, name: 'Bruno', team: 0, at: tm.t });
  run(W, tm, 2);
  const q = tm.orders.find((x) => x.status === 'open');
  apply(W, tm, { op: 'accept', faction: 2, order: q.id, at: tm.t }); while (tm.t < q.ready) step(W, tm);
  apply(W, tm, { op: 'pickup', faction: 2, order: q.id, at: tm.t }); run(W, tm, 30);
  assert.equal(apply(W, tm, { op: 'steal', faction: 1, order: q.id, gen: 0, at: tm.t }).why, 'team');
});

test('the relay: an order handed to a team-mate, points for both; not to the other team; off, never', async () => {
  const W = await rome();
  const mk = (rules) => { const st = round(W, rules, { riders: [] }); apply(W, st, { op: 'rider', faction: 1, name: 'Anna', team: 0, at: 0 }); apply(W, st, { op: 'rider', faction: 2, name: 'Bruno', team: 0, at: 0 }); apply(W, st, { op: 'rider', faction: 3, name: 'Carla', team: 1, at: 0 }); run(W, st, 2); return st; };
  const carry = (st, seat) => { const o = st.orders.find((x) => x.status === 'open'); apply(W, st, { op: 'accept', faction: seat, order: o.id, at: st.t }); while (st.t < o.ready) step(W, st); apply(W, st, { op: 'pickup', faction: seat, order: o.id, at: st.t }); return o; };
  const st = mk({ ...ALL, teams: true });
  const o = carry(st, 1);
  assert.equal(apply(W, st, { op: 'relay', faction: 1, order: o.id, to: 3, at: st.t }).why, 'team');
  assert.ok(apply(W, st, { op: 'relay', faction: 1, order: o.id, to: 2, at: st.t }).ok);
  assert.equal(o.rider, 2); assert.equal(riderOf(st, 1).a.relays, 1);
  assert.equal(riderOf(st, 2).a.score, ARCADE_DEFAULTS.relayPoints);
  assert.equal(standings(st).teams[0].score, 2 * ARCADE_DEFAULTS.relayPoints);
  const off = mk({ ...ALL, teams: true, relay: false });
  const p = carry(off, 1);
  assert.equal(apply(W, off, { op: 'relay', faction: 1, order: p.id, to: 2, at: off.t }).why, 'off');
});

test('style: what riding earned, capped; ignored without the skill rule', async () => {
  const W = await rome();
  const st = round(W);
  apply(W, st, { op: 'style', faction: 1, drift: 2, hop: 1, slip: 1, pts: 150, at: 0 });
  apply(W, st, { op: 'style', faction: 1, pts: 1e9, at: 0 });
  const a = riderOf(st, 1).a;
  assert.equal(a.score, 150); assert.equal(a.style.drift, 2);
  const off = round(W, { ...ALL, skill: false });
  assert.equal(apply(W, off, { op: 'style', faction: 1, drift: 2, pts: 150, at: 0 }).why, 'off');
  assert.equal(riderOf(off, 1).a.score, 0);
});

test('objectives and the podium\'s awards come from the shared state', async () => {
  const W = await rome();
  const st = round(W); run(W, st, 2);
  for (let i = 0; i < 3; i++) deliverOne(W, st, 1, st.orders.find((x) => x.status === 'open' && !x.special), 1);
  assert.ok(objectiveDone(st, 1, { kind: 'deliveries', n: 3 }));
  assert.ok(objectiveDone(st, 1, { kind: 'combo', n: 3 }));
  assert.ok(!objectiveDone(st, 1, { kind: 'combo', n: 6 }));
  assert.ok(objectiveDone(st, 1, { kind: 'ontime', n: 3 }));
  const aw = awards(st);
  assert.equal(aw.find((x) => x.award === 'combo').seat, 1);
  assert.equal(aw.find((x) => x.award === 'fastest').seat, 1);
  assert.equal(standings(st).rows[0].seat, 1);
});

test('a round through the timeline: two browsers, events late, steals by claim, the same state', async () => {
  const W = await rome();
  let clock = 3_000_000; const room = localRoom({ now: () => clock }); room.start();
  const events = []; room.on((e) => events.push(e));
  const day = { ...LUNCH(W.G), id: 'round' };
  const dayOf = () => day;
  room.send('start', { seed: 'tl', day: 'round', bots: 2, start: 19 * 3600, end: 19 * 3600 + 120 * W.G.time.scale, rules: { ...ALL, timeBonus: false, party: 'race' } }, 1);
  room.send('rider', { name: 'Anna' }, 1); room.send('rider', { name: 'Bruno' }, 2);
  const A = createTimeline(W, { day: dayOf, lag: 300 }); const B = createTimeline(W, { day: dayOf, lag: 300 });
  const late = []; let fed = 0; let steals = 0;
  for (let ms = 0; ms < 130_000; ms += 250) {
    clock += 250;
    while (fed < events.length) { const e = events[fed++]; A.add(e); late.push({ e, at: room.now() + ((e.seq * 7919) % 1800) }); }
    for (let i = late.length - 1; i >= 0; i--) if (late[i].at <= room.now()) { B.add(late[i].e); late.splice(i, 1); }
    A.advance(room.now()); B.advance(room.now());
    const v = A.view();
    if (ms % 3000 === 0) room.send('here', { x: W.city.hub.x + (ms % 7) * 10, y: W.city.hub.y }, 2);
    if (ms % 4000 === 0) { const o = v.orders.find((x) => x.status === 'open'); if (o) room.claim(`order:${o.id}`, ms % 8000 ? 1 : 2); }
    if (ms % 2000 === 0) for (const o of v.orders.filter((x) => x.status === 'taken' && v.t >= x.ready)) room.send('pickup', { order: o.id }, o.rider);
    if (ms % 5000 === 0) for (const o of v.orders.filter((x) => x.status === 'picked' && x.rider === 2 && v.t > Math.max(x.picked, x.stolenAt ?? -1e9) + (ARCADE_DEFAULTS.protect + 1) * W.G.time.scale && v.t > riderOf(v, 1).a.lastSteal + (ARCADE_DEFAULTS.stealCooldown + 1) * W.G.time.scale)) { const res = room.claim(`steal:${o.id}:${o.stolen || 0}`, 1); if (res.ok) steals++; }
    if (ms % 9000 === 0) for (const o of v.orders.filter((x) => x.status === 'picked' && (x.rider === 1 || ms % 27000 === 0))) room.send('deliver', { order: o.id, q: 90, perfect: true }, o.rider);
    if (ms % 6000 === 0) room.send('style', { drift: 1, pts: 25 }, 1);
  }
  clock += 5000; for (const x of late) B.add(x.e); A.advance(room.now()); B.advance(room.now());
  assert.equal(A.fingerprint(), B.fingerprint(), 'both browsers agree');
  assert.ok(A.st.over, 'the round ended');
  assert.ok(steals > 0 && riderOf(A.st, 1).a.steals > 0, `steals (${steals})`);
  assert.ok(riderOf(A.st, 1).a.score > 0 && riderOf(A.st, 2).a.score > 0);
});

test('arcade riding: a drift keeps its pace, a hop clears the rails, a closed street is walked; nothing of it without the world\'s say', async () => {
  const W = await rome();
  const { createRider, ride, topSpeed } = await import('../src/rider.js');
  const kit = { bike: { vmax: 10, accel: 3, brake: 6, climb: 6 }, gear: new Set(), capacity: 3 };
  const city = W.city;
  // A junction with a sharp turn.
  let found = null;
  for (const e of city.E) {
    if (e.cls > 5 || e.len < 40) continue;
    const outs = city.adj[e.b].filter(([id]) => id !== e.id && city.E[id].cls <= 5);
    if (outs.length >= 2) { found = e; break; }
  }
  assert.ok(found);
  const go = (world, turn) => { const r = createRider(city, kit, { e: found.id, d: found.len - 15, dir: 1 }, { random: () => 0.99 }); r.v = 9; const ev = []; for (let i = 0; i < 30; i++) ev.push(...ride(r, 0.05, { throttle: 1, turn }, world)); return { r, ev }; };
  const a = go({ skill: { drift: true } }, 1);
  const b = go({}, 1);
  if (a.ev.some((x) => x.type === 'junction')) {
    assert.equal(b.ev.filter((x) => x.type === 'drift').length, 0, 'no drift without the skill');
  }
  // A hop: in the air for a moment, only with the skill.
  const r = createRider(city, kit, { e: found.id, d: 5, dir: 1 }); r.v = 6;
  ride(r, 0.05, { throttle: 1, hop: true }, {});
  assert.ok(!(r.air > 0), 'no hop without the skill');
  const ev = ride(r, 0.05, { throttle: 1, hop: true }, { skill: { hop: true } });
  assert.ok(r.air > 0 && ev.some((x) => x.type === 'hop'));
  // A closed street: walking pace; boost: faster.
  const s = createRider(city, kit, { e: found.id, d: 5, dir: 1 });
  assert.ok(topSpeed(s, { closed: new Set([found.id]) }) <= s.body.walk + 1e-9);
  assert.ok(topSpeed(s, { boost: 1.3 }) > topSpeed(s, {}));
});
