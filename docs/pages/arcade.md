# Arcade rounds

The same shared shift can be played as an **arcade round**: a few minutes of real time, orders
popping up around each rider, points, combos, objectives. It is `arcade.js`, switched on by the
`start` event's `rules` (`{ mode: "arcade", ... }`); a start without them (or with any other mode)
is a realistic shift exactly as before. A fixed test (`tests/golden.test.mjs`) keeps the
realistic shift's fingerprints as they were recorded before arcade rounds existed, and one in
`tests/arcade.test.mjs` checks that a realistic shift ignores the arcade's events.

## Rules

Every rule is off unless the start names it `true`, so a game can let its players switch each one:

| rule | |
|---|---|
| `combo` | deliveries chained without idling multiply the points (×2, ×3, up to `combo_max`); a pickup keeps the chain alive; a late drop breaks it |
| `timeBonus` | an on-time delivery adds `time_bonus` seconds to the round, up to `max_round` |
| `quickKitchens` | orders are ready, or almost ready (`almost`: a few seconds; picked up as they come out, they are fresh: `fresh` more points); off, the kinds' own preparation times |
| `specials` | now and then, one at a time: a wedding cake (fragile), a forgotten passport (to the door nearest a railway), cat food (evenings), a birthday surprise (delivered within `birthday_window` seconds of its moment) |
| `streetEvents` | at fixed moments from the seed: a market, roadworks or a parade close a street (`closedStreets(st)`: ridden at walking pace, unless hopped), a festival pays `festival` more around it |
| `perfectStop` | a delivery event's `perfect: true` scores `perfect` |
| `skill` | `style` events count (what a rider's own riding earned, capped at `style_per_event` an event) |
| `relaxed` | everything `relaxed` times slower: rounds, promises, the combo's window, orders' lives |
| `steal`, `relay`, `teams`, `live`, `party` | a room's party rules (below) |

## The board

Each step, for each person's rider, orders are kept around where it last was (a `here` event, the
kitchen of its last pickup, the door of its last delivery, the hub at first): `per_rider` open
orders whose kitchens are within `near` metres, more during a rush. A new one comes from a kitchen
of a kind that fits a backpack (`max_size`), goes to a door `drop_min` to `drop_max` metres away,
lives `life` seconds unless taken, and is promised `due_base` + km × `due_per_km` seconds after it is
ready. One order near each rider is **hot** (`hot` times the points, a shorter life). The computer
riders take what they find, as in a shift.

Points: `points` + km × `per_km` (rounded to tens), times the hot or special factor; then on time
(a quick one: `early` more) or late (`late`), the food's state, fresh food, rain (`rain` more), a
festival, a second order still in the bag (`stack`), the combo, a perfect stop. Money is paid as in
a shift (a smaller offer, its tips), so a career's wallet still grows.

## Party rules

- **Steal the order** (`steal`): a rider who rides through a rival claims `steal:<order>:<n>`,
  where `n` is how many times the order has been stolen: the server's first-come-wins claim decides
  between two thieves, and the shift checks the rest: the order is carried, its carrier is not a
  team-mate, `protect` seconds have passed since its pickup (or its last steal), and the thief's
  last steal was `steal_cooldown` seconds ago. A computer rider can be robbed too.
- **Relay** (`relay`, with `teams`): a `relay {order, to}` event hands a carried order to a
  team-mate: `relay_points` for both. Teams come with each person's `rider {team}` event.
- **Live events** (`live`): a rush (`rush_more` orders more for `rush_for` seconds), a storm (rain
  for `storm_for` seconds: rain pays more), a golden order (`golden` times the points, near the
  riders), at a quarter, a half and three quarters of the round.
- `party: "race"`: the round ranks by deliveries, then points; otherwise by points.

`standings(st)` ranks a round (with the teams' sums), `awards(st)` gives the podium's awards (the
fastest delivery, the kindest, the best combo, the most shortcuts, the thief, the relay), and
`objectiveValue(st, seat, {kind, n, of})` measures a round's objectives: deliveries, score, combo,
kind (on-time deliveries of a kind), ontime (none late), gift, hand (on foot), perfect, hot, fresh,
special, stack, drift, hop, slip, shortcut, steal, relay. All of it comes from the shared state, so
every browser shows the same podium.

## Riding, in a round or not

`rider.js` takes a few options a game may use in any mode: `world.feel` (acceleration, braking,
moving across the street), `world.boost` (a top speed and acceleration factor: an espresso, a
slipstream), `world.skill.drift` (a turn chosen before the junction, taken fast, keeps its pace:
a `drift` event), `world.skill.hop` with `input.hop` (a moment in the air: over tram rails without
catching a wheel, over cobbles without shaking, past a car's bumper), `world.amber` (`amber`
events for amber lights run), `world.closed` (streets walked). `traffic.update` takes the signals'
`period`. Without them, a rider rides as it always has.

## Numbers

`[arcade]` in game.toml, real seconds at speed 1 (the engine multiplies them by `[time] scale`):

<!-- ARCADE -->

`[[round]]` tables describe a game's rounds (`G.rounds`): `id`, `city`, `level`, `start` (the
hour), `date`, `rain`, `secs`, `objective = [{ kind, n, of }]`.
