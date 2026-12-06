// Routing: the bicycle respects one-ways (but takes the contraflow lane), the scooter keeps off
// paths, cycleways and the wrong way, walking goes anywhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniCity } from './helpers.mjs';
import { route, routeLine, edgeSpeed, PROFILES, byHand, HAND } from '../src/route.js';

const city = miniCity();
const on = (name, f) => { const e = city.E.filter((x) => x.name === name).sort((a, b) => city.vx[a.a] - city.vx[b.a]); const ed = e[Math.floor(f * e.length) === e.length ? e.length - 1 : Math.floor(f * e.length)]; return { e: ed.id, d: ed.len / 2 }; };

test('a bicycle never rides Via Tre the wrong way, but takes Via Due\'s contraflow lane', () => {
  const from = on('Via Tre', 0.99); const to = on('Via Tre', 0);
  const r = route(city, from, to, 'bike');
  assert.ok(r, 'a way exists');
  for (const s of r.steps) { const e = city.E[s.e]; if (e.name === 'Via Tre') assert.equal(s.dir, 1, 'Via Tre only eastwards'); }
  assert.ok(r.steps.some((s) => city.E[s.e].name === 'Via Due' && s.dir === -1), 'west along Via Due, against the cars');
  const line = routeLine(city, r);
  assert.ok(line.length >= 4);
});

test('the scooter keeps off the pedestrian street, the portico, the cycleway and the wrong way', () => {
  const from = on('Via Uno', 0.99); const to = on('Via Tre', 0.99);
  const r = route(city, from, to, 'scooter');
  if (r) for (const s of r.steps.slice(1, -1)) { const e = city.E[s.e]; assert.ok(e.cls < 6, `no ${e.name}`); assert.ok(edgeSpeed(PROFILES.scooter, e, s.dir) > 0); }
  const back = route(city, on('Via Due', 0.99), on('Via Due', 0), 'scooter');
  assert.equal(back, null, 'no way west on Via Due for a scooter in this quarter');
});

test('walking goes anywhere, both ways', () => {
  const r = route(city, on('Via Tre', 0.99), on('Via Tre', 0), 'walk');
  assert.ok(r.steps.every((s) => city.E[s.e].name === 'Via Tre'), 'straight back along Via Tre');
});

test('routes are the same every time (ties broken alike)', () => {
  const a = route(city, on('Via Uno', 0), on('Pista', 0.9), 'bike');
  const b = route(city, on('Via Uno', 0), on('Pista', 0.9), 'bike');
  assert.deepEqual(a, b);
});

test('by hand: walking back along one-way Via Tre beats riding round; along an open street the bicycle wins', () => {
  const from = on('Via Tre', 0.99); const to = on('Via Tre', 0);
  const s = byHand(city, from, to, 'scooter', { scale: 6 });
  assert.ok(s.better, 'the scooter cannot go west at all: walk');
  assert.equal(s.ride.there, Infinity);
  assert.ok(s.walk.route.steps.every((x) => city.E[x.e].name === 'Via Tre'), 'straight back along Via Tre on foot');
  assert.ok(Math.abs(s.walk.there - (HAND.lock + s.walk.route.time * 6)) < 1e-9, 'the lock counted');
  assert.ok(Math.abs(s.walk.round - (s.walk.there + s.walk.back + HAND.unlock)) < 1e-9, 'the walk back and the unlock');
  const b = byHand(city, from, to, 'bike', { scale: 6 });
  assert.ok(b.better, 'the bicycle\'s way round by the contraflow lane is four times longer');
  assert.ok(b.ride.there > 2 * b.walk.there && b.walk.round <= b.ride.round, 'sooner there, and no longer there and back');
  assert.deepEqual(byHand(city, from, to, 'bike', { scale: 6 }), b, 'the same answer every time');
  assert.equal(byHand(city, from, to, 'bike', { scale: 6, reach: 50 }).better, false, 'beyond reach on foot');
  const open = byHand(city, on('Via Uno', 0), on('Via Uno', 0.99), 'bike', { scale: 6 });
  assert.equal(open.better, false, 'along an open street the bicycle wins');
  assert.ok(open.gain < 0);
});
