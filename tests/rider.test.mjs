// A person's rider on the street graph, and the importer on saved extracts of real places
// (© OpenStreetMap contributors, ODbL: Bologna's porticoes by Piazza Maggiore, Rome around the
// Pantheon with its nasoni and sampietrini).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { miniCity, ROOT } from './helpers.mjs';
import { createRider, ride, exits, choose, mayRide } from '../src/rider.js';
import { buildCity } from '../src/city.js';
import { parseOsm, boxAround } from '../src/osm.js';
import { loadCity } from '../src/bundle.js';
import { F } from '../src/city.js';

const kit = (profile = 'bike', gear = []) => ({ bike: { id: profile, vmax: 9, accel: 2.4, brake: 6, climb: 6, profile }, bag: { capacity: 3 }, gear: new Set(gear), capacity: 3, profile });
const city = miniCity();
const edge = (name) => city.E.filter((e) => e.name === name).sort((a, b) => city.vx[a.a] - city.vx[b.a])[0];

test('riding along a street, through a junction, the straightest way when nothing is pressed', () => {
  const e = edge('Via Uno');
  const r = createRider(city, kit(), { e: e.id, d: 5, dir: 1 }, { random: () => 0.99 });
  const seen = new Set();
  for (let i = 0; i < 400; i++) { for (const ev of ride(r, 0.05, { throttle: 1 }, { scale: 6 })) if (ev.type === 'junction') seen.add(city.E[ev.e].name); }
  assert.ok(r.v > 7, `up to speed (${r.v.toFixed(1)})`);
  assert.ok(seen.has('Via Uno'), 'on along Via Uno');
  assert.ok(r.lat > 0, 'keeping right');
});

test('the keys choose the turn; the stick the nearest direction', () => {
  const e = edge('Via Uno');
  const r = createRider(city, kit(), { e: e.id, d: 1, dir: 1 });
  r.hx = 1; r.hy = 0;
  const outs = exits(r, e.b, e.id);
  const left = choose(r, outs, { turn: -1 }); const right = choose(r, outs, { turn: 1 }); const straight = choose(r, outs, {});
  assert.equal(city.E[left.e].name, 'Portico', 'left: north, up the portico');
  assert.equal(city.E[straight.e].name, 'Via Uno');
  assert.equal(right, straight, 'no right turn here: straight on');
  assert.equal(city.E[choose(r, outs, { stick: { x: 0, y: 1 } }).e].name, 'Portico');
});

test('the wrong way, walking, a scooter\'s limits', () => {
  const tre = edge('Via Tre');
  const r = createRider(city, kit(), { e: tre.id, d: 50, dir: -1 });
  ride(r, 0.05, {}, {});
  assert.ok(r.wrong, 'Via Tre westwards is the wrong way');
  const due = edge('Via Due');
  const r2 = createRider(city, kit(), { e: due.id, d: 50, dir: -1 });
  ride(r2, 0.05, {}, {});
  assert.ok(!r2.wrong, 'Via Due has a contraflow lane');
  const q = edge('Via Quattro');
  const r3 = createRider(city, kit(), { e: q.id, d: 30, dir: 1 });
  for (let i = 0; i < 100; i++) ride(r3, 0.05, { throttle: 1 }, {});
  assert.ok(r3.walking && r3.v <= 3.3, 'walking the bike in the pedestrian street');
  const sc = createRider(city, kit('scooter'), { e: edge('Via Uno').id, d: 5, dir: 1 });
  assert.equal(mayRide(sc, q, 1), false); assert.equal(mayRide(sc, due, -1), false); assert.equal(mayRide(sc, edge('Pista'), 1), false);
});

test('the food: cobbles shake the soup, time cools the meal, an insulated bag helps', () => {
  const soup = { kind: { heat: 1, shake: 1.6, fragile: 0.4 }, q: 100 };
  const tre = edge('Via Tre');
  const r = createRider(city, kit(), { e: tre.id, d: 2, dir: 1 }, { random: () => 0.99 });
  r.carry.set(1, soup);
  for (let i = 0; i < 60; i++) ride(r, 0.05, { throttle: 1 }, { scale: 6 });
  const onCobbles = 100 - soup.q;
  const hot = { kind: { heat: 1.1, shake: 0.3 }, q: 100 }; const kept = { kind: { heat: 1.1, shake: 0.3 }, q: 100 };
  const a = createRider(city, kit(), { e: edge('Via Uno').id, d: 2, dir: 1 }); a.carry.set(1, hot);
  const b = createRider(city, kit(), { e: edge('Via Uno').id, d: 2, dir: 1 }); b.carry.set(1, kept);
  for (let i = 0; i < 200; i++) { ride(a, 0.05, {}, { scale: 6 }); ride(b, 0.05, {}, { scale: 6, insulated: true }); }
  assert.ok(onCobbles > 1, `the soup spilled on the sett (${onCobbles.toFixed(1)})`);
  assert.ok(kept.q > hot.q, 'the insulated bag kept it warmer');
});

