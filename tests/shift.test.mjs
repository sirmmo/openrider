// The shared shift: the order generator, the economy, no-shows and their food, the computer
// riders, replays and fingerprints.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { miniWorld, LUNCH } from './helpers.mjs';
import { newShift, step, apply, results, replay, fingerprint, riderOf } from '../src/shift.js';
import { rates, curveAt } from '../src/orders.js';
import { deliveryPay, money, kitOf, canBuy, buy } from '../src/economy.js';

const opts = (W, more = {}) => ({ seed: 'test', day: LUNCH(W.G), riders: [{ seat: 1, name: 'Anna', color: '#e05a3a' }], bots: 2, ...more });
const run = (W, st, n) => { for (let i = 0; i < n; i++) step(W, st); };

test('orders come from places of their kind, to doors, the same for the same seed', async () => {
  const W = await miniWorld();
  const a = newShift(W, opts(W)); const b = newShift(W, opts(W));
  run(W, a, 60); run(W, b, 60);
  assert.equal(fingerprint(a), fingerprint(b), 'the same seed, the same shift');
  assert.ok(a.orders.length >= 5, `orders appeared (${a.orders.length})`);
  for (const o of a.orders) {
    const k = W.byId.get(o.kind); const poi = W.city.pois[o.from];
    assert.ok(k.from.includes(poi.kind), `${o.kind} from a ${poi.kind}`);
    assert.ok(W.city.addrs[o.to], 'to a door');
    assert.ok(o.offer > 0 && o.due > o.ready && o.ready >= o.created);
  }
  const c = newShift(W, opts(W, { seed: 'other' })); run(W, c, 60);
  assert.notEqual(fingerprint(a), fingerprint(c), 'another seed, another shift');
});

test('demand follows the hour: more orders at the lunch peak', async () => {
  const W = await miniWorld();
  const meals = W.G.curves.meals;
  assert.ok(curveAt(meals, 13 * 3600) > 2 * curveAt(meals, 10 * 3600));
  const st = newShift(W, opts(W));
  const at = (h) => { st.start = h * 3600; st.t = 0; return rates(W, st).reduce((s, r) => s + r.mean, 0); };
  assert.ok(at(13) > at(16) * 2);
});

test('a delivery: accept, wait for it, pick up, deliver; paid, rated', async () => {
  const W = await miniWorld();
  const st = newShift(W, opts(W, { bots: 0 }));
  while (!st.orders.length) step(W, st);
  const o = st.orders[0];
  assert.equal(apply(W, st, { op: 'accept', faction: 1, order: o.id, at: st.t }).why, 'not-yet', 'the algorithm shows new orders to the best rated first');
  step(W, st);
  assert.equal(apply(W, st, { op: 'accept', faction: 1, order: o.id, at: st.t }).ok, true);
  assert.equal(apply(W, st, { op: 'accept', faction: 1, order: o.id }).ok, false, 'not twice');
  assert.equal(apply(W, st, { op: 'pickup', faction: 1, order: o.id }).why, 'not-ready');
  while (st.t < o.ready) step(W, st);
  assert.equal(apply(W, st, { op: 'pickup', faction: 1, order: o.id, at: st.t }).ok, true);
  o.noShow = false;
  step(W, st);
  assert.equal(apply(W, st, { op: 'deliver', faction: 1, order: o.id, q: 95, at: st.t }).ok, true);
  const r = riderOf(st, 1);
  assert.equal(r.deliveries, 1);
  assert.ok(r.pay >= o.offer, 'the offer, and a bonus for being early');
  assert.ok(r.rating > W.G.rating.start, 'on time, in good shape: the rating goes up');
  assert.equal(o.status, 'done');
});

test('pay: early, late, tips, money', async () => {
  const W = await miniWorld();
  const st = newShift(W, opts(W));
  const o = { offer: 4, due: 1000, kind: 'hot' };
  const early = deliveryPay(W, st, o, 400, 100, { stima: 0 });
  const late = deliveryPay(W, st, o, 1000 + 20 * 60, 40, { stima: 0 });
  assert.ok(early.early > 0 && late.early === 0);
  assert.equal(late.late, 20);
  assert.equal(late.tip, 0, 'no tip for a cold, late meal');
  assert.ok(late.score < early.score);
  let tips = 0; for (let i = 0; i < 400; i++) tips += deliveryPay(W, st, o, 400, 100, { stima: 0 }).tip > 0;
  assert.ok(tips > 40 && tips < 250, `some tips (${tips}/400)`);
  assert.deepEqual(money({ pay: 10, tips: 2.5, bonus: 1, spent: 3.2 }), { gross: 13.5, spent: 3.2, net: 10.3 });
});

