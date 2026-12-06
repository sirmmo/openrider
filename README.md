# OpenRider

An engine for browser games about riding a real city: its streets from OpenStreetMap with their
rules for a bicycle, the places orders come from and the doors they go to, an order board, an
economy, computer riders, a person's rider steered through the streets, traffic, day and night,
rain, and realtime multiplayer on ordered events. Everything in it is configured, and everything
is reproducible from a seed and a log.

Documentation: https://ingmmo.com/openrider/ · The first game: [Rider](https://ingmmo.com/rider/)
([sirmmo/rider](https://github.com/sirmmo/rider)), a delivery rider in Monterotondo, Milan,
Bologna, Rome, Paris, Berlin and New York.

## What it is

- **Cities from OpenStreetMap.** One polite Overpass query per area (a generic User-Agent,
  backing off when busy, never two at once), or a cut of a regional extract (OSM XML, e.g. from
  Geofabrik with osmium), becomes a **bundle**: plain JSON in decimetres, a couple of hundred
  kilobytes for a town, a few megabytes for a dense centre.
  - **The street graph** (`highway=*`), the largest connected piece, each edge with its class and
    its rules: one-way for cars (`oneway`, `junction=roundabout`), one-way for bicycles, with the
    exceptions OSM records (`oneway:bicycle=no`, `cycleway=opposite*`,
    `cycleway:*:oneway=-1|no`: a contraflow lane); walk the bike (pedestrian streets, footways,
    steps, `bicycle=dismount|no`); cycleways and cycle lanes (`cycleway*=lane|track`); covered ways
    (`covered=yes|arcade|colonnade`, `tunnel=building_passage`: Bologna's porticoes); tram tracks in
    the street (`railway=tram` found alongside); the surface (`surface=sett|cobblestone|...`,
    `smoothness`); the limited traffic zone (`motor_vehicle=destination|permit|...`, or a curated
    circle); bridges and tunnels; traffic signals (`highway=traffic_signals`) along each edge;
    zebra crossings (`highway=crossing`).
  - **Places:** where orders come from (`amenity=restaurant|fast_food|cafe|bar|pub|ice_cream|pharmacy`
    with `cuisine`, `shop=supermarket|convenience|bakery|pastry|florist|greengrocer|deli|...`),
    with their kind and OSM name; the doors (`addr:street` + `addr:housenumber` on nodes and
    buildings, and, where a town has few, the buildings along a named street); drinking fountains
    (`amenity=drinking_water`, with the local kinds a city names: Rome's nasoni, Milan's vedovelle,
    the Wallace fountains); bicycle shops and repair stands (`shop=bicycle`,
    `amenity=bicycle_repair_station`).
  - **The scene:** buildings with their heights (`height`, `building:levels`) for their shadows,
    water and rivers, parks, squares, trees, decorative fountains, tram and railway tracks.
  - **Elevation:** a 20 × 20 grid of SRTM heights (NASA, public domain, by way of OpenTopoData),
    so a street has its slope.
- **Routing** (A* on travel time) with vehicle profiles: bike, cargo, e-bike, scooter, walk. The
  app's navigation line and the computer riders use it.
- **A rider on the street graph.** Arcade physics *on* the graph rather than free in 2D: the
  bicycle is always on a street (an edge, a direction, metres along it) and somewhere across it (a
  lateral offset within the street's width, to keep right, to weave past a car, to hug the kerb
  riding the wrong way). Steering chooses the way at each junction (keys: the next left or right;
  a touch stick: the branch nearest its direction; tap-to-go: the route to a tapped place). The
  city's rules are rules of the streets, so the bicycle always knows which street it is on and
  what holds there; nothing snags on a building's corner on a phone; and another rider's position
  is two numbers. Its speed comes from the bicycle, the street (lanes, cobbles, the climb),
  the load, the rider's body (energy, water), a flat tyre, riding the wrong way. Things happen:
  punctures, dropped chains, a wheel in the tram tracks (worse in the rain), red lights run. The
  food carried loses quality with time (heat), with shaking and with falls, as its kind says. On
  foot: the bicycle locked where it stands and the bag carried by the walk profile, with
  `byHand()` saying when that reaches a door sooner than riding (steps, passages, one-ways).
- **The shift**, shared and deterministic: the clock, the weather, the order board (orders drawn
  by kind from a Poisson law, following the hour's demand curve, the rain and GlassBox's
  *Appetite* map of the districts), the economy (the offer, an early bonus, tips, the platform's
  rating and its priority, costs, no-shows), the computer riders (they work the board, inside the
  state), event scripts. Plain JSON with an FNV fingerprint.
- **The timeline:** the shift follows a clock and a stream of ordered events (a realtime room's,
  or a local one's): slot by slot, the events of each step's time in their order, then the step.
  An event that arrives late (a slow line) rolls back to a checkpoint and plays again, so every
  browser agrees whenever it heard what. Online, positions travel on the room's state channel and
  never enter the shared state; claims (first come wins) give an order to one rider. A shift's
  game speed (`[time] speeds`, picked before it starts and kept in its `start` event) speeds up
  the clock without changing anything measured in game time.
- **Arcade rounds** (`arcade.js`, switched on by a start event's `rules`): a few minutes of play,
  orders popping up around each rider with a hot pick, points, combos and extra seconds, special
  orders, street events, objectives; party rules for rooms: steal the order (a claim per steal,
  protection and a cooldown), relays between team-mates, live events, a podium's awards. Every rule
  is off unless named; a shift without them is the realistic one, its fingerprints unchanged (a
  golden test keeps them). The rider takes arcade options too (feel, boosts, drifts, hops, amber
  lights, closed streets), all off by default.
- **Configured:** a game folder in the GlassBox conventions (`game.toml`, `params.toml` with
  `$param`, `.gbx` rules, `.rdr` event scripts with `on` / `every` / `at` / `if` / `chance` / `do`,
  translations). Every error names its file.
- **Drawn:** the city view, a living top-down picture in the style of OpenSignalbox's station
  view: streets with pavements, markings, cycle lanes, one-way arrows and visible cobbles; roofs
  in the city's colours with shadows from the real sun; porticoes; trees; traffic, people, trams;
  riders with their helmets and bags; the route; rain; day and night with lamps and windows. The
  static picture is cut in tiles cached offscreen at a few zoom levels: smooth on a phone.
- **Measured:** a simulator rides whole shifts with computer riders at the speeds of the bicycles
  and reports earnings and deliveries per hour, delivery times, lateness, no-shows.

## Layout

| | |
|---|---|
| `src/` | `osm.js` (queries, Overpass, XML), `city.js` (the import), `dem.js`, `bundle.js` (a city at run time), `route.js`, `orders.js`, `economy.js`, `shift.js`, `bots.js`, `timeline.js`, `rider.js`, `traffic.js`, `render.js`, `sun.js`, `game.js`, `script.js` (`.rdr`), `index.js`; copied from OpenSignalbox: `glassbox.js`, `toml.js`, `params.js`, `rng.js`, `fingerprint.js`, `i18n.js`, `geo.js` |
| `tools/` | `simulate.mjs`, `check.mjs` |
| `examples/town/` | the smallest whole game, a lunch shift in any city |
| `tests/` | node:test suites; `fixtures/` holds an invented quarter and a saved extract (© OpenStreetMap contributors, ODbL) |
| `docs/` | the documentation site (`node build.mjs`) |

## Develop

Node 22, no build step, no dependencies outside the docs.

```sh
npm test                                                             # import, routing, shifts, timeline, rider, saves
node tools/check.mjs examples/town                                   # load a game folder
node tools/simulate.mjs examples/town --city some-bundle.json --runs 5 --speeds 7,8.2,9.8
cd docs && npm ci && node build.mjs                                  # the site, into _site/
```

## Data and licence

Code: GPL-3.0-or-later (`LICENSE`), like GlassBox, Lilienstern, OpenSignalbox and OpenRogue. City
data: © OpenStreetMap contributors, ODbL 1.0; bundles built from it are derived databases under
the ODbL. Elevation: SRTM, NASA, public domain.
