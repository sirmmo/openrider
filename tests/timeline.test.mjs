// The multiplayer board: every browser follows the same ordered events with the same clock and
// ends in the same state, whenever each heard them (a slow line rolls back and plays again);
// the first to claim an order gets it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniWorld, LUNCH } from './helpers.mjs';
import { createTimeline, localRoom, gameSpeed } from '../src/timeline.js';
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

// The game speed: the start event's `speed` multiplies [time] scale for the whole shift.
async function scripted(speed) {
  const W = await miniWorld();
  const day = (id) => W.G.days.find((d) => d.id === id);
  const { scale, step } = W.G.time;
  let clock = 2_000_000;
  const room = localRoom({ now: () => clock });
  room.start();
  const events = [];
  room.on((e) => events.push(e));
  const data = { seed: 'speedy', day: 'lunch', bots: 2 };
  if (speed !== undefined) data.speed = speed;
  room.send('start', data, 1);
  room.send('rider', { name: 'Anna' }, 1);
  const A = createTimeline(W, { day, lag: 300 });
  const feed = () => { for (const e of events.slice(A.events.length)) A.add(e); A.advance(room.now()); };
  feed();
  // The script, in game time: every 4 steps, half a step in, Anna takes the nearest order she
  // can, picks up what is ready and delivers what she carries. Room ms per game second: 1000 / (scale × speed).
  const msPer = 1000 / (scale * (speed ?? 1));
  const times = [];
  for (let k = 0; k < 150; k++) {
    clock += (step / 2) * msPer; feed();
    if (k % 4 === 0) {
      const v = A.view(); const R = riderOf(v, 1);
      times.push(A.time(room.now()));
      const mine = v.orders.filter((o) => o.rider === 1);
      for (const o of mine) if (o.status === 'picked') room.send('deliver', { order: o.id, q: 88 }, 1);
      for (const o of mine) if (o.status === 'taken' && o.ready <= v.t) room.send('pickup', { order: o.id }, 1);
      const open = v.orders.find((o) => o.status === 'open' && o.created + W.G.rating.delay <= v.t);
      if (open && R.active.length < 2) room.claim(`order:${open.id}`, 1);
    }
    clock += (step / 2) * msPer; feed();
  }
  const real = clock - 2_000_000;
  clock += 3 * step * msPer; feed();
  return { A, times, real, anna: riderOf(A.st, 1) };
}

test('a shift at 2×: twice the game time a real second, the same shift in game time', async () => {
  const one = await scripted(1); const two = await scripted(2); const none = await scripted(undefined);
  assert.equal(one.A.speed, 1); assert.equal(two.A.speed, 2); assert.equal(none.A.speed, 1, 'no speed is 1');
  assert.equal(two.A.scale, 2 * one.A.scale);
  assert.equal(two.A.stepMs, one.A.stepMs / 2);
  assert.equal(two.real * 2, one.real, 'half the real time');
  assert.deepEqual(two.times, one.times, 'the same game times along the way');
  assert.ok(one.anna.deliveries > 0, 'Anna delivered');
  assert.equal(two.anna.pay, one.anna.pay); assert.equal(two.anna.deliveries, one.anna.deliveries);
  assert.equal(two.A.st.step, one.A.st.step);
  assert.equal(two.A.fingerprint(), one.A.fingerprint(), 'the same state, at any speed');
  assert.equal(none.A.fingerprint(), one.A.fingerprint(), 'a start without a speed is 1×');
});

test('the room clock to game time, at 1, 1.5 and 3; bad speeds are 1', async () => {
  const W = await miniWorld();
  const day = (id) => W.G.days.find((d) => d.id === id);
  for (const speed of [1, 1.5, 3]) {
    const room = localRoom({ now: () => 10_000 }); room.start();
    const T = createTimeline(W, { day, lag: 0 });
    room.on((e) => T.add(e));
    room.send('start', { seed: 's', day: 'lunch', bots: 0, speed });
    assert.equal(T.time(1000), W.G.time.scale * speed, `${speed}×: a real second`);
    assert.equal(T.settings.speed, speed);
    T.advance(60_000);
    assert.equal(T.st.t, Math.floor(60 * W.G.time.scale * speed / W.G.time.step) * W.G.time.step, `${speed}×: a minute's steps`);
  }
  for (const bad of [0, -1, 'fast', null, 99, NaN]) assert.equal(gameSpeed(bad), 1, String(bad));
  assert.equal(gameSpeed('2'), 2);
  assert.equal(createTimeline(W, { speed: 2 }).speed, 2, 'opts.speed before the start');
});