test('a no-show: paid the fee, left with the food; eat it, share it, give it away', async () => {
  const W = await miniWorld();
  const st = newShift(W, opts(W, { riders: [{ seat: 1, name: 'Anna' }, { seat: 2, name: 'Bruno' }], bots: 0 }));
  run(W, st, 30);
  const take = (seat) => {
    const o = st.orders.find((x) => x.status === 'open');
    apply(W, st, { op: 'accept', faction: seat, order: o.id });
    st.t = Math.max(st.t, o.ready);
    apply(W, st, { op: 'pickup', faction: seat, order: o.id, at: st.t });
    o.noShow = true;
    return { o, res: apply(W, st, { op: 'deliver', faction: seat, order: o.id, q: 80, at: st.t }) };
  };
  const a = take(1); const b = take(1); const c = take(2);
  assert.equal(a.res.noShow, true);
  const anna = riderOf(st, 1); const bruno = riderOf(st, 2);
  assert.equal(a.o.status, 'noshow');
  assert.equal(anna.noShows, 2);
  assert.deepEqual(anna.leftovers, [a.o.id, b.o.id]);
  assert.ok(anna.pay > 0, 'the platform pays the fee');
  assert.equal(apply(W, st, { op: 'leftover', faction: 1, order: a.o.id, how: 'share', to: 2 }).ok, true);
  assert.equal(bruno.received, 1); assert.equal(anna.shared, 1);
  assert.ok(anna.stima === 1 && bruno.stima === 1, 'sharing earns both some stima');
  assert.equal(apply(W, st, { op: 'leftover', faction: 1, order: b.o.id, how: 'gift' }).ok, true);
  assert.equal(anna.kindness, 1); assert.equal(anna.stima, 3);
  assert.equal(apply(W, st, { op: 'leftover', faction: 1, order: b.o.id, how: 'eat' }).ok, false, 'given away already');
  assert.equal(apply(W, st, { op: 'leftover', faction: 2, order: c.o.id, how: 'eat' }).ok, true);
  assert.equal(c.o.status, 'eaten');
  const res = results(W, st, 1, LUNCH(W.G));
  assert.equal(res.shared, 1); assert.equal(res.given, 1);
});

test('the computer riders work the board and every order\'s story ends', async () => {
  const W = await miniWorld();
  const st = newShift(W, opts(W, { riders: [], bots: 3 }));
  while (!st.over) step(W, st);
  const bots = st.riders.filter((r) => r.bot);
  assert.equal(bots.length, 3);
  const done = st.orders.filter((o) => o.status === 'done' || o.status === 'noshow');
  assert.ok(done.length >= 6, `bots delivered (${done.length})`);
  assert.ok(st.orders.every((o) => ['done', 'noshow', 'gone', 'returned', 'eaten', 'shared', 'given'].includes(o.status)), 'no order left hanging');
  assert.ok(bots.every((r) => r.leftovers.length === 0), 'bots eat what nobody fetched');
});

test('a shift is its settings and its log: replays agree', async () => {
  const W = await miniWorld();
  const o = opts(W);
  const st = newShift(W, o);
  const log = [];
  for (let i = 0; i < 40; i++) {
    const open = st.orders.find((x) => x.status === 'open' && x.created + 20 <= st.t);
    if (open && i % 7 === 0) { const c = { op: 'accept', faction: 1, order: open.id, at: st.t + 5 }; apply(W, st, c); log.push(c); }
    step(W, st); log.push({ op: 'step' });
  }
  assert.equal(fingerprint(replay(W, o, log)), fingerprint(st));
});

test('the kit: buying, what it adds up to', async () => {
  const W = await miniWorld();
  const G = W.G;
  let career = { money: 50, owned: ['bike', 'backpack'], kit: { bike: 'bike', bag: 'backpack' } };
  assert.equal(canBuy(G, career, 'ebike').why, 'money');
  assert.equal(canBuy(G, career, 'bike').why, 'owned');
  career = buy(G, career, 'thermal');
  assert.equal(career.money, 5);
  const kit = kitOf(G, career.kit);
  assert.equal(kit.bag.id, 'thermal'); assert.equal(kit.capacity, 4); assert.equal(kit.insulated, true);
  assert.throws(() => buy(G, career, 'ebike'));
});
