// The importer on a saved extract: the street graph and its rules for bicycles, the places.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniBundle, miniCity } from './helpers.mjs';
import { F, bundleStats, poiKind } from '../src/city.js';

const byName = (city, name) => city.E.filter((e) => e.name === name);

test('the street graph is connected, and a street on its own is dropped', () => {
  const b = miniBundle();
  const city = miniCity();
  assert.ok(b.osm.droppedEdges >= 1, 'the lone street is dropped');
  const seen = new Set([0]); const stack = [0];
  while (stack.length) { const v = stack.pop(); for (const [eid] of city.adj[v]) { const e = city.E[eid]; for (const w of [e.a, e.b]) if (!seen.has(w)) { seen.add(w); stack.push(w); } } }
  assert.equal(seen.size, city.n, 'every vertex reached');
  assert.ok(!city.E.some((e) => e.cls === 5), 'no service road left');
});

test('one-ways, and the bicycles\' exceptions', () => {
  const city = miniCity();
  for (const e of byName(city, 'Via Due')) {
    assert.ok(e.flags & F.ONEWAY, 'one-way for cars');
    assert.ok(e.flags & F.CONTRAFLOW, 'a contraflow lane');
    assert.ok(!(e.flags & F.BIKE_ONEWAY), 'bicycles both ways');
  }
  for (const e of byName(city, 'Via Tre')) {
    assert.ok(e.flags & F.ONEWAY && e.flags & F.BIKE_ONEWAY, 'one-way for everyone');
    assert.ok(e.flags & F.TRAM, 'tram tracks found alongside');
    assert.equal(e.rough, 1, 'sett');
  }
  for (const e of byName(city, 'Via Uno')) assert.equal(e.flags & (F.ONEWAY | F.BIKE_ONEWAY), 0);
});

test('walking, porticoes, cycleways, signals', () => {
  const city = miniCity();
  assert.ok(byName(city, 'Via Quattro').every((e) => e.flags & F.WALK && e.flags & F.NOCAR));
  assert.ok(byName(city, 'Portico').every((e) => e.flags & F.COVERED && e.flags & F.WALK));
  assert.ok(byName(city, 'Pista').every((e) => e.flags & F.CYCLE && !(e.flags & F.WALK) && e.cls === 8));
  const sig = byName(city, 'Via Uno').flatMap((e) => e.sig);
  assert.equal(sig.length, 1);
  assert.ok(Math.abs(sig[0] - 50) < 3, `the signal 50 m along (${sig[0]})`);
  const st = bundleStats(miniBundle());
  assert.equal(st.signals, 1);
  assert.ok(st.coveredKm > 0.15 && st.tramKm > 0.15);
});

test('places: kinds, names, doors, fountains, bicycle shops', () => {
  const b = miniBundle();
  const city = miniCity();
  const kinds = city.pois.map((p) => p.kind).sort();
  assert.deepEqual(kinds, ['asian', 'cafe', 'florist', 'ice_cream', 'kebab', 'pharmacy', 'pizzeria', 'supermarket']);
  assert.equal(city.pois.find((p) => p.kind === 'pizzeria').name, 'Pizzeria Esempio');
  assert.equal(city.addrs.length, 9, 'eight door nodes and a building');
  assert.ok(city.addrs.some((a) => a.street === 'Via Uno' && a.num === '5'));
  assert.equal(city.fountains.length, 2);
  assert.deepEqual(city.fountains.map((f) => f.local).sort(), [false, true], 'the nasone is known as one');
  assert.equal(city.bikeShops.length, 1);
  assert.equal(b.buildings.length, 1);
  assert.equal(b.buildings[0][0], 18, 'five levels, rounded to the metre');
  assert.equal(b.parks.length, 1);
  for (const p of city.pois) assert.ok(p.at.dist < 60, `${p.kind} is on a street`);
});

test('kinds of places from their tags', () => {
  assert.equal(poiKind({ amenity: 'restaurant', cuisine: 'pizza;italian' }), 'pizzeria');
  assert.equal(poiKind({ amenity: 'fast_food', cuisine: 'burger' }), 'burger');
  assert.equal(poiKind({ amenity: 'cafe', cuisine: 'bubble_tea' }), 'drinks');
  assert.equal(poiKind({ shop: 'greengrocer' }), 'greengrocer');
  assert.equal(poiKind({ shop: 'wine' }), 'drinks_shop');
  assert.equal(poiKind({ amenity: 'pharmacy' }), 'pharmacy');
  assert.equal(poiKind({ amenity: 'bench' }), null);
});
