// The multiplayer board: every browser follows the same ordered events with the same clock and
// ends in the same state, whenever each heard them (a slow line rolls back and plays again);
// the first to claim an order gets it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniWorld, LUNCH } from './helpers.mjs';
import { createTimeline, localRoom } from '../src/timeline.js';
import { riderOf } from '../src/shift.js';

async function session(bots = 2) {
  const W = await miniWorld();
  const day = (id) => W.G.days.find((d) => d.id === id);
  let clock = 1_000_000;
  const room = localRoom({ now: () => clock });
  room.start();
  const events = [];
  room.on((e) => events.push(e));
  room.send('start', { seed: 'mp', day: 'lunch', bots }, 1);
  return { W, day, room, events, tick: (ms) => { clock += ms; }, now: () => room.now() };
}

test('two browsers, the same events heard at different times, the same shift', async () => {
  const s = await session();
  const { W, room } = s;
  // Anna (1) and Bruno (2) join; they claim orders, one each, and race for a third.
  room.send('rider', { name: 'Anna', color: '#e05a3a' }, 1);
  room.send('rider', { name: 'Bruno', color: '#3a7ae0' }, 2);
  const A = createTimeline(W, { day: s.day, lag: 300 });
  const B = createTimeline(W, { day: s.day, lag: 300 });
  // A hears everything at once; B hears each event 0 to 3 seconds late, out of step.
  const late = [];
  let next = 0;
  const feed = () => {
    while (next < s.events.length) { const e = s.events[next++]; A.add(e); late.push({ e, at: s.now() + ((e.seq * 7919) % 3000) }); }
    for (const x of late.filter((y) => y.at <= s.now())) B.add(x.e);
    for (let i = late.length - 1; i >= 0; i--) if (late[i].at <= s.now()) late.splice(i, 1);
  };
  let raced = false; const claimed = new Set();
  for (let ms = 0; ms < 240_000; ms += 250) {
    s.tick(250); feed();
    A.advance(s.now()); B.advance(s.now());
    const v = A.view();
    if (v && ms % 5000 === 0) {
      const open = v.orders.filter((o) => o.status === 'open' && o.created + 20 <= v.t && !claimed.has(o.id));
      if (open[0]) {
        // Both want the same order: the room's first come wins.
        const r1 = room.claim(`order:${open[0].id}`, 1); const r2 = room.claim(`order:${open[0].id}`, 2);
        assert.ok(r1.ok && !r2.ok && r2.owner === 1);
        claimed.add(open[0].id); raced = true;
      }
    }
  }
  s.tick(10_000); for (const x of late) B.add(x.e); A.advance(s.now()); B.advance(s.now());
  assert.ok(raced);
  assert.equal(A.st.step, B.st.step);
  assert.equal(A.fingerprint(), B.fingerprint(), 'both browsers agree');
  assert.ok(B.rollbacks > 0, 'B played some slots again');
  const anna = riderOf(A.st, 1);
  assert.ok(anna.active.length + anna.deliveries > 0, 'Anna has orders');
  assert.ok(A.st.orders.filter((o) => o.rider === 2).length === 0, 'Bruno lost every race');
});

test('a late joiner rebuilds the shift from the events and agrees', async () => {
  const s = await session();
  const { W, room } = s;
  room.send('rider', { name: 'Anna' }, 1);
  const A = createTimeline(W, { day: s.day, lag: 300 });
  for (let i = 0; i < 300; i++) {
    s.tick(400);
    for (const e of s.events.slice(A.events.length)) A.add(e);
    A.advance(s.now());
    if (i === 120) { const o = A.view().orders.find((x) => x.status === 'open' && x.created + 20 <= A.view().t); if (o) room.claim(`order:${o.id}`, 1); }
    if (i === 200) room.send('leave', {}, 1);
  }
  const C = createTimeline(W, { day: s.day, lag: 300 });
  for (const e of [...s.events].reverse()) C.add(e);
  C.advance(s.now());
  assert.equal(C.fingerprint(), A.fingerprint());
  assert.equal(riderOf(C.st, 1).human, false, 'Anna left: a computer rider took her seat');
});

test('the view shows the open slot\'s events at once', async () => {
  const s = await session(0);
  const { W, room } = s;
  room.send('rider', { name: 'Anna' }, 1);
  const A = createTimeline(W, { day: s.day, lag: 300 });
  let o = null;
  for (let i = 0; i < 400 && !o; i++) { s.tick(500); for (const e of s.events.slice(A.events.length)) A.add(e); A.advance(s.now()); o = A.view().orders.find((x) => x.status === 'open' && x.created + 20 <= A.view().t); }
  assert.ok(o);
  room.claim(`order:${o.id}`, 1);
  for (const e of s.events.slice(A.events.length)) A.add(e);
  assert.equal(A.st.orders.find((x) => x.id === o.id).status, 'open', 'not played yet');
  assert.equal(A.view().orders.find((x) => x.id === o.id).status, 'taken', 'but shown taken');
  assert.equal(LUNCH(W.G).id, 'lunch');
});
