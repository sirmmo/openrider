# The timeline and multiplayer

A shift is played from a clock and a stream of ordered events (`timeline.js`). Online, the stream
is a **realtime room** on Lilienstern's game server (`wss://lilienstern.fantasymaps.org/rt`, see
Lilienstern's [realtime rooms](https://ingmmo.com/lilienstern/realtime.html)): every event has the
room's sequence number and the server's time. Solo, a local room (`localRoom`) numbers events and
times them from a clock that can stop.

## The canonical order

The host's `start` event fixes T0 and the settings (the seed, the shift, how many computer
riders, the game speed). Time is cut in slots of one step; slot *k* holds the events whose time falls in it. The
state after slot *k* is: the state after slot *k − 1*, then slot *k*'s events in sequence order,
then one step. It depends only on the events and their times, never on when a browser heard them.

- A slot is played once its time, plus `lag` (350 ms online), has passed by the room's clock.
- An event that arrives for a slot already played (a slow line) rolls the shift back to the last
  checkpoint before it (one every 15 slots) and plays forward again.
- `view()` shows the played state plus the open slot's events, so an order taken or a delivery
  paid shows at once.
- Browsers send their fingerprint every 30 slots as an event and compare.

## The game speed

`start {seed, day, bots, date, city, speed}`: `speed` (1 when absent, so older rooms and logs play
as they did; anything but a number between 0 and 8 is 1, `gameSpeed()`) multiplies `[time]
scale` from T0 on. Every browser reads it from the same event, so all agree on the clock: room
time since T0 is turned into its 1× equivalent (times the speed) before it is cut into slots and
into each command's game time, so at 1 the arithmetic is exactly the old one, and the same game
time falls in the same slot at any speed. `tl.speed`, `tl.scale` (game seconds a real second)
and `tl.stepMs` (real ms a step) say what the shift runs at; `createTimeline(W, { speed })` is
only the default for a start event without one. It cannot change during a shift: the mapping
from the room's clock to game time hangs on it. A game puts the choice in the room's settings
(Rider: the host picks it with the city and the shift, and the lobby shows it).

## What goes where

| Channel | What | |
|---|---|---|
| state (30 a second at most, Rider sends 8) | `{x, y, h, v, f}`: position, heading, speed, flags (walking, carrying, lights, fallen, scooter, cargo, on foot with the bicycle parked) | relayed to the riders within 650 m (`sub`), never logged; drawn 120 ms in the past, interpolated |
| `claim` | `order:<id>` | first come wins, arbitrated by the server; the shift's `accept` |
| events | `start`, `rider`, `pickup`, `deliver`, `drop`, `leftover`, `spend`, `fp`, `emote` | ordered, kept, replayed to late joiners |
| server events | `join`, `leave`, `host` | a person gone for good: a computer rider takes the seat |

So the board is the same everywhere (the same seed, clock and events), an order goes to one rider
(the server's claim, then the shift's own check: a computer rider may have taken it in the same
slot), and everyone agrees on everyone's money, while each person's riding stays smooth and local.

Computer riders live in the state (they never send anything), so solo and online play run the
same code.
