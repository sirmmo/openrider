# The shift: orders and money

The shift (`shift.js`) is the state every browser shares: plain JSON, changed only by `step` (the
clock moves on `[time] step` game seconds) and `apply` (a rider's command), so its FNV
fingerprint says whether two browsers agree. Where a person's rider is on the street is *not* in
it; what moves money is, with the game time it happened.

## The clock

`[time] scale` game seconds pass in a real second, and a step is `[time] step` game seconds.
Rider uses 6 and 12: an hour and a half's shift is fifteen minutes of play, a step two seconds.

A shift may be played faster: its **game speed**, one of `[time] speeds` (Rider: 1, 1.5, 2 and 3),
chosen before it starts and kept in the `start` event (see [the timeline](multiplayer.html)),
multiplies `scale` for the whole shift. At 2 a step takes one real second and the shift half the
time. The shift never sees it: orders, promises, preparation, pay and the computer riders' ride per
step are in game time, so the same events at the same game times give the same shift, with the same
fingerprint, at any speed. A game moves its own rider and traffic by `dt × speed` (rider.js and
traffic.js take real seconds) so that riding keeps to game time too.

## Orders

Each step, each kind of order (`[[kind]]`) is drawn from a Poisson law with mean

    riders (at least board.min_riders) × board.per_rider × share × curve(hour) × demand × rain × step / 3600

where the share is the kind's `weight` times the square root of how many places of its kinds the
city has, over all kinds' (a pizza town orders pizza), the curve is the kind's demand by hour
(`[curve]`), `demand` the scripts' factor, and rain `board.rain_demand` when it rains.

An order comes from a random place of its kind and goes to a door chosen where GlassBox's
**Appetite** map is high, between `board.min_km` and `board.max_km` as the crow flies. Fixed when
it appears: the route's length by bicycle (its pay), the time to prepare (`prep`, minutes), the
promised time (`due` minutes of slack after it is ready, plus the ride at `board.ref_speed`), the
offer, and whether anyone will open the door (`board.noshow`, `board.night_noshow` after nine).
An order nobody takes leaves the board after `board.offer` seconds. A shift starts with a few
minutes' orders on the board (`board.warm` steps).

## Appetite (GlassBox)

The city is cut in districts (`board.district` metres). A `homes` unit sits in every district with
doors and a `kitchens` unit in every district with places; the game's `.gbx` rules make them emit
**Appetite**, which spreads to the next districts and fades (`[[map]]`). The engine sets each
district's factor to its doors against the average times the meals' curve of the hour, and takes
Appetite away where an order is delivered (`board.appetite_take`).

## Commands

| Command | Fields | |
|---|---|---|
| `rider` | `name`, `color`, `rating`, `stima` | a person's rider enters the shift (or comes back) |
| `accept` | `order` | from a room's `claim`; the order must be open and visible to the rider |
| `pickup` | `order` | once it is ready |
| `deliver` | `order`, `q` | the food's quality, 0..100 |
| `drop` | `order` | give it back (the rating suffers) |
| `leftover` | `order`, `how` (`eat`, `share`, `gift`), `to` | a no-show's food |
| `spend` | `item` | a `[[service]]`: a coffee, a repair, a fine |
| `claim`, `release` | | a person back, or gone (a computer rider takes the seat; what it had accepted goes back) |

Each carries `at`, the game time it happened, kept within its step.

## Money

A delivery pays the **offer** (`pay.base + pay.per_km × km + kind.extra`, plus the scripts'
`surge`, `pay.peak` when the demand curve is high and `pay.rain` in the rain, times the city's pay
level), an **early bonus** (up to `pay.early`, for ten minutes early), and maybe a **tip**: likelier
for a good delivery (quality squared), on time, in a city that tips, for a kind that does, from a
neighbourhood that knows the rider's kindness (**stima**: +1 for each meal shared, +2 for each
given away). A **no-show** pays `pay.noshow` of the offer and leaves the food with the rider.

The **rating** is an exponential average of each delivery's score (on time and good: `on_time`;
late or worse: `late`; very late or spoiled: `poor`; dropped: `dropped`). Below `rating.priority`
a rider sees new orders `rating.delay` seconds after the others: the algorithm's favour.

## Computer riders

They are riders in the state (`bots.js`), so every browser moves them alike: each step a bot rides
its route for the step's time at its speed (a bicycle's times `bots.speed`), takes the best order
for the way within `bots.reach` km when free (with chance `bots.accept` a step), waits at the
kitchen, rides to the door, and eats what nobody fetched.

## Defaults

<!-- defaults -->
