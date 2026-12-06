# Cities from OpenStreetMap

A city is a box a couple of kilometres across. The importer reads one Overpass answer for it (or
the same data cut from a regional extract and turned into Overpass's JSON by `osmXmlToJson`) and
writes a **bundle**: coordinates in decimetres east and north of the box's centre, the street
graph, the places, the scene, the elevation grid. A town is a hundred kilobytes, a dense centre
one or two megabytes.

## The query

One query per city, with the box as `(south, west, north, east)`. Bologna's centre:

<!-- query -->

Politeness: a generic User-Agent (`OpenRider/0.1 (city importer)`, never a person's address),
answers cached by the caller, retries with an exponential backoff when the server is busy (the
main instance first in a browser; a builder may ask another public instance first), never two
queries at once. When Overpass is unreachable, a game's builder can cut the box from a Geofabrik
extract with osmium and convert the XML with `osmXmlToJson` (Rider's `tools/extract-cities.sh`).

## The street graph

Every `highway=*` way a bicycle or a pedestrian may use, and the main roads; not driveways,
parking aisles, indoor corridors, sidewalks mapped apart (`footway=sidewalk|crossing`: riders
ride the street), nor footways in tunnels. Ways are split where they meet; only the largest
connected piece is kept (the rest is counted in `osm.droppedEdges`).

### Classes

<!-- classes -->

### The rules on each edge

<!-- flags -->

- **One-ways.** `oneway=yes|1|true` (and `-1`, reversed), `junction=roundabout|circular`.
- **The bicycles' exceptions.** A one-way street is open to bicycles both ways (`CONTRAFLOW`)
  when OSM says `oneway:bicycle=no`, or `cycleway=opposite|opposite_lane|opposite_track`, or
  `cycleway:left|right|both` starting with `opposite`, or `cycleway:*:oneway=-1|no`. Otherwise it
  is one-way for bicycles too (`BIKE_ONEWAY`); `oneway:bicycle=yes` makes a two-way street one.
- **Walking.** Pedestrian streets, footways and steps, unless `bicycle=yes|designated|permissive`;
  anywhere with `bicycle=dismount` (or `no` on a small street).
- **Covered ways.** `covered=yes|arcade|colonnade`, `tunnel=building_passage`: Bologna's porticoes
  are footways under the buildings, dry in the rain.
- **Tram tracks** (`railway=tram`) are mapped as their own ways: an edge whose segments run within
  3.5 m of a tram line, nearly parallel, for more than half its length, has tram tracks.
- **The surface.** `sett`, `cobblestone:flattened`, `bricks`, `grass_paver` shake a little
  (`ROUGH1`); `cobblestone`, `unhewn_cobblestone`, gravel and dirt a lot (`ROUGH2`); also
  `smoothness=bad|very_bad|horrible`.
- **The limited traffic zone.** `motor_vehicle` or `motorcar` `=destination|permit|delivery|...`,
  or inside the circle a game gives the city (OSM rarely maps a ZTL as an area).
- **Signals.** `highway=traffic_signals` nodes on an edge, kept as distances along it.

## Places

- **Pick-ups:** `amenity=restaurant|fast_food|cafe|bar|pub|ice_cream|pharmacy` and
  `shop=supermarket|convenience|bakery|pastry|confectionery|florist|greengrocer|deli|butcher|cheese|seafood|alcohol|wine|beverages|chemist|...`,
  each given a kind (`poiKind`: a restaurant with `cuisine=pizza` is a pizzeria, `sushi` a
  Japanese place, `ramen|noodle|chinese|thai|...` an Asian kitchen, `kebab|falafel|...` a kebab
  shop...), its OSM name kept as it is.
- **Doors:** `addr:street` (or `addr:place`) with `addr:housenumber`, on nodes and buildings, one
  per street and number, at most 3,000 (a stable sample). Where OSM has fewer than 250, the
  buildings along a named street (within 45 m) are doors too, with the street's name and no number.
- **Water:** `amenity=drinking_water`, and fountains with `drinking_water=yes`. A city may name
  local kinds: a fountain is "local" when one of the city's words is in its `fountain`, `design`,
  `name`, `description`, `model`, `operator` or `operator:website` (Rome: `nasone`; Paris:
  `wallace`; Milan: its street fountains are run by Metropolitana Milanese, so the operator says
  vedovella).
- **Repairs:** `shop=bicycle`, `amenity=bicycle_repair_station`.

## The scene

Buildings (`building=*` ways and multipolygons) with a height from `height`, or `building:levels`
× 3.2 m, or a guess by type; water (`natural=water`, `waterway=riverbank`, rivers and canals as
lines); parks, gardens, pitches, cemeteries, woods; squares (`place=square`, pedestrian areas,
`area:highway`); trees (at most 6,000); decorative fountains; tram and railway tracks. Areas are
clipped to the box; multipolygons keep their holes (an island in a river).

## Elevation

A 20 × 20 grid of SRTM heights (NASA's Shuttle Radar Topography Mission, 1 arc-second, public
domain), asked of OpenTopoData's public API at one request a second. Each edge gets the heights
at its ends and a grade (clamped to ±15 %), which slows a bicycle uphill and speeds it downhill.
