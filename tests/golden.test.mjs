// The shift as it was before the arcade rules: fixed scenarios and their fingerprints, recorded
// from the engine before arcade.js existed. A change here means a realistic shift (or a save, or
// an online room's fingerprint) would no longer agree with an older browser's: it must not happen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniWorld, LUNCH } from './helpers.mjs';
import { newShift, step, apply, fingerprint } from '../src/shift.js';
import { createTimeline, localRoom } from '../src/timeline.js';

/** A scripted shift: a rider accepts, picks up and delivers what it can, bots ride. */
export function scripted(W, extra = {}) {
  const st = newShift(W, { seed: 'golden', day: LUNCH(W.G), riders: [{ seat: 1, name: 'Anna', color: '#e05a3a' }], bots: 2, ...extra });
  for (let i = 0; i < 240; i++) {
    const R = st.riders.find((r) => r.seat === 1);
    if (i % 7 === 0) { const o = st.orders.find((x) => x.status === 'open' && x.created + 25 <= st.t); if (o) apply(W, st, { op: 'accept', faction: 1, order: o.id, at: st.t }); }
    for (const id of [...R.active]) {
      const o = st.orders.find((x) => x.id === id);
      if (o.status === 'taken' && st.t >= o.ready + 40) apply(W, st, { op: 'pickup', faction: 1, order: id, at: st.t });
      else if (o.status === 'picked' && st.t >= o.picked + 200) apply(W, st, { op: 'deliver', faction: 1, order: id, q: 88, at: st.t });
    }
    for (const id of [...R.leftovers]) apply(W, st, { op: 'leftover', faction: 1, order: id, how: 'gift', at: st.t });
    if (i === 30) apply(W, st, { op: 'spend', faction: 1, item: 'coffee', at: st.t });
    step(W, st);
  }
  return st;
}

/** The same through a timeline and a local room, with a start event's extra data. */
export function timed(W, startExtra = {}) {
  let clock = 1_000_000; const room = localRoom({ now: () => clock }); room.start();
  const tl = createTimeline(W, { day: () => LUNCH(W.G), lag: 0 });
  room.on((e) => tl.add(e));
  room.send('start', { seed: 'golden-tl', day: 'lunch', bots: 2, ...startExtra }, 1);
  room.send('rider', { name: 'Anna', color: '#e05a3a', rating: 4.8 }, 1);
  for (let ms = 0; ms < 240_000; ms += 250) {
    clock += 250; tl.advance(room.now());
    if (ms % 5000 === 0) { const v = tl.view(); const o = v.orders.find((x) => x.status === 'open' && x.created + 25 <= v.t); if (o) room.claim(`order:${o.id}`, 1); }
    if (ms % 7000 === 0) { const v = tl.view(); const o = v.orders.find((x) => x.rider === 1 && x.status === 'taken' && v.t >= x.ready); if (o) room.send('pickup', { order: o.id }, 1); }
    if (ms % 11000 === 0) { const v = tl.view(); const o = v.orders.find((x) => x.rider === 1 && x.status === 'picked'); if (o) room.send('deliver', { order: o.id, q: 90 }, 1); }
  }
  tl.advance(room.now());
  return tl;
}

export const GOLDEN = { scripted: 'a0df1c63aa3fc6db', timed: '54a89a05ab193f9e' };

test('a realistic shift ends as it always has (fingerprints recorded before the arcade rules)', async () => {
  const W = await miniWorld();
  assert.equal(fingerprint(scripted(W)), GOLDEN.scripted);
  assert.equal(timed(W).fingerprint(), GOLDEN.timed);
});
