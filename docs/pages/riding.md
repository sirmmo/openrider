# Riding the street graph

A person's rider is simulated in their own browser (`rider.js`), every frame, and is not part of
the shared state: the others see it through the room's state channel.

## On the graph, not free in 2D

The bicycle is always **on a street**: an edge, a direction along it, metres from its start, and
a lateral offset across it (within the street's width: keeping right by default, pushed by the
keys to weave past a car or to hug the kerb riding the wrong way). Why the graph rather than free
movement among buildings:

- the city's rules are rules of the streets (one-ways and their bicycle exceptions, pedestrian
  streets, porticoes, cobbles, tram tracks, signals): on the graph the bicycle always knows which
  street it is on and what holds there;
- nothing snags on a building's corner, which matters with a thumb on a phone;
- another rider's position is two numbers, cheap to send and easy to smooth;
- the app's route and the computer riders use the same graph.

## Steering

At each junction the way on is chosen (`choose`):

- **keys** (relative): left and right pick the next left or right turn (and move across the
  street), nothing pressed goes the straightest way; down when stopped turns round;
- **a touch stick** (absolute): the branch nearest the stick's direction; pulling it back stops
  the bicycle and turns it round;
- **tap-to-go**: a tapped place, ridden to by the app's route (`follow`).

A dead end stops the bicycle. A vehicle never takes an edge it may not (`mayRide`): a scooter no
paths, cycleways or the wrong way; a cargo bike no steps; nobody a trunk road.

## Speed

The bicycle's top speed (`vmax`) times: a cycle lane (×1.08), the surface (×0.85 sett, ×0.68
cobbles), the climb (`1 − climb × grade`, an e-bike with battery climbs at 1.5), a descent (up to
×1.25), a flat tyre (×0.45), the wrong way (×0.65), hunger and thirst, the load (heavy groceries,
on a cargo bike less), rain. Walking the bicycle is 3.2 m/s, steps 1.6.

## On foot: delivering by hand

Sometimes the door is quicker on foot: up a flight of steps, through a passage, back along a
one-way street. `park(r)` locks the bicycle where the rider stands (`r.parked`: its edge, place
and heading; the game draws it); from then the rider **walks with the bag** by the walk profile
(`route.js`'s `walk`: steps at 2.5 m/s, everything else 3.2, climbs slower, either way along
one-ways, never a trunk road; `mayRide` follows it). On foot nothing happens to the bicycle (no
wear, punctures or chains), there is no red light to run nor tram rail to catch, a kilometre costs
`foot_km` of the energy, shaking `foot_shake` of the food's (a soup carried by hand barely
spills), and heavy bags slow the walk a little (`foot_load`, at most a quarter). `unpark(r)`, once
back within 15 m of it, puts the rider on the bicycle again, as it was left.

Whether it is worth it is a pure function, `byHand(city, from, to, profile, { scale, dir })`
(`route.js`): the walk route and the vehicle's, in game seconds. Walking there counts locking
the bicycle (`HAND.lock`, 30 s); the round trip counts the walk back and the unlock (`HAND.unlock`,
20 s) against riding there and back. Walking is `better` when it reaches the door at least
`HAND.minGain` (60 s) or `HAND.minShare` (a quarter of the ride) sooner, within `HAND.reach`
(400 m of walking), and its round trip is no longer than the ride's. A scooter that may not enter
a pedestrian quarter always gains. Every browser gets the same answer (routes break ties alike).

## The body and the kit

Per game minute and per kilometre (the `[body]` table): energy (riding uphill costs more, an
e-bike or a scooter less; thirst and a wet chill make it worse; standing still restores it),
water (heat makes it worse), the phone's battery (a new phone lasts longer), an e-bike's battery
(by its range), getting wet in the rain (not on covered ways, much less in rain gear), the
bicycle's wear (more on cobbles).

<!-- body -->

## Hazards

- **Punctures** (per metre, more on rough streets and with a worn bicycle, less with
  puncture-proof tyres) and **dropped chains** (a worn bicycle).
- **Tram tracks:** turning across them at speed, or weaving across them, may catch a wheel; in the
  rain the chance is three times as high. A fall costs energy, wear and the food's quality.
- **Signals:** passing a red light faster than 2.5 m/s is an event (the game may fine it); so is
  passing a signal at night without lights.
- **Traffic** (`traffic.js`): a rider who rides into a car falls; a car that reaches a rider
  standing still stops and honks.

## The food

Each order carried has a quality (100 at pick-up). Per game minute it loses its kind's `heat`
(×0.35 in an insulated bag, ×1.3 in the rain without one); shaking costs its kind's `shake` times
the surface's roughness and the square of the speed; a fall costs its kind's `fragile`. The
delivery carries the quality, which decides the tip and the rating.