test('a saved extract of Bologna: porticoes along the streets, walking dry', () => {
  const raw = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/bologna-portici.osm.json'), 'utf8'));
  const c = loadCity(buildCity(parseOsm(raw), { id: 'bo', name: 'Bologna', lat: 44.4935, lon: 11.3440, half: 110, box: boxAround(44.4935, 11.3440, 110), country: 'IT' }));
  const covered = c.E.filter((e) => e.flags & F.COVERED);
  assert.ok(covered.length >= 5, `porticoes (${covered.length})`);
  const walks = covered.filter((e) => e.cls === 7 || e.cls === 9);
  assert.ok(walks.length >= 5 && walks.every((e) => e.flags & F.WALK), 'the porticoes (footways) are walked; a covered street open to bicycles (bicycle=yes) is ridden');
  assert.ok(c.pois.length >= 10 && c.addrs.length >= 20);
  const r = createRider(c, kit(), { e: walks[0].id, d: 1, dir: 1 });
  for (let i = 0; i < 40; i++) ride(r, 0.05, { throttle: 1 }, { rain: 1 });
  assert.ok(r.covered && r.wet === 0, 'dry under the portico in the rain');
});

test('a saved extract of Rome: nasoni and sampietrini', () => {
  const raw = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/roma-pantheon.osm.json'), 'utf8'));
  const c = loadCity(buildCity(parseOsm(raw), { id: 'rm', name: 'Roma', lat: 41.899, lon: 12.4765, half: 160, box: boxAround(41.899, 12.4765, 160), country: 'IT', water: ['nasone'] }));
  assert.ok(c.fountains.some((f) => f.local), 'a nasone');
  assert.ok(c.E.filter((e) => e.rough).length > c.E.length / 4, 'sett everywhere');
  assert.ok(c.pois.length >= 30);
});

test('on foot: the bicycle parked, walking either way at the walk pace, back on the bicycle only beside it', async () => {
  const { park, unpark, topSpeed } = await import('../src/rider.js');
  const { PROFILES } = await import('../src/route.js');
  const e = edge('Via Tre');   // one-way west to east for everyone
  const r = createRider(city, kit(), { e: e.id, d: e.len / 2, dir: -1 }, { random: () => 0.99, cond: 80 });
  assert.equal(r.wrong, true, 'on the bicycle, westwards is the wrong way');
  const spot = park(r);
  assert.ok(r.parked && r.walking && !r.wrong, 'on foot, no wrong way');
  assert.equal(spot.e, e.id);
  r.carry.set(1, { kind: { id: 'soup', shake: 1, heat: 0 }, q: 100 });
  for (let i = 0; i < 160; i++) ride(r, 0.05, { throttle: 1 }, { scale: 6 });
  assert.ok(Math.abs(r.v - topSpeed(r)) < 0.3 && r.v <= PROFILES.walk.speed * 1.25, `a walking pace (${r.v.toFixed(2)})`);
  assert.equal(r.cond, 80, 'the bicycle wears nothing');
  assert.ok(r.carry.get(1).q > 99, 'a soup carried by hand on sett barely shakes');
  r.carry.set(2, { kind: { id: 'groceries', heavy: 1, size: 2 }, q: 100 });
  const light = topSpeed({ ...r, carry: new Map() }); const heavy = topSpeed(r);
  assert.ok(heavy < light && heavy > light * 0.8, 'heavy groceries slow the walk a little');
  assert.equal(r.e, spot.e); assert.equal(unpark(r), false, 'the bicycle is too far');
  for (let i = 0; i < 400 && Math.hypot(r.x - spot.x, r.y - spot.y) > 5; i++) { r.dir = Math.sign(spot.s - r.s) || r.dir; ride(r, 0.05, { throttle: 0.5 }, { scale: 6 }); }
  assert.equal(unpark(r), true);
  assert.equal(r.parked, null); assert.equal(r.e, spot.e); assert.equal(r.s, spot.s); assert.equal(r.wrong, true, 'on the bicycle again, as it was left');
});
