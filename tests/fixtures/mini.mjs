// A tiny made-up quarter, as an Overpass answer, for the importer's tests: a 3 x 3 grid of
// streets 100 m apart, each with one of the rules OpenRider reads.
//
//   Via Tre      (top)     one-way west to east for everyone, tram tracks along it, sett
//   Via Due      (middle)  one-way west to east for cars, oneway:bicycle=no (a contraflow lane)
//   Via Uno      (bottom)  two-way, a traffic signal and a zebra crossing on it
//   Via Quattro  (left)    pedestrian
//   Portico      (middle)  a covered footway (a portico)
//   Pista        (right)   a cycleway
// and a street on its own (dropped), places of every kind, a nasone, a bicycle shop, doors,
// a building, a park. Not OpenStreetMap data: invented for the tests.
const lat0 = 41.9; const lon0 = 12.47;
const at = (i, j) => [lat0 + (j - 1) * 0.0009, lon0 + (i - 1) * 0.0012];
const els = [];
const node = (id, [lat, lon], tags) => els.push({ type: 'node', id, lat, lon, ...(tags ? { tags } : {}) });
const way = (id, nodes, tags) => els.push({ type: 'way', id, nodes, tags });
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) node(100 + i * 10 + j, at(i, j));
// Mid nodes on Via Uno: a signal and a crossing.
node(105, at(0.5, 0), { highway: 'traffic_signals' });
node(115, at(1.5, 0), { highway: 'crossing', crossing: 'zebra' });
way(1, [100, 105, 110, 115, 120], { highway: 'residential', name: 'Via Uno' });
way(2, [101, 111, 121], { highway: 'residential', name: 'Via Due', oneway: 'yes', 'oneway:bicycle': 'no', cycleway: 'opposite_lane', surface: 'asphalt' });
way(3, [102, 112, 122], { highway: 'tertiary', name: 'Via Tre', oneway: 'yes', surface: 'sett' });
way(4, [100, 101, 102], { highway: 'pedestrian', name: 'Via Quattro' });
way(5, [110, 111, 112], { highway: 'footway', covered: 'yes', name: 'Portico' });
way(6, [120, 121, 122], { highway: 'cycleway', name: 'Pista' });
// Tram tracks along Via Tre, a metre to the north.
node(201, [at(0, 2)[0] + 0.00001, at(0, 2)[1]]); node(202, [at(2, 2)[0] + 0.00001, at(2, 2)[1]]);
way(7, [201, 202], { railway: 'tram' });
// A street on its own, inside the box but joined to nothing.
node(301, at(0.2, 1.6)); node(302, at(0.6, 1.6));
way(8, [301, 302], { highway: 'service' });
// Places.
const P = (id, i, j, tags) => node(id, at(i, j), tags);
P(401, 0.3, 0.1, { amenity: 'restaurant', cuisine: 'pizza', name: 'Pizzeria Esempio' });
P(402, 1.3, 0.9, { amenity: 'pharmacy', name: 'Farmacia Esempio' });
P(403, 1.7, 0.1, { shop: 'supermarket', name: 'Market' });
P(404, 0.6, 1.9, { shop: 'florist' });
P(405, 1.9, 1.3, { amenity: 'cafe', name: 'Bar Centrale' });
P(406, 0.9, 0.9, { amenity: 'ice_cream' });
P(407, 1.6, 1.9, { amenity: 'restaurant', cuisine: 'ramen;japanese' });
P(408, 0.1, 1.1, { amenity: 'fast_food', cuisine: 'kebab' });
P(410, 1.05, 1.05, { amenity: 'drinking_water', fountain: 'nasone' });
P(411, 1.95, 0.05, { amenity: 'drinking_water' });
P(412, 1.8, 0.6, { shop: 'bicycle', name: 'Cicli Esempio' });
let id = 500;
for (const [i, j, num, street] of [[0.2, 0.05, '1', 'Via Uno'], [0.8, 0.05, '7', 'Via Uno'], [1.8, -0.05, '12', 'Via Uno'], [0.4, 1.05, '3', 'Via Due'],
  [1.5, 1.05, '9', 'Via Due'], [0.3, 2.05, '2', 'Via Tre'], [1.7, 2.05, '14', 'Via Tre'], [1.95, 1.5, '5', 'Pista']]) {
  node(id++, at(i, j), { 'addr:street': street, 'addr:housenumber': num });
}
// A building with an address, and a park.
const b = [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7]].map(([i, j]) => { node(id, at(i, j)); return id++; });
way(9, [...b, b[0]], { building: 'apartments', 'building:levels': '5', 'addr:street': 'Via Uno', 'addr:housenumber': '5' });
const pk = [[1.3, 1.3], [1.7, 1.3], [1.7, 1.7], [1.3, 1.7]].map(([i, j]) => { node(id, at(i, j)); return id++; });
way(10, [...pk, pk[0]], { leisure: 'park' });

export const MINI = { version: 0.6, generator: 'invented for the tests', osm3s: { timestamp_osm_base: '2026-12-01T00:00:00Z' }, elements: els };
export const MINI_CITY = { id: 'mini', name: 'Mini', country: 'IT', lang: 'it', lat: lat0, lon: lon0, half: 220, water: ['nasone'], fountain: 'fontanella' };
