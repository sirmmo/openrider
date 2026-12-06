# OpenRider

An engine for browser games about riding a real city: its streets from OpenStreetMap with their
rules for a bicycle, the places orders come from and the doors they go to, an order board, an
economy, computer riders, a person's rider steered through the streets, traffic, day and night,
rain, and realtime multiplayer on ordered events. Everything in it is configured, and a shift is
reproducible from a seed and a log of events.

The first game on it is [Rider](rider.html): a delivery rider in Monterotondo, Milan, Bologna,
Rome, Paris, Berlin and New York.

## The pieces

| Module | What it does |
|---|---|
| `osm.js` | the Overpass query for a city's box, polite fetching (a generic User-Agent, backing off, one query at a time), parsing; OSM XML from an extract |
| `city.js` | the import: an Overpass answer becomes a **bundle** (plain JSON in decimetres) |
| `dem.js` | a small SRTM elevation grid, and heights on it |
| `bundle.js` | a bundle at run time: the graph in metres, adjacency, a spatial index, places snapped to their streets |
| `route.js` | A* on travel time, with vehicle profiles |
| `orders.js` | the order generator |
| `economy.js` | pay, tips, the rating, prices, the kit |
| `shift.js`, `bots.js` | the shared, deterministic shift and the computer riders in it |
| `timeline.js` | a shift driven by a clock and ordered events; a local room for solo play |
| `rider.js` | a person's rider on the street graph, its body, its kit, its hazards |
| `traffic.js` | cars, buses, trams and people around the camera |
| `render.js`, `sun.js` | the city view, the sun |
| `game.js`, `script.js` | a game folder; the `.rdr` event scripts |
| `glassbox.js`, `toml.js`, `params.js`, `rng.js`, `fingerprint.js`, `i18n.js`, `geo.js` | copied from OpenSignalbox |

## Quick start

```sh
node tools/check.mjs examples/town --city some-bundle.json
node tools/simulate.mjs examples/town --city some-bundle.json --runs 5
```

```js
import { createEngine, newShift, step, createRider, ride } from './src/index.js';
const { G, city, W } = await createEngine(readFile, bundle);
const st = newShift(W, { seed: 'demo', day: G.days[0], bots: 4, riders: [{ seat: 1, name: 'Anna' }] });
while (!st.over) step(W, st);
```

The example game, *Town*, is in [`examples/town/`](examples/town/game.toml).
