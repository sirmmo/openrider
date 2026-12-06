# The city view

`render.js` draws the city from its bundle, in the manner of OpenSignalbox's station view: no
third-party tiles, every shape from OpenStreetMap.

- **The ground:** parks, woods, pitches, cemeteries; water with its islands; rivers and canals.
- **The streets:** pavements and kerbs, carriageways by class, pedestrian streets in paving,
  cycleways and cycle lanes in terracotta, cobbles as a visible pattern, centre lines, one-way
  arrows (with a dot for a contraflow lane), zebra crossings, tram rails, railway tracks.
- **The buildings:** roofs in the city's colours (terracotta in Italy, zinc in Paris, tar and
  brick in New York), with shadows cast by the real sun at the shift's middle (`sun.js`: height
  and bearing from a small solar model), and a lit edge at close range.
- **Porticoes:** the covered walks drawn over the buildings above them, columns and all.
- **Trees and fountains.**

Every frame: the app's route (animated), the places that matter (the kitchen, the door, water,
a bicycle shop, a café, the board's orders nearby with their pay), people walking, cars, vans,
taxis, buses and trams, the traffic lights near the rider, the riders (helmet, bag, name), rain
streaks and wet streets, and at night the sky's colour, street lamps, shop windows and lights.

## Tiles

The static picture is cut in square tiles of 512 device pixels at a ladder of zoom levels
(0.3 to 9.6 pixels a metre), drawn once into offscreen canvases (at most three new ones a frame,
a coarser one shown meanwhile) and kept in a small LRU cache; the lamps have tiles of their own,
drawn only at dusk. Panning costs nothing; a frame is the tiles plus a few hundred small shapes.

```js
const view = createCityView(canvas, city, { palette, font });
view.setSun({ az, alt });
view.draw({ cam: { x, y, z }, riders, cars, peds, trams, markers, route, light, rain, now, signals });
```
